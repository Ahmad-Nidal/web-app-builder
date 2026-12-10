import { validateDoc } from "@/lib/core/ops";
import { fail, json, route } from "@/lib/server/http";
import { listHistory, redoCount, undo } from "@/lib/server/store";

export const POST = route(async (_request: Request, ctx: RouteContext<"/api/projects/[id]/undo">) => {
  const { id } = await ctx.params;
  const doc = undo(id);
  if (!doc) return fail("Nothing to undo", 409);
  return json({ project: doc, warnings: validateDoc(doc).warnings, history: listHistory(id), redo: redoCount(id) });
});
