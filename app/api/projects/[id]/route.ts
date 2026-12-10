import { validateDoc } from "@/lib/core/ops";
import { json, route } from "@/lib/server/http";
import { deleteProject, getProject, listHistory, redoCount } from "@/lib/server/store";

export const GET = route(async (_request: Request, ctx: RouteContext<"/api/projects/[id]">) => {
  const { id } = await ctx.params;
  const doc = getProject(id);
  return json({ project: doc, warnings: validateDoc(doc).warnings, history: listHistory(id), redo: redoCount(id) });
});

export const DELETE = route(async (_request: Request, ctx: RouteContext<"/api/projects/[id]">) => {
  const { id } = await ctx.params;
  getProject(id);
  deleteProject(id);
  return json({ ok: true });
});
