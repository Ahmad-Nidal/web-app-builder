// Writes the export to disk without losing work:
// - a file the developer changed since the last export is kept, never overwritten;
// - the app's data (data/app.db) and secrets (.env) are created once and never replaced;
// - .builder/manifest.json records a fingerprint of every builder-owned file,
//   which is how changes are detected (round-trip Level 2).
import { zipSync } from "fflate";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { getProject, projectDb, projectDir } from "@/lib/server/store";
import { COPIED_FILES, generateFiles } from "./generate";

export interface Manifest {
  exportedAt: string;
  projectId: string;
  files: Record<string, string>; // relative path -> sha256 of the content the builder wrote
}

export interface FileChange {
  path: string;
  status: "modified" | "deleted" | "added";
}

export interface ExportResult {
  dir: string;
  written: string[];
  unchanged: number;
  preserved: string[]; // changed by a developer, kept as they are
  removed: string[];
  password: string;
}

// Line endings are normalized so Windows (CRLF) or git autocrlf do not count as edits.
const hash = (content: string | Buffer) => createHash("sha256").update(content.toString().replaceAll("\r\n", "\n")).digest("hex");

export const exportDir = (id: string) => path.join(projectDir(id), "export");

function readManifest(dir: string): Manifest | null {
  const file = path.join(dir, ".builder", "manifest.json");
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
}

function builderVersions(): Record<string, string> {
  const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8"));
  return { ...pkg.dependencies, ...pkg.devDependencies };
}

function readPassword(dir: string) {
  const env = path.join(dir, ".env");
  if (!fs.existsSync(env)) return "";
  return /^ADMIN_PASSWORD=(.*)$/m.exec(fs.readFileSync(env, "utf8"))?.[1]?.trim() ?? "";
}

export function exportProject(id: string): ExportResult {
  const doc = getProject(id);
  const dir = exportDir(id);
  const old = readManifest(dir);
  const files = generateFiles(doc, builderVersions());
  for (const rel of COPIED_FILES) files[rel] = fs.readFileSync(path.join(process.cwd(), rel), "utf8");

  const manifest: Manifest = { exportedAt: new Date().toISOString(), projectId: id, files: {} };
  const result: ExportResult = { dir, written: [], unchanged: 0, preserved: [], removed: [], password: "" };
  // The builder's newer version of each file a developer changed, for merging by hand.
  const pending = path.join(dir, ".builder", "pending");
  fs.rmSync(pending, { recursive: true, force: true });

  for (const [rel, content] of Object.entries(files)) {
    const target = path.join(dir, rel);
    const exists = fs.existsSync(target);
    const current = exists ? hash(fs.readFileSync(target)) : null;
    const base = old?.files[rel];
    // Changed by someone else since we wrote it (or created by them): keep their version.
    if (exists && current !== base) {
      manifest.files[rel] = base ?? current!;
      if (current !== hash(content)) {
        result.preserved.push(rel);
        fs.mkdirSync(path.dirname(path.join(pending, rel)), { recursive: true });
        fs.writeFileSync(path.join(pending, rel), content);
      }
      continue;
    }
    manifest.files[rel] = hash(content);
    if (current === hash(content)) {
      result.unchanged++;
      continue;
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
    result.written.push(rel);
  }

  // Files the builder no longer generates (for example a deleted page): remove only if untouched.
  for (const [rel, base] of Object.entries(old?.files ?? {})) {
    if (rel in files) continue;
    const target = path.join(dir, rel);
    if (!fs.existsSync(target)) continue;
    if (hash(fs.readFileSync(target)) === base) {
      fs.rmSync(target);
      result.removed.push(rel);
    } else {
      result.preserved.push(rel);
      manifest.files[rel] = base;
    }
  }

  // Data: copied from the builder on the first export only; afterwards the app owns it.
  const dbFile = path.join(dir, "data", "app.db");
  if (!fs.existsSync(dbFile)) {
    fs.mkdirSync(path.dirname(dbFile), { recursive: true });
    projectDb(id).exec(`VACUUM INTO '${dbFile.replaceAll("'", "''")}'`);
  }

  const env = path.join(dir, ".env");
  if (!fs.existsSync(env)) fs.writeFileSync(env, `ADMIN_PASSWORD=${randomBytes(6).toString("hex")}\n`);
  result.password = readPassword(dir);

  fs.mkdirSync(path.join(dir, ".builder"), { recursive: true });
  fs.writeFileSync(path.join(dir, ".builder", "manifest.json"), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(path.join(dir, ".builder", "project.json"), JSON.stringify(doc, null, 2));
  return result;
}

const IGNORED = new Set(["node_modules", ".next", ".builder", "data", ".env", "next-env.d.ts", "package-lock.json", "AGENTS.md", "CLAUDE.md"]);

function walk(dir: string, base = ""): string[] {
  return fs.readdirSync(path.join(dir, base), { withFileTypes: true }).flatMap((d) => {
    const rel = base ? `${base}/${d.name}` : d.name;
    if (IGNORED.has(rel) || d.name.endsWith(".tsbuildinfo")) return [];
    return d.isDirectory() ? walk(dir, rel) : [rel];
  });
}

/** Lists files changed outside the builder since the last export. Null if never exported. */
export function detectChanges(id: string): { exportedAt: string; changes: FileChange[]; password: string } | null {
  const dir = exportDir(id);
  const manifest = readManifest(dir);
  if (!manifest) return null;
  const changes: FileChange[] = [];
  for (const [rel, base] of Object.entries(manifest.files)) {
    const target = path.join(dir, rel);
    if (!fs.existsSync(target)) changes.push({ path: rel, status: "deleted" });
    else if (hash(fs.readFileSync(target)) !== base) changes.push({ path: rel, status: "modified" });
  }
  for (const rel of walk(dir)) if (!(rel in manifest.files)) changes.push({ path: rel, status: "added" });
  return { exportedAt: manifest.exportedAt, changes, password: readPassword(dir) };
}

// Never in a download: installed packages, build output, and the secret admin password.
const NOT_ZIPPED = new Set(["node_modules", ".next", ".env", "next-env.d.ts"]);

/**
 * Exports the project, then packs the export folder into one ZIP file the owner can hand
 * to a developer. The data (data/app.db) is included; .env is not (.env.example explains it).
 */
export function exportZip(id: string): Uint8Array {
  exportProject(id);
  const dir = exportDir(id);
  const files: Record<string, Uint8Array> = {};
  const add = (base: string) => {
    for (const d of fs.readdirSync(path.join(dir, base), { withFileTypes: true })) {
      const rel = base ? `${base}/${d.name}` : d.name;
      if (NOT_ZIPPED.has(rel) || d.name.endsWith(".tsbuildinfo")) continue;
      if (d.isDirectory()) add(rel);
      else files[`${id}/${rel}`] = fs.readFileSync(path.join(dir, rel));
    }
  };
  add("");
  return zipSync(files, { level: 6 });
}
