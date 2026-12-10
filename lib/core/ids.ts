// Stable, readable IDs such as "hero-k3f9". They are written into exported code
// (data-node attributes) so code can always be matched back to the document.
export function newId(prefix: string): string {
  const clean = prefix.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "item";
  const start = /^[a-z]/.test(clean) ? clean : `x-${clean}`;
  const random = Math.random().toString(36).slice(2, 6).padEnd(4, "0");
  return `${start.slice(0, 30)}-${random}`;
}

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "item"
  );
}

export function fieldKey(label: string): string {
  const words = label
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "field";
  const key = words
    .map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()))
    .join("");
  return /^[a-z]/.test(key) ? key : `f${key}`;
}
