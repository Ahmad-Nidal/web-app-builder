import { validateEntry } from "@/lib/core/entries";
import { deleteEntry, updateEntry } from "@/lib/data/entries";
import { body, fail, json, route } from "@/lib/server/http";
import { getProject, NotFoundError, projectDb } from "@/lib/server/store";

type Ctx = RouteContext<"/api/projects/[id]/collections/[cid]/entries/[eid]">;

async function load(ctx: Ctx) {
  const { id, cid, eid } = await ctx.params;
  const collection = getProject(id).collections.find((c) => c.id === cid);
  if (!collection) throw new NotFoundError("Collection not found");
  return { id, eid, collection };
}

export const PUT = route(async (request: Request, ctx: Ctx) => {
  const { id, eid, collection } = await load(ctx);
  const { data, errors } = validateEntry(collection, await body(request));
  if (errors.length) return fail(errors, 422);
  const entry = updateEntry(projectDb(id), collection.id, eid, data);
  if (!entry) return fail("Entry not found", 404);
  return json({ entry });
});

export const DELETE = route(async (_request: Request, ctx: Ctx) => {
  const { id, eid, collection } = await load(ctx);
  if (!deleteEntry(projectDb(id), collection.id, eid)) return fail("Entry not found", 404);
  return json({ ok: true });
});
