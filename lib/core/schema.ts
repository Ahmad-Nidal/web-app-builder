// The Project Document: a framework-independent description of a whole app.
// Pure TypeScript + Zod, no React or Node APIs, so it can be shared by the
// builder, the AI assistant, the code generator and tests.
import { z } from "zod";

export const FIELD_TYPES = ["text", "longtext", "number", "boolean", "date", "image", "choice"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

const idSchema = z.string().regex(/^[a-z][a-z0-9-]{1,40}$/, "IDs use lowercase letters, digits and dashes");
const keySchema = z.string().regex(/^[a-z][a-zA-Z0-9_]{0,40}$/, "Field keys start with a letter and use letters, digits or _");

export const fieldSchema = z.object({
  id: idSchema,
  key: keySchema,
  label: z.string().min(1).max(80),
  type: z.enum(FIELD_TYPES),
  required: z.boolean(),
  options: z.array(z.string().min(1)).optional(),
});
export type Field = z.infer<typeof fieldSchema>;

export const collectionSchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(80),
  fields: z.array(fieldSchema).min(1),
  publicRead: z.boolean(),
  publicSubmit: z.boolean(),
});
export type Collection = z.infer<typeof collectionSchema>;

export const sectionSchema = z.object({
  id: idSchema,
  type: z.string().min(1),
  settings: z.record(z.string(), z.unknown()),
});
export type Section = z.infer<typeof sectionSchema>;

// Routes: "/", "/about", "/products/[id]". "/admin" and "/api" are reserved
// for the exported app's admin panel and data API.
export const routeSchema = z
  .string()
  .regex(/^\/([a-z0-9-]+(\/[a-z0-9-]+)*(\/\[id\])?)?$/, 'Routes look like "/", "/about" or "/products/[id]"')
  .refine((r) => !/^\/(admin|api)(\/|$)/.test(r), "Routes starting with /admin or /api are reserved");

export const pageSchema = z.object({
  id: idSchema,
  title: z.string().min(1).max(80),
  route: routeSchema,
  sections: z.array(sectionSchema),
});
export type Page = z.infer<typeof pageSchema>;

export const themeSchema = z.object({
  primary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  background: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  text: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  font: z.enum(["sans", "serif", "mono"]),
  radius: z.number().min(0).max(32),
});
export type Theme = z.infer<typeof themeSchema>;

export const projectSchema = z.object({
  formatVersion: z.literal(1),
  id: idSchema,
  name: z.string().min(1).max(80),
  /** What the app is for, in the owner's words. Optional; the AI reads it. */
  description: z.string().max(2000).optional(),
  /** Standing instructions for the AI assistant on this project. Only the owner sets them. */
  aiInstructions: z.string().max(4000).optional(),
  lang: z.string().min(2).max(10),
  dir: z.enum(["ltr", "rtl"]),
  theme: themeSchema,
  pages: z.array(pageSchema).min(1),
  collections: z.array(collectionSchema),
});
export type ProjectDoc = z.infer<typeof projectSchema>;

export interface Entry {
  id: string;
  collectionId: string;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_THEME: Theme = {
  primary: "#2563eb",
  background: "#ffffff",
  text: "#111827",
  font: "sans",
  radius: 8,
};
