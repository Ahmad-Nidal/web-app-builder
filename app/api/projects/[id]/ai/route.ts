// POST {request, history, pageId}: asks the AI for a proposed change set. Nothing is applied here:
// the editor shows the proposal and applies it through /changes with source "ai".
import { AiSetupError, proposeChanges, type ChatTurn } from "@/lib/ai/assistant";
import { body, fail, json, route } from "@/lib/server/http";
import { getProject } from "@/lib/server/store";

export const POST = route(async (request: Request, ctx: RouteContext<"/api/projects/[id]/ai">) => {
  const { id } = await ctx.params;
  const doc = getProject(id);
  const input = await body(request);
  const text = String(input.request ?? "").trim();
  if (!text) return fail("Describe what you want to change");
  if (text.length > 4000) return fail("Please keep the request shorter than 4000 characters");
  try {
    return json({ proposal: await proposeChanges(doc, text, cleanHistory(input.history), {
      pageId: typeof input.pageId === "string" ? input.pageId : undefined,
    }) });
  } catch (error) {
    if (error instanceof AiSetupError) return fail(error.message, 503);
    throw error;
  }
});

// Earlier chat turns from the editor: last 10 only, with text limited in size.
function cleanHistory(value: unknown): ChatTurn[] {
  if (!Array.isArray(value)) return [];
  const str = (v: unknown, max: number) => String(v ?? "").slice(0, max);
  const outcomes = ["applied", "rejected", "pending", "none"] as const;
  return value
    .slice(-10)
    .filter((t) => t && typeof t === "object" && t.request && t.reply)
    .map((t) => ({
      request: str(t.request, 4000),
      reply: str(t.reply, 4000),
      changes: Array.isArray(t.changes) ? t.changes.slice(0, 50).map((c: unknown) => str(c, 300)) : [],
      outcome: outcomes.includes(t.outcome) ? t.outcome : "none",
    }));
}
