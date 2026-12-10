// The main path, through the real UI: create a project, add a data collection and an entry,
// show it on the home page, check the preview, then export and download the app.
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

test("create → add data → show it on a page → preview → export → download", async ({ page, request }) => {
  const name = `E2E Flower Shop ${Date.now()}`;

  // 1. Create a project with the new-project form.
  await page.goto("/");
  await page.getByRole("button", { name: "+ Create project" }).click();
  await page.getByLabel("Project name").fill(name);
  await page.getByLabel(/Description/).fill("A flower shop that lists its bouquets.");
  await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
  await page.waitForURL(/\/projects\/[a-z0-9-]+$/);
  const id = page.url().split("/").pop()!;
  await expect(page.getByRole("heading", { name })).toBeVisible();

  try {
    // 2. Data tab: a "Bouquets" collection that visitors can view.
    await page.getByRole("button", { name: "Data", exact: true }).click();
    await page.getByRole("button", { name: "+ New collection" }).click();
    await page.getByLabel("Name", { exact: true }).fill("Bouquets");
    await page.getByLabel("Field label").first().fill("Title");
    await page.getByLabel(/Visitors can view entries/).check();
    await page.getByRole("button", { name: "Create collection" }).click();
    await expect(page.getByRole("button", { name: "+ Add entry" })).toBeVisible();

    // 3. Add one entry.
    await page.getByRole("button", { name: "+ Add entry" }).click();
    await page.getByLabel("Title").last().fill("Spring Roses");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("cell", { name: "Spring Roses" })).toBeVisible();

    // 4. Pages tab: add a Collection list to Home and connect it to Bouquets.
    await page.getByRole("button", { name: "Pages", exact: true }).click();
    await page.getByLabel("Section type to add").selectOption("CollectionList");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("button", { name: "Collection list", exact: true }).click();
    await page.getByLabel("Collection", { exact: true }).selectOption({ label: "Bouquets" });
    await page.getByLabel("Title field").selectOption({ label: "Title" });
    await expect(page.getByText("All changes saved")).toBeVisible();

    // 5. The preview shows the entry from the database.
    await expect
      .poll(async () => (await (await request.get(`/preview/${id}`)).text()).includes("Spring Roses"), { timeout: 15_000 })
      .toBe(true);

    // 6. Export, then check the generated code and the download.
    await page.getByRole("button", { name: "Export", exact: true }).click();
    await page.getByRole("button", { name: "Export app" }).click();
    await expect(page.getByText(/Last export:/)).toBeVisible();

    const exported = path.join(process.cwd(), "workspace", id, "export");
    const home = fs.readFileSync(path.join(exported, "app", "page.tsx"), "utf8");
    expect(home).toContain("<CollectionList");
    expect(home).toMatch(/data-node|id="/);
    expect(fs.existsSync(path.join(exported, "data", "app.db"))).toBe(true);
    expect(fs.existsSync(path.join(exported, ".builder", "manifest.json"))).toBe(true);

    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: "⬇ Download ZIP" }).click();
    expect((await download).suggestedFilename()).toBe(`${id}.zip`);
  } finally {
    await request.delete(`/api/projects/${id}`);
  }
});
