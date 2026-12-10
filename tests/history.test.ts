import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// Use a temporary workspace so tests never touch real projects.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "builder-test-"));
process.env.WORKSPACE_DIR = dir;
const store = await import("@/lib/server/store");

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const primary = (id: string) => store.getProject(id).theme.primary;
const setColor = (id: string, color: string) => store.applyChangeSet(id, { source: "user", summary: color, ops: [{ op: "setTheme", theme: { primary: color } }] });

describe("history: undo, redo and drafts", () => {
  it("undoes and redoes changes in order", () => {
    const { id } = store.createProject("History test");
    setColor(id, "#111111");
    setColor(id, "#222222");
    store.undo(id);
    store.undo(id);
    expect(store.redoCount(id)).toBe(2);
    store.redo(id);
    expect(primary(id)).toBe("#111111");
    store.redo(id);
    expect(primary(id)).toBe("#222222");
    expect(store.redo(id)).toBeNull();
  });

  it("clears redo when a new change is made", () => {
    const { id } = store.createProject("Redo clear test");
    setColor(id, "#333333");
    store.undo(id);
    setColor(id, "#444444");
    expect(store.redoCount(id)).toBe(0);
    expect(store.redo(id)).toBeNull();
  });

  it("saves a draft without changing the project", () => {
    const { id } = store.createProject("Draft test");
    const before = primary(id);
    const result = store.saveDraft(id, [{ op: "setTheme", theme: { primary: "#555555" } }]);
    expect(result.ok).toBe(true);
    expect(store.getDraft(id)?.theme.primary).toBe("#555555");
    expect(primary(id)).toBe(before);
  });
});
