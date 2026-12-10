import { describe, expect, it } from "vitest";
import { applyOps, validateDoc } from "@/lib/core/ops";
import { validateEntry } from "@/lib/core/entries";
import { DEFAULT_THEME, type ProjectDoc } from "@/lib/core/schema";

function baseDoc(): ProjectDoc {
  return {
    formatVersion: 1,
    id: "demo-abcd",
    name: "Demo",
    lang: "en",
    dir: "ltr",
    theme: { ...DEFAULT_THEME },
    pages: [{ id: "home-aaaa", title: "Home", route: "/", sections: [] }],
    collections: [],
  };
}

describe("change sets", () => {
  it("adds a section with its default settings", () => {
    const r = applyOps(baseDoc(), [{ op: "addSection", pageId: "home-aaaa", section: { type: "Hero" } }]);
    expect(r.ok).toBe(true);
    expect(r.doc.pages[0].sections[0].type).toBe("Hero");
    expect(r.doc.pages[0].sections[0].settings.heading).toBe("Welcome");
  });

  it("is atomic: one invalid operation rejects the whole change set", () => {
    const doc = baseDoc();
    const r = applyOps(doc, [
      { op: "addSection", pageId: "home-aaaa", section: { type: "Hero" } },
      { op: "removePage", pageId: "missing" },
    ]);
    expect(r.ok).toBe(false);
    expect(r.doc).toBe(doc);
    expect(doc.pages[0].sections).toHaveLength(0);
  });

  it("rejects unknown section types and unknown settings", () => {
    expect(applyOps(baseDoc(), [{ op: "addSection", pageId: "home-aaaa", section: { type: "Carousel" } }]).ok).toBe(false);
    const withHero = applyOps(baseDoc(), [
      { op: "addSection", pageId: "home-aaaa", section: { id: "hero-bbbb", type: "Hero" } },
    ]).doc;
    const r = applyOps(withHero, [{ op: "updateSection", pageId: "home-aaaa", sectionId: "hero-bbbb", settings: { script: "<x>" } }]);
    expect(r.ok).toBe(false);
  });

  it("rejects duplicate and reserved routes", () => {
    expect(applyOps(baseDoc(), [{ op: "addPage", page: { title: "Again", route: "/" } }]).ok).toBe(false);
    expect(applyOps(baseDoc(), [{ op: "addPage", page: { title: "Admin", route: "/admin" } }]).ok).toBe(false);
    expect(applyOps(baseDoc(), [{ op: "addPage", page: { title: "Item", route: "/products/[id]" } }]).ok).toBe(true);
  });

  it("creates collections with stable field keys", () => {
    const r = applyOps(baseDoc(), [
      {
        op: "addCollection",
        collection: { name: "Products", fields: [{ label: "Product name", type: "text", required: true }] },
      },
    ]);
    expect(r.ok).toBe(true);
    expect(r.doc.collections[0].fields[0].key).toBe("productName");
  });

  it("reports accessibility issues as warnings, not errors", () => {
    const doc = baseDoc();
    doc.pages[0].sections.push({ id: "hero-cccc", type: "Hero", settings: { imageUrl: "https://x/y.png", imageAlt: "" } });
    const check = validateDoc(doc);
    expect(check.errors).toHaveLength(0);
    expect(check.warnings.join(" ")).toMatch(/image description/);
  });
});

describe("entries", () => {
  const products = {
    id: "products-aaaa",
    name: "Products",
    publicRead: true,
    publicSubmit: false,
    fields: [
      { id: "f-name", key: "name", label: "Name", type: "text" as const, required: true },
      { id: "f-price", key: "price", label: "Price", type: "number" as const, required: false },
      { id: "f-cat", key: "category", label: "Category", type: "choice" as const, required: false, options: ["Bread", "Cake"] },
    ],
  };

  it("normalizes valid data", () => {
    const r = validateEntry(products, { name: "Baguette", price: "2.5", category: "Bread" });
    expect(r.errors).toHaveLength(0);
    expect(r.data.price).toBe(2.5);
  });

  it("rejects missing required fields and invalid choices", () => {
    const r = validateEntry(products, { price: "x", category: "Soup" });
    expect(r.errors).toHaveLength(3);
  });
});

describe("fixes from the simulated user test", () => {
  it("gives Arabic field labels unique keys", () => {
    const r = applyOps(baseDoc(), [
      { op: "addCollection", collection: { name: "الرحلات", fields: [{ label: "الاسم", type: "text" }, { label: "التاريخ", type: "date" }, { label: "المكان", type: "text" }] } },
    ]);
    expect(r.ok).toBe(true);
    expect(r.doc.collections[0].fields.map((f) => f.key)).toEqual(["field", "field2", "field3"]);
  });

  it("copies the existing navigation bar into a new page", () => {
    const first = applyOps(baseDoc(), [{ op: "addSection", pageId: "home-aaaa", section: { type: "Navbar", settings: { brand: "Club", links: [{ label: "Hikes", href: "/hikes" }] } } }]);
    const r = applyOps(first.doc, [{ op: "addPage", page: { title: "About", route: "/about", sections: [{ type: "Navbar" }] } }]);
    expect(r.doc.pages[1].sections[0].settings).toMatchObject({ brand: "Club", links: [{ label: "Hikes", href: "/hikes" }] });
  });

  it("names a site's first navigation bar after the project", () => {
    const r = applyOps(baseDoc(), [{ op: "addSection", pageId: "home-aaaa", section: { type: "Navbar" } }]);
    expect(r.doc.pages[0].sections[0].settings.brand).toBe("Demo");
  });
});
