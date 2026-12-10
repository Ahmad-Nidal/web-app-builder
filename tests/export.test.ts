import { describe, expect, it } from "vitest";
import { applyOps } from "@/lib/core/ops";
import { DEFAULT_THEME, type ProjectDoc } from "@/lib/core/schema";
import { generateFiles, pageFile } from "@/lib/export/generate";

function shopDoc(): ProjectDoc {
  const base: ProjectDoc = {
    formatVersion: 1,
    id: "shop-abcd",
    name: "Shop",
    lang: "ar",
    dir: "rtl",
    theme: { ...DEFAULT_THEME },
    pages: [{ id: "home-aaaa", title: "Home", route: "/", sections: [] }],
    collections: [],
  };
  const r = applyOps(base, [
    { op: "addCollection", collection: { id: "products", name: "Products", fields: [{ label: "Name", type: "text", required: true }], publicRead: true, publicSubmit: false } },
    { op: "addCollection", collection: { id: "secret", name: "Secret", fields: [{ label: "Note", type: "text", required: false }], publicRead: false, publicSubmit: true } },
    { op: "addSection", pageId: "home-aaaa", section: { id: "hero-1111", type: "Hero", settings: { heading: 'Say "hi"', buttonLabel: "" } } },
    { op: "addSection", pageId: "home-aaaa", section: { id: "list-1111", type: "CollectionList", settings: { collectionId: "products", titleField: "name" } } },
    { op: "addSection", pageId: "home-aaaa", section: { id: "list-2222", type: "CollectionList", settings: { collectionId: "secret" } } },
    { op: "addSection", pageId: "home-aaaa", section: { id: "form-1111", type: "Form", settings: { collectionId: "secret" } } },
    { op: "addPage", page: { id: "item-aaaa", title: "Item", route: "/products/[id]", sections: [{ type: "CollectionItem", settings: { collectionId: "products" } }] } },
  ]);
  if (!r.ok) throw new Error(r.errors.join("; "));
  return r.doc;
}

describe("code generator", () => {
  const files = generateFiles(shopDoc());
  const home = files["app/page.tsx"];

  it("creates one page file per route, including detail pages", () => {
    expect(pageFile("/")).toBe("app/page.tsx");
    expect(pageFile("/products/[id]")).toBe("app/products/[id]/page.tsx");
    expect(files["app/products/[id]/page.tsx"]).toContain("getEntry(db(), \"products\", id)");
  });

  it("keeps stable IDs and leaves out empty settings", () => {
    expect(home).toContain('id="hero-1111"');
    expect(home).not.toContain("buttonLabel");
  });

  it("escapes text that is not safe as a plain attribute", () => {
    expect(home).toContain('heading={"Say \\"hi\\""}');
  });

  it("only reads data from collections that visitors may view", () => {
    expect(home).toContain('listEntries(db(), "products", 12)');
    expect(home).not.toContain('listEntries(db(), "secret"');
  });

  it("sends form submissions to the app's own API", () => {
    expect(home).toContain('action="/api/submit/secret"');
  });

  it("includes the admin panel, RTL layout and extension guide", () => {
    expect(files["app/admin/page.tsx"]).toContain("CollectionAdmin");
    expect(files["lib/site.ts"]).toContain('"dir": "rtl"');
    expect(files["EXTENDING.md"]).toContain("never overwrites a file you changed");
  });
});
