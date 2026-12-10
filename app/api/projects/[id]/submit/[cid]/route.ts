// Public form submissions in the builder preview. Mirrors the exported app's
// /api/submit/[cid]: only allowed when the collection's "visitors can submit" switch is on.
import { validateEntry } from "@/lib/core/entries";
import { createEntry } from "@/lib/data/entries";
import { body, fail, json, route } from "@/lib/server/http";
import { getProject, projectDb } from "@/lib/server/store";

export const POST = route(async (request: Request, ctx: RouteContext<"/api/projects/[id]/submit/[cid]">) => {
  const { id, cid } = await ctx.params;
  const collection = getProject(id).collections.find((c) => c.id === cid);
  if (!collection || !collection.publicSubmit) return fail("This form is not accepting submissions", 403);
  const { data, errors } = validateEntry(collection, await body(request));
  if (errors.length) return fail(errors, 422);
  createEntry(projectDb(id), collection.id, data);
  return json({ ok: true }, 201);
});
