// Project storage: one folder per project inside the workspace.
//   workspace/<id>/project.json   current Project Document
//   workspace/<id>/data.db        SQLite entries
//   workspace/<id>/history/       a full document copy after every change set (undo = restore previous copy)
//   workspace/<id>/export/        the exported app (see lib/export)
import fs from "node:fs";
import path from "node:path";
import { applyOps, validateDoc, type ChangeSet, type OpInput } from "@/lib/core/ops";
import { DEFAULT_THEME, type ProjectDoc } from "@/lib/core/schema";
import { newId } from "@/lib/core/ids";
import { getSectionDef } from "@/lib/sections/catalog";
import { openDb, type Db } from "@/lib/data/entries";

export const WORKSPACE = process.env.WORKSPACE_DIR ?? path.join(process.cwd(), "workspace");

export function projectDir(id: string) {
  if (!/^[a-z][a-z0-9-]{1,40}$/.test(id)) throw new Error("Invalid project id");
  return path.join(WORKSPACE, id);
}

const historyDir = (id: string) => path.join(projectDir(id), "history");
// Undone copies wait here so Redo can bring them back; a new change clears them.
const redoDir = (id: string) => path.join(historyDir(id), "redo");

export interface HistoryItem {
  seq: number;
  at: string;
  source: ChangeSet["source"] | "create" | "undo";
  summary: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  pages: number;
  collections: number;
  updatedAt: string;
}

function writeJson(file: string, value: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}

function historyFiles(id: string) {
  const dir = historyDir(id);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
}

function recordHistory(id: string, doc: ProjectDoc, source: HistoryItem["source"], summary: string) {
  const files = historyFiles(id);
  const last = files.length ? Number(files[files.length - 1].slice(0, 6)) : 0;
  const seq = last + 1;
  writeJson(path.join(historyDir(id), `${String(seq).padStart(6, "0")}.json`), {
    seq,
    at: new Date().toISOString(),
    source,
    summary,
    doc,
  });
}

export function listProjects(): ProjectSummary[] {
  if (!fs.existsSync(WORKSPACE)) return [];
  return fs
    .readdirSync(WORKSPACE, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(WORKSPACE, d.name, "project.json")))
    .map((d) => {
      const file = path.join(WORKSPACE, d.name, "project.json");
      const doc = JSON.parse(fs.readFileSync(file, "utf8")) as ProjectDoc;
      return {
        id: doc.id,
        name: doc.name,
        pages: doc.pages.length,
        collections: doc.collections.length,
        updatedAt: fs.statSync(file).mtime.toISOString(),
      };
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function section(type: string, settings: Record<string, unknown> = {}) {
  return { id: newId(type), type, settings: { ...structuredClone(getSectionDef(type)!.defaults), ...settings } };
}

export function createProject(name: string, extra: { description?: string; aiInstructions?: string } = {}): ProjectDoc {
  const id = newId(/[a-z0-9]/i.test(name) ? name : "project");
  const doc: ProjectDoc = {
    formatVersion: 1,
    id,
    name: name || "My project",
    ...(extra.description ? { description: extra.description } : {}),
    ...(extra.aiInstructions ? { aiInstructions: extra.aiInstructions } : {}),
    lang: "en",
    dir: "ltr",
    theme: { ...DEFAULT_THEME },
    pages: [
      {
        id: newId("home"),
        title: "Home",
        route: "/",
        sections: [
          section("Navbar", { brand: name || "My site" }),
          section("Hero", { heading: `Welcome to ${name || "my site"}` }),
          section("Features"),
          section("Footer", { text: `© ${new Date().getFullYear()} ${name || "My site"}` }),
        ],
      },
    ],
    collections: [],
  };
  const check = validateDoc(doc);
  if (check.errors.length) throw new Error(check.errors.join("; "));
  writeJson(path.join(projectDir(id), "project.json"), doc);
  recordHistory(id, doc, "create", "Created project");
  return doc;
}

export function projectExists(id: string) {
  return fs.existsSync(path.join(projectDir(id), "project.json"));
}

export function getProject(id: string): ProjectDoc {
  const file = path.join(projectDir(id), "project.json");
  if (!fs.existsSync(file)) throw new NotFoundError("Project not found");
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function deleteProject(id: string) {
  closeDb(id);
  fs.rmSync(projectDir(id), { recursive: true, force: true });
}

export function applyChangeSet(id: string, change: { source: ChangeSet["source"]; summary: string; ops: OpInput[] }) {
  const doc = getProject(id);
  const result = applyOps(doc, change.ops);
  if (!result.ok) return result;
  writeJson(path.join(projectDir(id), "project.json"), result.doc);
  recordHistory(id, result.doc, change.source, change.summary);
  fs.rmSync(redoDir(id), { recursive: true, force: true });
  return result;
}

export function listHistory(id: string): HistoryItem[] {
  return historyFiles(id)
    .slice(-30)
    .reverse()
    .map((f) => {
      const { seq, at, source, summary } = JSON.parse(fs.readFileSync(path.join(historyDir(id), f), "utf8"));
      return { seq, at, source, summary };
    });
}

/** Restores the previous document copy. Returns null when there is nothing to undo. */
export function undo(id: string): ProjectDoc | null {
  const files = historyFiles(id);
  if (files.length < 2) return null;
  const previous = JSON.parse(fs.readFileSync(path.join(historyDir(id), files[files.length - 2]), "utf8"));
  fs.mkdirSync(redoDir(id), { recursive: true });
  fs.renameSync(path.join(historyDir(id), files[files.length - 1]), path.join(redoDir(id), files[files.length - 1]));
  writeJson(path.join(projectDir(id), "project.json"), previous.doc);
  return previous.doc;
}

function redoFiles(id: string) {
  const dir = redoDir(id);
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort() : [];
}

export function redoCount(id: string) {
  return redoFiles(id).length;
}

/** Re-applies the most recently undone copy. Returns null when there is nothing to redo. */
export function redo(id: string): ProjectDoc | null {
  const files = redoFiles(id);
  if (!files.length) return null;
  const name = files[0]; // the oldest undone copy is the next one forward
  fs.renameSync(path.join(redoDir(id), name), path.join(historyDir(id), name));
  const next = JSON.parse(fs.readFileSync(path.join(historyDir(id), name), "utf8"));
  writeJson(path.join(projectDir(id), "project.json"), next.doc);
  return next.doc;
}

// Draft: a proposed version shown in the preview before the user applies it.
// It never replaces project.json; applying still goes through applyChangeSet.
const draftFile = (id: string) => path.join(projectDir(id), "draft.json");

export function saveDraft(id: string, ops: OpInput[]) {
  const result = applyOps(getProject(id), ops);
  if (result.ok) writeJson(draftFile(id), result.doc);
  return result;
}

export function getDraft(id: string): ProjectDoc | null {
  return fs.existsSync(draftFile(id)) ? JSON.parse(fs.readFileSync(draftFile(id), "utf8")) : null;
}

export class NotFoundError extends Error {}

// One open database connection per project, reused across requests.
const g = globalThis as unknown as { __builderDbs?: Map<string, Db> };
const dbs = (g.__builderDbs ??= new Map());

export function projectDb(id: string): Db {
  let db = dbs.get(id);
  if (!db) {
    fs.mkdirSync(projectDir(id), { recursive: true });
    db = openDb(path.join(projectDir(id), "data.db"));
    dbs.set(id, db);
  }
  return db;
}

export function closeDb(id: string) {
  dbs.get(id)?.close();
  dbs.delete(id);
}
