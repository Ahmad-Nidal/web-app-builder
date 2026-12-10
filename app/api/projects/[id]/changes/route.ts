// Applies a change set from the editor, the AI review screen or code import.
import { z } from "zod";
import { body, fail, json, route } from "@/lib/server/http";
import { applyChangeSet, listHistory, redoCount } from "@/lib/server/store";

const input = z.object({
  source: z.enum(["user", "ai", "import"]).default("user"),
  summary: z.string().min(1).max(300),
  ops: z.array(z.unknown()).min(1).max(200),
});

export const POST = route(async (request: Request, ctx: RouteContext<"/api/projects/[id]/changes">) => {
  const { id } = await ctx.params;
  const parsed = input.safeParse(await body(request));
  if (!parsed.success) return fail(parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`));
  const result = applyChangeSet(id, parsed.data as Parameters<typeof applyChangeSet>[1]);
  if (!result.ok) return fail(result.errors, 422);
  return json({ project: result.doc, warnings: result.warnings, history: listHistory(id), redo: redoCount(id) });
});
