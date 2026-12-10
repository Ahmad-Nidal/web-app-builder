import { validateDoc } from "@/lib/core/ops";
import { fail, json, route } from "@/lib/server/http";
import { listHistory, redo, redoCount } from "@/lib/server/store";

export const POST = route(async (_request: Request, ctx: RouteContext<"/api/projects/[id]/redo">) => {
  const { id } = await ctx.params;
  const doc = redo(id);
  if (!doc) return fail("Nothing to redo", 409);
  return json({ project: doc, warnings: validateDoc(doc).warnings, history: listHistory(id), redo: redoCount(id) });
});
