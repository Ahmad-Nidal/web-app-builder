// POST {ops}: saves a proposed version as a draft so the preview can show it
// before the user applies it. The real project is not changed.
import { changeSetSchema } from "@/lib/core/ops";
import { body, fail, json, route } from "@/lib/server/http";
import { saveDraft } from "@/lib/server/store";

export const POST = route(async (request: Request, ctx: RouteContext<"/api/projects/[id]/draft">) => {
  const { id } = await ctx.params;
  const parsed = changeSetSchema.shape.ops.safeParse((await body(request)).ops);
  if (!parsed.success) return fail("Invalid operations", 400);
  const result = saveDraft(id, parsed.data);
  if (!result.ok) return fail(result.errors, 422);
  return json({ ok: true, key: Date.now().toString(36) });
});
