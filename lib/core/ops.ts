// Change sets: the ONLY way a Project Document changes. The visual editor, the
// AI assistant and (later) code import all produce the same operations, which
// pass the same validation. Pure functions, no I/O.
import { z } from "zod";
import { FIELD_TYPES, projectSchema, routeSchema, themeSchema, type Collection, type ProjectDoc } from "./schema";
import { getSectionDef, settingsSchema, SECTION_TYPES } from "../sections/catalog";
import { fieldKey, newId } from "./ids";

const fieldInput = z.object({
  id: z.string().optional(),
  key: z.string().optional(),
  label: z.string().min(1),
  type: z.enum(FIELD_TYPES),
  required: z.boolean().default(false),
  options: z.array(z.string().min(1)).optional(),
});

const sectionInput = z.object({
  id: z.string().optional(),
  type: z.enum(SECTION_TYPES as [string, ...string[]]),
  settings: z.record(z.string(), z.unknown()).optional(),
});

export const opSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("setProject"),
    name: z.string().min(1).optional(),
    dir: z.enum(["ltr", "rtl"]).optional(),
    lang: z.string().optional(),
    description: z.string().max(2000).optional(),
    aiInstructions: z.string().max(4000).optional(),
  }),
  z.object({ op: z.literal("setTheme"), theme: themeSchema.partial() }),
  z.object({
    op: z.literal("addPage"),
    page: z.object({ id: z.string().optional(), title: z.string().min(1), route: routeSchema, sections: z.array(sectionInput).optional() }),
    index: z.number().int().min(0).optional(),
  }),
  z.object({ op: z.literal("updatePage"), pageId: z.string(), title: z.string().min(1).optional(), route: routeSchema.optional() }),
  z.object({ op: z.literal("removePage"), pageId: z.string() }),
  z.object({ op: z.literal("movePage"), pageId: z.string(), index: z.number().int().min(0) }),
  z.object({ op: z.literal("addSection"), pageId: z.string(), section: sectionInput, index: z.number().int().min(0).optional() }),
  z.object({ op: z.literal("updateSection"), pageId: z.string(), sectionId: z.string(), settings: z.record(z.string(), z.unknown()) }),
  z.object({ op: z.literal("removeSection"), pageId: z.string(), sectionId: z.string() }),
  z.object({ op: z.literal("moveSection"), pageId: z.string(), sectionId: z.string(), index: z.number().int().min(0) }),
  z.object({
    op: z.literal("addCollection"),
    collection: z.object({
      id: z.string().optional(),
      name: z.string().min(1),
      fields: z.array(fieldInput).min(1),
      publicRead: z.boolean().default(true),
      publicSubmit: z.boolean().default(false),
    }),
  }),
  z.object({
    op: z.literal("updateCollection"),
    collectionId: z.string(),
    name: z.string().min(1).optional(),
    publicRead: z.boolean().optional(),
    publicSubmit: z.boolean().optional(),
    fields: z.array(fieldInput).min(1).optional(),
  }),
  z.object({ op: z.literal("removeCollection"), collectionId: z.string() }),
]);
export type Op = z.infer<typeof opSchema>;
export type OpInput = z.input<typeof opSchema>;

export const changeSetSchema = z.object({
  source: z.enum(["user", "ai", "import"]),
  summary: z.string().min(1).max(300),
  ops: z.array(opSchema).min(1).max(200),
});
export type ChangeSet = z.infer<typeof changeSetSchema>;

export interface ApplyResult {
  ok: boolean;
  doc: ProjectDoc;
  errors: string[];
  warnings: string[];
}

function move<T>(list: T[], from: number, to: number) {
  const [item] = list.splice(from, 1);
  list.splice(Math.min(Math.max(to, 0), list.length), 0, item);
}

function toFields(fields: z.infer<typeof fieldInput>[], existing: Collection["fields"] = []) {
  const used = new Set<string>();
  // Keys must be unique. Labels in Arabic or another non-Latin script all become "field",
  // so a number is added: field, field2, field3...
  const unique = (base: string) => {
    let key = base;
    for (let n = 2; used.has(key); n++) key = `${base}${n}`;
    used.add(key);
    return key;
  };
  for (const f of fields) {
    const match = f.id ? existing.find((e) => e.id === f.id) : undefined;
    if (match) used.add(match.key);
    else if (f.key) used.add(f.key);
  }
  return fields.map((f) => {
    const match = (f.id && existing.find((e) => e.id === f.id)) || undefined;
    return {
      id: match?.id ?? f.id ?? newId("field"),
      key: match?.key ?? f.key ?? unique(fieldKey(f.label)),
      label: f.label,
      type: f.type,
      required: f.required ?? false,
      ...(f.type === "choice" ? { options: f.options ?? [] } : {}),
    };
  });
}

function sectionFrom(input: z.infer<typeof sectionInput>, doc: ProjectDoc) {
  const def = getSectionDef(input.type)!;
  return {
    id: input.id ?? newId(input.type),
    type: input.type,
    settings: { ...structuredClone(def.defaults), ...smartDefaults(input.type, doc), ...(input.settings ?? {}) },
  };
}

