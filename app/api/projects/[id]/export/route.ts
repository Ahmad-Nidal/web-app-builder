// GET: export status, files changed by developers since the last export, run state.
// POST: export (or re-export) the project as a self-contained Next.js app.
import { json, route } from "@/lib/server/http";
import { getProject } from "@/lib/server/store";
import { runState } from "@/lib/export/run";
import { detectChanges, exportDir, exportProject } from "@/lib/export/write";

type Ctx = RouteContext<"/api/projects/[id]/export">;

export const GET = route(async (_request: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  getProject(id); // 404 if missing
  return json({ dir: exportDir(id), status: detectChanges(id), run: runState(id) });
});

export const POST = route(async (_request: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  return json({ result: exportProject(id) });
});
