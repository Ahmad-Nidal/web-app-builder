import { describe, expect, it } from "vitest";
import { requestMessage } from "@/lib/ai/assistant";
import { applyOps } from "@/lib/core/ops";
import { DEFAULT_THEME, type ProjectDoc } from "@/lib/core/schema";

const doc: ProjectDoc = {
  formatVersion: 1,
  id: "cafe-abcd",
  name: "Cafe",
  description: "A small cafe in Amman",
  aiInstructions: "Always use a friendly tone.",
  lang: "en",
  dir: "ltr",
  theme: { ...DEFAULT_THEME },
  pages: [
    { id: "home-aaaa", title: "Home", route: "/", sections: [] },
    { id: "menu-bbbb", title: "Menu", route: "/menu", sections: [] },
  ],
  collections: [],
};

describe("AI request message", () => {
  it("names the page the user is looking at and the owner's instructions", () => {
    const text = requestMessage(doc, "make this page shorter", { pageId: "menu-bbbb" });
    expect(text).toContain('looking at the page "Menu" (id menu-bbbb, route /menu)');
    expect(text).toContain("Owner's instructions for this project:\nAlways use a friendly tone.");
    expect(text).toContain('"description":"A small cafe in Amman"');
    expect(text.endsWith("User request: make this page shorter")).toBe(true);
  });

  it("sends the instructions once, outside the document, and skips an unknown page", () => {
    const text = requestMessage(doc, "hi", { pageId: "missing" });
    expect(text).not.toContain('"aiInstructions"');
    expect(text).not.toContain("looking at");
  });
});

describe("project description and AI instructions", () => {
  it("are set and cleared through setProject", () => {
    const set = applyOps(doc, [{ op: "setProject", description: "New text", aiInstructions: "Be brief." }]);
    expect(set.ok).toBe(true);
    expect(set.doc.description).toBe("New text");
    expect(set.doc.aiInstructions).toBe("Be brief.");
    const cleared = applyOps(set.doc, [{ op: "setProject", description: "", aiInstructions: "" }]);
    expect(cleared.doc.description).toBeUndefined();
    expect(cleared.doc.aiInstructions).toBeUndefined();
  });
});