/** Defaults taken from the project, so a new navigation bar matches the others. */
function smartDefaults(type: string, doc: ProjectDoc): Record<string, unknown> {
  if (type !== "Navbar") return {};
  const existing = doc.pages.flatMap((p) => p.sections).find((s) => s.type === "Navbar");
  if (existing) return structuredClone({ brand: existing.settings.brand, links: existing.settings.links });
  return { brand: doc.name };
}

function applyOne(doc: ProjectDoc, op: Op): string | null {
  const page = "pageId" in op ? doc.pages.find((p) => p.id === op.pageId) : undefined;
  if ("pageId" in op && !page) return `Page "${op.pageId}" does not exist`;

  switch (op.op) {
    case "setProject":
      if (op.name !== undefined) doc.name = op.name;
      if (op.dir !== undefined) doc.dir = op.dir;
      if (op.lang !== undefined) doc.lang = op.lang;
      if (op.description !== undefined) doc.description = op.description || undefined;
      if (op.aiInstructions !== undefined) doc.aiInstructions = op.aiInstructions || undefined;
      return null;
    case "setTheme":
      doc.theme = { ...doc.theme, ...op.theme };
      return null;
    case "addPage": {
      const newPage = {
        id: op.page.id ?? newId(op.page.title),
        title: op.page.title,
        route: op.page.route,
        sections: (op.page.sections ?? []).map((s) => sectionFrom(s, doc)),
      };
      doc.pages.splice(op.index ?? doc.pages.length, 0, newPage);
      return null;
    }
    case "updatePage":
      if (op.title !== undefined) page!.title = op.title;
      if (op.route !== undefined) page!.route = op.route;
      return null;
    case "removePage":
      if (doc.pages.length === 1) return "A project needs at least one page";
      doc.pages = doc.pages.filter((p) => p.id !== op.pageId);
      return null;
    case "movePage":
      move(doc.pages, doc.pages.indexOf(page!), op.index);
      return null;
    case "addSection":
      page!.sections.splice(op.index ?? page!.sections.length, 0, sectionFrom(op.section, doc));
      return null;
    case "updateSection": {
      const section = page!.sections.find((s) => s.id === op.sectionId);
      if (!section) return `Section "${op.sectionId}" does not exist`;
      section.settings = { ...section.settings, ...op.settings };
      return null;
    }
    case "removeSection":
      if (!page!.sections.some((s) => s.id === op.sectionId)) return `Section "${op.sectionId}" does not exist`;
      page!.sections = page!.sections.filter((s) => s.id !== op.sectionId);
      return null;
    case "moveSection": {
      const index = page!.sections.findIndex((s) => s.id === op.sectionId);
      if (index < 0) return `Section "${op.sectionId}" does not exist`;
      move(page!.sections, index, op.index);
      return null;
    }
    case "addCollection":
      doc.collections.push({
        id: op.collection.id ?? newId(op.collection.name),
        name: op.collection.name,
        fields: toFields(op.collection.fields),
        publicRead: op.collection.publicRead,
        publicSubmit: op.collection.publicSubmit,
      });
      return null;
    case "updateCollection": {
      const col = doc.collections.find((c) => c.id === op.collectionId);
      if (!col) return `Collection "${op.collectionId}" does not exist`;
      if (op.name !== undefined) col.name = op.name;
      if (op.publicRead !== undefined) col.publicRead = op.publicRead;
      if (op.publicSubmit !== undefined) col.publicSubmit = op.publicSubmit;
      if (op.fields !== undefined) col.fields = toFields(op.fields, col.fields);
      return null;
    }
    case "removeCollection":
      if (!doc.collections.some((c) => c.id === op.collectionId)) return `Collection "${op.collectionId}" does not exist`;
      doc.collections = doc.collections.filter((c) => c.id !== op.collectionId);
      return null;
  }
}

/**
 * Structural errors make a document invalid and are rejected.
 * Quality issues (accessibility, unfinished settings) are warnings that never block.
 */
