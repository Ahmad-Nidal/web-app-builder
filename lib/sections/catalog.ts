// Section contracts: one definition per section type. The settings panel, the
// validator, the AI catalog, the preview and the code generator all read these,
// so what users see, what AI knows about and what gets exported cannot drift.
// Pure TypeScript: no React here.
import { z } from "zod";
import type { Collection } from "@/lib/core/schema";

export type SettingType =
  | "text"
  | "textarea"
  | "url"
  | "image"
  | "select"
  | "boolean"
  | "number"
  | "collection"
  | "field"
  | "list";

export interface SettingDef {
  key: string;
  label: string;
  type: SettingType;
  options?: string[];
  itemFields?: SettingDef[];
  help?: string;
}

export interface SectionDef {
  type: string;
  label: string;
  description: string;
  /** Needs data from a collection. */
  usesCollection: boolean;
  settings: SettingDef[];
  defaults: Record<string, unknown>;
}

export const SECTION_DEFS: SectionDef[] = [
  {
    type: "Navbar",
    label: "Navigation bar",
    description: "Top bar with the site name and links to pages.",
    usesCollection: false,
    settings: [
      { key: "brand", label: "Site name", type: "text" },
      {
        key: "links",
        label: "Links",
        type: "list",
        itemFields: [
          { key: "label", label: "Label", type: "text" },
          { key: "href", label: "Link (for example /about)", type: "url" },
        ],
      },
    ],
    defaults: { brand: "My site", links: [{ label: "Home", href: "/" }] },
  },
  {
    type: "Hero",
    label: "Hero",
    description: "Large heading area at the top of a page, with an optional button and image.",
    usesCollection: false,
    settings: [
      { key: "heading", label: "Heading", type: "text" },
      { key: "subheading", label: "Subheading", type: "textarea" },
      { key: "buttonLabel", label: "Button label", type: "text" },
      { key: "buttonHref", label: "Button link", type: "url" },
      { key: "imageUrl", label: "Image URL", type: "image" },
      { key: "imageAlt", label: "Image description (for screen readers)", type: "text" },
      { key: "align", label: "Alignment", type: "select", options: ["center", "start"] },
    ],
    defaults: {
      heading: "Welcome",
      subheading: "Tell visitors what you offer in one or two sentences.",
      buttonLabel: "",
      buttonHref: "",
      imageUrl: "",
      imageAlt: "",
      align: "center",
    },
  },
  {
    type: "Features",
    label: "Features",
    description: "A grid of short feature or service descriptions.",
    usesCollection: false,
    settings: [
      { key: "heading", label: "Heading", type: "text" },
      {
        key: "items",
        label: "Features",
        type: "list",
        itemFields: [
          { key: "title", label: "Title", type: "text" },
          { key: "text", label: "Description", type: "textarea" },
        ],
      },
    ],
    defaults: {
      heading: "Why choose us",
      items: [
        { title: "Quality", text: "Describe what makes you good." },
        { title: "Service", text: "Describe how you help customers." },
        { title: "Value", text: "Describe why it is worth it." },
      ],
    },
  },
  {
    type: "CollectionList",
    label: "Collection list",
    description: "Shows entries from a collection as cards, such as products or blog posts.",
    usesCollection: true,
    settings: [
      { key: "heading", label: "Heading", type: "text" },
      { key: "collectionId", label: "Collection", type: "collection" },
      { key: "titleField", label: "Title field", type: "field" },
      { key: "textField", label: "Text field", type: "field" },
      { key: "imageField", label: "Image field", type: "field" },
      {
        key: "detailPath",
        label: "Details page path (for example /products)",
        type: "url",
        help: "Leave empty if there is no details page.",
      },
      { key: "limit", label: "Maximum items", type: "number" },
    ],
    defaults: {
      heading: "Our items",
      collectionId: "",
      titleField: "",
      textField: "",
      imageField: "",
      detailPath: "",
      limit: 12,
    },
  },
  {
    type: "CollectionItem",
    label: "Collection item details",
    description: "Shows one entry, chosen by the [id] in the page route. Use it on a page like /products/[id].",
    usesCollection: true,
    settings: [
      { key: "collectionId", label: "Collection", type: "collection" },
      { key: "titleField", label: "Title field", type: "field" },
      { key: "textField", label: "Text field", type: "field" },
      { key: "imageField", label: "Image field", type: "field" },
      { key: "backHref", label: "Back link", type: "url" },
    ],
    defaults: { collectionId: "", titleField: "", textField: "", imageField: "", backHref: "/" },
  },
  {
    type: "Form",
    label: "Form",
    description: "Lets visitors submit an entry into a collection, such as a contact request or booking.",
    usesCollection: true,
    settings: [
      { key: "heading", label: "Heading", type: "text" },
      { key: "collectionId", label: "Collection", type: "collection" },
      { key: "submitLabel", label: "Button label", type: "text" },
      { key: "successMessage", label: "Message after sending", type: "text" },
    ],
    defaults: {
      heading: "Contact us",
      collectionId: "",
      submitLabel: "Send",
      successMessage: "Thank you! We received your message.",
    },
  },
  {
    type: "Footer",
    label: "Footer",
    description: "Bottom of the page with a short text and links.",
    usesCollection: false,
    settings: [
      { key: "text", label: "Text", type: "text" },
      {
        key: "links",
        label: "Links",
        type: "list",
        itemFields: [
          { key: "label", label: "Label", type: "text" },
          { key: "href", label: "Link", type: "url" },
        ],
      },
    ],
    defaults: { text: "© My site", links: [] },
  },
];

export const SECTION_TYPES = SECTION_DEFS.map((d) => d.type);

export function getSectionDef(type: string): SectionDef | undefined {
  return SECTION_DEFS.find((d) => d.type === type);
}

function settingSchema(def: SettingDef): z.ZodType {
  switch (def.type) {
    case "select":
      return z.enum(def.options as [string, ...string[]]);
    case "boolean":
      return z.boolean();
    case "number":
      return z.number().int().min(0).max(1000);
    case "list":
      return z.array(z.object(Object.fromEntries((def.itemFields ?? []).map((f) => [f.key, settingSchema(f)]))).strict()).max(50);
    default:
      return z.string().max(2000);
  }
}

/** Zod schema for a section's settings, built from its contract. Unknown keys are rejected. */
export function settingsSchema(def: SectionDef) {
  return z.object(Object.fromEntries(def.settings.map((s) => [s.key, settingSchema(s).optional()]))).strict();
}

/** Fields a details section lists under its title and text: every field not already shown, except images. */
export function detailFields(collection: Collection | null | undefined, settings: Record<string, unknown>): { key: string; label: string }[] {
  if (!collection) return [];
  const shown = new Set([settings.titleField, settings.textField, settings.imageField]);
  return collection.fields.filter((f) => !shown.has(f.key) && f.type !== "image").map((f) => ({ key: f.key, label: f.label }));
}
