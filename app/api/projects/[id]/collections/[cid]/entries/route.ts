import { validateEntry } from "@/lib/core/entries";
import { createEntry, listEntries } from "@/lib/data/entries";
import { body, fail, json, route } from "@/lib/server/http";
import { getProject, projectDb } from "@/lib/server/store";
import { NotFoundError } from "@/lib/server/store";

type Ctx = RouteContext<"/api/projects/[id]/collections/[cid]/entries">;

async function load(ctx: Ctx) {
  const { id, cid } = await ctx.params;
  const collection = getProject(id).collections.find((c) => c.id === cid);
  if (!collection) throw new NotFoundError("Collection not found");
  return { id, collection };
}

export const GET = route(async (_request: Request, ctx: Ctx) => {
  const { id, collection } = await load(ctx);
  return json({ collection, entries: listEntries(projectDb(id), collection.id) });
});

export const POST = route(async (request: Request, ctx: Ctx) => {
  const { id, collection } = await load(ctx);
  const { data, errors } = validateEntry(collection, await body(request));
  if (errors.length) return fail(errors, 422);
  return json({ entry: createEntry(projectDb(id), collection.id, data) }, 201);
});
