// Validates and normalizes entry data against a collection's fields.
// Shared by the builder and the exported app. Pure TypeScript.
import type { Collection } from "./schema";

export function validateEntry(
  collection: Collection,
  input: Record<string, unknown>,
): { data: Record<string, unknown>; errors: string[] } {
  const data: Record<string, unknown> = {};
  const errors: string[] = [];

  for (const field of collection.fields) {
    const raw = input[field.key];
    const empty = raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "");

    if (empty) {
      if (field.type === "boolean") {
        data[field.key] = false;
        continue;
      }
      if (field.required) errors.push(`${field.label} is required`);
      data[field.key] = field.type === "number" ? null : "";
      continue;
    }

    switch (field.type) {
      case "number": {
        const n = typeof raw === "number" ? raw : Number(raw);
        if (Number.isNaN(n)) errors.push(`${field.label} must be a number`);
        data[field.key] = Number.isNaN(n) ? null : n;
        break;
      }
      case "boolean":
        data[field.key] = raw === true || raw === "true" || raw === "on" || raw === 1;
        break;
      case "date": {
        const s = String(raw);
        if (!/^\d{4}-\d{2}-\d{2}/.test(s) || Number.isNaN(Date.parse(s))) errors.push(`${field.label} must be a date`);
        data[field.key] = s.slice(0, 10);
        break;
      }
      case "choice": {
        const s = String(raw);
        if (field.options && field.options.length && !field.options.includes(s)) {
          errors.push(`${field.label} must be one of: ${field.options.join(", ")}`);
        }
        data[field.key] = s;
        break;
      }
      default: {
        const s = String(raw);
        if (s.length > 10000) errors.push(`${field.label} is too long`);
        data[field.key] = s;
      }
    }
  }

  return { data, errors };
}
