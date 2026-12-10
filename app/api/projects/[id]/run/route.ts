// POST: start the exported app locally ("Run full site"). DELETE: stop it.
import { json, route } from "@/lib/server/http";
import { getProject } from "@/lib/server/store";
import { startSite, stopSite } from "@/lib/export/run";

type Ctx = RouteContext<"/api/projects/[id]/run">;

export const POST = route(async (_request: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  getProject(id);
  return json({ run: startSite(id) });
});

export const DELETE = route(async () => {
  stopSite();
  return json({ ok: true });
});
