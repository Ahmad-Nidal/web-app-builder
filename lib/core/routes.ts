// Routing helpers shared by the builder's preview: matching a URL to a page
// (including detail pages such as /products/[id]) and the font stacks for the theme.
// Pure TypeScript: no React or Next.js here.
import type { Page } from "./schema";

/** Finds the page for a URL path. Supports a final "[id]" segment, e.g. "/products/[id]". */
export function matchRoute(pages: Page[], pathname: string): { page: Page; params: { id?: string } } | null {
  const clean = "/" + pathname.split("/").filter(Boolean).join("/");
  const exact = pages.find((p) => p.route === clean);
  if (exact) return { page: exact, params: {} };
  for (const page of pages) {
    if (!page.route.endsWith("/[id]")) continue;
    const base = page.route.slice(0, -"/[id]".length);
    const rest = clean.slice(base.length);
    if (clean.startsWith(base + "/") && /^\/[^/]+$/.test(rest)) return { page, params: { id: rest.slice(1) } };
  }
  return null;
}

export const FONT_STACKS = {
  sans: "ui-sans-serif, system-ui, 'Segoe UI', Tahoma, Arial, sans-serif",
  serif: "ui-serif, Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, 'Cascadia Code', Consolas, monospace",
} as const;
