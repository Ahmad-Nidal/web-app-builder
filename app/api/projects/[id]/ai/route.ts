// POST {request}: asks the AI for a proposed change set. Nothing is applied here:
// the editor shows the proposal and applies it through /changes with source "ai".
import { AiSetupError, proposeChanges } from "@/lib/ai/assistant";
import { body, fail, json, route } from "@/lib/server/http";
import { getProject } from "@/lib/server/store";

export const POST = route(async (request: Request, ctx: RouteContext<"/api/projects/[id]/ai">) => {
  const { id } = await ctx.params;
  const doc = getProject(id);
  const text = String((await body(request)).request ?? "").trim();
  if (!text) return fail("Describe what you want to change");
  if (text.length > 4000) return fail("Please keep the request shorter than 4000 characters");
  try {
    return json({ proposal: await proposeChanges(doc, text) });
  } catch (error) {
    if (error instanceof AiSetupError) return fail(error.message, 503);
    throw error;
  }
});