export function validateDoc(doc: ProjectDoc): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  const parsed = projectSchema.safeParse(doc);
  if (!parsed.success) {
    errors.push(...parsed.error.issues.map((i) => `${i.path.join(".") || "document"}: ${i.message}`));
  }

  const ids = new Set<string>();
  const checkId = (id: string) => {
    if (ids.has(id)) errors.push(`Duplicate ID "${id}"`);
    ids.add(id);
  };

  const routes = new Set<string>();
  for (const page of doc.pages) {
    checkId(page.id);
    if (routes.has(page.route)) errors.push(`Two pages use the route "${page.route}"`);
    routes.add(page.route);

    for (const section of page.sections) {
      checkId(section.id);
      const def = getSectionDef(section.type);
      if (!def) {
        errors.push(`Unknown section type "${section.type}"`);
        continue;
      }
      const settings = settingsSchema(def).safeParse(section.settings);
      if (!settings.success) {
        errors.push(...settings.error.issues.map((i) => `${page.title} › ${def.label}: ${i.path.join(".") || "settings"} ${i.message}`));
      }
      const s = section.settings as Record<string, unknown>;
      if (def.usesCollection) {
        const col = doc.collections.find((c) => c.id === s.collectionId);
        if (!s.collectionId) warnings.push(`${page.title} › ${def.label}: choose a collection`);
        else if (!col) warnings.push(`${page.title} › ${def.label}: its collection no longer exists`);
        if (section.type === "CollectionItem" && !page.route.endsWith("[id]")) {
          warnings.push(`${page.title} › ${def.label}: use it on a page whose route ends with /[id]`);
        }
        if (section.type === "Form" && col && !col.publicSubmit) {
          warnings.push(`${page.title} › ${def.label}: turn on "visitors can submit" for ${col.name}`);
        }
      }
      if (typeof s.imageUrl === "string" && s.imageUrl && !s.imageAlt) {
        warnings.push(`${page.title} › ${def.label}: add an image description for screen-reader users`);
      }
    }
  }

  for (const col of doc.collections) {
    checkId(col.id);
    const keys = new Set<string>();
    for (const f of col.fields) {
      if (keys.has(f.key)) errors.push(`${col.name}: two fields have the same internal name "${f.key}". Give the fields different names.`);
      keys.add(f.key);
      if (f.type === "choice" && !(f.options && f.options.length)) warnings.push(`${col.name} › ${f.label}: add choices`);
    }
  }

  return { errors, warnings };
}

/** Applies a change set atomically: either every operation succeeds and the result is valid, or nothing changes. */
export function applyOps(doc: ProjectDoc, ops: OpInput[]): ApplyResult {
  const next = structuredClone(doc);
  const errors: string[] = [];

  for (const raw of ops) {
    const parsed = opSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push(`Invalid change: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
      continue;
    }
    const error = applyOne(next, parsed.data);
    if (error) errors.push(error);
  }

  if (errors.length) return { ok: false, doc, errors, warnings: [] };
  const check = validateDoc(next);
  if (check.errors.length) return { ok: false, doc, errors: check.errors, warnings: check.warnings };
  return { ok: true, doc: next, errors: [], warnings: check.warnings };
}

/** Plain-language description of an operation, used in the AI review list. */
const THEME_LABELS: Record<string, string> = { primary: "main color", background: "background", text: "text color", font: "font", radius: "corner roundness" };

/** Plain-language description of one operation, using the same labels as the editor (shown to non-technical users). */
export function describeOp(op: OpInput, doc: ProjectDoc): string {
  const pageName = (id: string) => doc.pages.find((p) => p.id === id)?.title ?? id;
  const typeLabel = (type: string) => getSectionDef(type)?.label ?? type;
  const sectionOf = (pageId: string, sectionId: string) => doc.pages.find((p) => p.id === pageId)?.sections.find((x) => x.id === sectionId);
  const sectionName = (pageId: string, sectionId: string) => {
    const section = sectionOf(pageId, sectionId);
    return section ? typeLabel(section.type).toLowerCase() : "a section";
  };
  const settingLabels = (pageId: string, sectionId: string, keys: string[]) => {
    const def = getSectionDef(sectionOf(pageId, sectionId)?.type ?? "");
    return keys.map((k) => (def?.settings.find((d) => d.key === k)?.label ?? k).toLowerCase()).join(", ");
  };
  switch (op.op) {
    case "setProject":
      return `Update project settings${op.name ? ` (name: ${op.name})` : ""}${op.dir ? ` (direction: ${op.dir})` : ""}`;
    case "setTheme":
      return `Change the design: ${Object.keys(op.theme).map((k) => THEME_LABELS[k] ?? k).join(", ")}`;
    case "addPage":
      return `Add page "${op.page.title}" at ${op.page.route}${op.page.sections?.length ? ` with ${op.page.sections.map((s) => typeLabel(s.type).toLowerCase()).join(", ")}` : ""}`;
    case "updatePage":
      return `Update page "${pageName(op.pageId)}"`;
    case "removePage":
      return `Remove page "${pageName(op.pageId)}"`;
    case "movePage":
      return `Move page "${pageName(op.pageId)}"`;
    case "addSection":
      return `Add a ${typeLabel(op.section.type).toLowerCase()} to "${pageName(op.pageId)}"`;
    case "updateSection":
      return `Change the ${sectionName(op.pageId, op.sectionId)} on "${pageName(op.pageId)}": ${settingLabels(op.pageId, op.sectionId, Object.keys(op.settings))}`;
    case "removeSection":
      return `Remove the ${sectionName(op.pageId, op.sectionId)} from "${pageName(op.pageId)}"`;
    case "moveSection":
      return `Move the ${sectionName(op.pageId, op.sectionId)} on "${pageName(op.pageId)}"`;
    case "addCollection":
      return `Create collection "${op.collection.name}" in Data (fields: ${op.collection.fields.map((f) => f.label).join(", ")})`;
    case "updateCollection":
      return `Update collection "${doc.collections.find((c) => c.id === op.collectionId)?.name ?? op.collectionId}"`;
    case "removeCollection":
      return `Remove collection "${doc.collections.find((c) => c.id === op.collectionId)?.name ?? op.collectionId}"`;
  }
}
