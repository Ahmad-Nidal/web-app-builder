// AI assistant: turns a plain-language request into a proposed change set.
// The AI never writes code and never touches the document directly. It returns
// operations from the same list the editor uses; they are validated here
// (dry run) and only applied after the user presses Apply (source "ai").
// Privacy: the AI sees the app's structure, never the entries in its database.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { applyOps, describeOp, opSchema, type OpInput } from "@/lib/core/ops";
import { FIELD_TYPES, type ProjectDoc } from "@/lib/core/schema";
import { SECTION_DEFS, type SettingDef } from "@/lib/sections/catalog";

// Model: set ANTHROPIC_MODEL in .env.local (for example "claude-opus-5-5" for the most
// capable model); Claude Sonnet 5.5 is the default because it is faster and cheaper.
export const DEFAULT_MODEL = "claude-sonnet-5-5";
const MODEL = process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL;
const OP_NAMES = opSchema.options.map((o) => o.shape.op.value) as [string, ...string[]];

// Structured output: each operation's fields are sent as a JSON string because
// section settings are free-form objects, which strict JSON schemas cannot express.
// Our own Zod schema (opSchema) then validates every operation.
const proposalSchema = z.object({
  reply: z.string().describe("Short, friendly message to the user (non-technical) about what you propose or why you cannot."),
  summary: z.string().describe("One-line summary of the change, for the history list. Empty if no operations."),
  operations: z.array(
    z.object({
      op: z.enum(OP_NAMES),
      json: z.string().describe("The operation's other fields as a JSON object, without the op name."),
    }),
  ),
});

function describeSetting(s: SettingDef): string {
  const extra = s.options ? ` one of ${s.options.join("|")}` : s.itemFields ? ` list of {${s.itemFields.map((f) => f.key).join(", ")}}` : "";
  return `${s.key} (${s.type}${extra})`;
}

const SYSTEM = `You are the assistant inside a visual web app builder used by non-technical people.
You change their app only by proposing operations on the app's Project Document. You never write code.

## Operations (each one is {"op": name, ...fields})
- setProject: {name?, dir?: "ltr"|"rtl", lang?, description?}
- setTheme: {theme: {primary?, background?, text? (hex "#rrggbb"), font?: "sans"|"serif"|"mono", radius?: 0-32}}
- addPage: {page: {id?, title, route, sections?: [{id?, type, settings?}]}}  route like "/", "/about", "/products/[id]" (the [id] form is a details page for one collection entry). /admin and /api are reserved.
- updatePage: {pageId, title?, route?}
- removePage: {pageId}
- movePage: {pageId, index}
- addSection: {pageId, section: {id?, type, settings?}, index?}
- updateSection: {pageId, sectionId, settings} (settings are merged into the existing ones)
- removeSection: {pageId, sectionId}
- moveSection: {pageId, sectionId, index}
- addCollection: {collection: {id?, name, fields: [{key?, label, type, required?, options?}], publicRead?, publicSubmit?}}
  field types: ${FIELD_TYPES.join(", ")}. "choice" needs options. publicRead = visitors can view entries; publicSubmit = visitors can add entries through a Form.
- updateCollection: {collectionId, name?, publicRead?, publicSubmit?, fields?} (fields replaces the whole list; keep existing field ids and keys)
- removeCollection: {collectionId}

## Section types and their settings
${SECTION_DEFS.map((d) => `- ${d.type}: ${d.description} Settings: ${d.settings.map(describeSetting).join(", ")}`).join("\n")}
"collection" settings take a collection id; "field" settings take a field key of that collection.

## Rules
- Use only the operations, section types and settings above. Refer to existing pages, sections and collections by their id.
- When you create something you will refer to later in the same change, give it a short id yourself (lowercase letters, digits, dashes, e.g. "menu" or "menu-page").
- A list page usually pairs with a details page: CollectionList.detailPath "/menu" and a page "/menu/[id]" with a CollectionItem.
- Add the new page to Navbar links when that helps visitors find it.
- Write real, useful text for the user's business, in the app's language.
- Give every image a description (imageAlt).
- Collections that collect people's details through a Form (bookings, sign-ups, messages) get publicSubmit true and publicRead false, so visitors cannot read each other's details.
- Nothing changes until the user presses Apply, so describe your changes as proposed ("I suggest", "this will add"), never as already done.
- Write your reply in the language the user writes in.
- "This page" or "here" means the page the user is looking at, which the latest message names.
- Follow the owner's instructions for this project when they are given, unless they conflict with these rules.
- Keep changes focused on what the user asked. If the request is unclear or impossible with these operations, return no operations and explain in reply.

## Conversation
Earlier turns are a chat with the same user, so follow-ups like "make it shorter" refer to them. Each earlier answer says whether the user applied or rejected it. The Project Document in the latest message is always the current state: rejected or pending proposals are not in it.`;

export interface AiProposal {
  reply: string;
  summary: string;
  ops: OpInput[];
  descriptions: string[];
  warnings: string[];
}

export class AiSetupError extends Error {}

/** One earlier turn of the chat, as the editor reports it. */
export interface ChatTurn {
  request: string;
  reply: string;
  changes: string[];
  outcome: "applied" | "rejected" | "pending" | "none";
}

const OUTCOME_TEXT = {
  applied: "The user applied these changes.",
  rejected: "The user rejected these changes; they are not in the document.",
  pending: "The user has not applied these changes; they are not in the document.",
  none: "",
};

function historyMessages(history: ChatTurn[]): Anthropic.Beta.BetaMessageParam[] {
  return history.flatMap((turn) => [
    { role: "user" as const, content: turn.request },
    {
      role: "assistant" as const,
      content: [turn.reply, turn.changes.length ? `Proposed changes:\n- ${turn.changes.join("\n- ")}` : "", OUTCOME_TEXT[turn.outcome]]
        .filter(Boolean)
        .join("\n\n"),
    },
  ]);
}

/** Where the user is in the editor when they send a message. */
export interface ChatContext {
  pageId?: string;
}

/** The latest user message: current structure, the owner's instructions, the open page and the request. */
export function requestMessage(doc: ProjectDoc, request: string, context: ChatContext = {}): string {
  const { aiInstructions, ...structure } = doc;
  const page = doc.pages.find((p) => p.id === context.pageId);
  return [
    `Current Project Document:\n\`\`\`json\n${JSON.stringify(structure)}\n\`\`\``,
    aiInstructions ? `Owner's instructions for this project:\n${aiInstructions}` : "",
    page ? `The user is looking at the page "${page.title}" (id ${page.id}, route ${page.route}).` : "",
    `User request: ${request}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function toOps(operations: { op: string; json: string }[]): { ops: OpInput[]; errors: string[] } {
  const ops: OpInput[] = [];
  const errors: string[] = [];
  operations.forEach((o, i) => {
    try {
      const fields = JSON.parse(o.json || "{}");
      // Only the owner sets the AI instructions: the AI may never rewrite its own rules.
      if (o.op === "setProject") delete fields.aiInstructions;
      ops.push({ ...fields, op: o.op } as OpInput);
    } catch {
      errors.push(`Operation ${i + 1} (${o.op}): json is not valid JSON`);
    }
  });
  return { ops, errors };
}

export async function proposeChanges(doc: ProjectDoc, request: string, history: ChatTurn[] = [], context: ChatContext = {}): Promise<AiProposal> {
  let client: Anthropic;
  try {
    client = new Anthropic(); // ANTHROPIC_API_KEY, or an `ant auth login` profile
  } catch {
    throw new AiSetupError("AI is not set up. Run `ant auth login`, or set ANTHROPIC_API_KEY in .env.local, then restart the builder.");
  }

  const messages: Anthropic.Beta.BetaMessageParam[] = [
    ...historyMessages(history),
    {
      role: "user",
      content: requestMessage(doc, request, context),
    },
  ];

  // At most two attempts: if the first proposal does not validate, the errors are sent back once.
  for (let attempt = 1; attempt <= 2; attempt++) {
    let response;
    try {
      response = await client.beta.messages.parse({
        model: MODEL,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default", // a declined request is retried server-side on Anthropic's recommended model
        system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
        messages,
        output_config: { format: betaZodOutputFormat(proposalSchema) },
      });
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
        throw new AiSetupError("The AI credentials were rejected. Check your Anthropic API key or run `ant auth login` again.");
      }
      if (error instanceof Anthropic.APIError) throw new Error(`The AI service returned an error (${error.status}). Please try again.`);
      if (error instanceof Error && /api key|apiKey|auth/i.test(error.message)) {
        throw new AiSetupError("AI is not set up. Run `ant auth login`, or set ANTHROPIC_API_KEY in .env.local, then restart the builder.");
      }
      throw error;
    }

    if (response.stop_reason === "refusal") {
      return { reply: "Sorry, I can't help with that request.", summary: "", ops: [], descriptions: [], warnings: [] };
    }
    const proposal = response.parsed_output;
    if (!proposal) throw new Error("The AI answer could not be read. Please try again.");

    const { ops, errors } = toOps(proposal.operations);
    const check = ops.length ? applyOps(doc, ops) : null;
    const allErrors = [...errors, ...(check && !check.ok ? check.errors : [])];
    if (allErrors.length === 0) {
      return {
        reply: proposal.reply,
        summary: proposal.summary || "AI change",
        ops,
        // Describe with pages from both versions, so pages created in this change show their titles.
        descriptions: ops.map((op) =>
          describeOp(op, { ...doc, pages: [...doc.pages, ...(check?.doc.pages ?? []).filter((p) => !doc.pages.some((q) => q.id === p.id))] }),
        ),
        warnings: check?.warnings ?? [],
      };
    }
    if (attempt === 2) {
      return { reply: `I could not make a valid change: ${allErrors.join("; ")}`, summary: "", ops: [], descriptions: [], warnings: [] };
    }
    messages.push({ role: "assistant", content: response.content as Anthropic.Beta.BetaContentBlockParam[] });
    messages.push({ role: "user", content: `Your operations were rejected by the validator:\n- ${allErrors.join("\n- ")}\nFix them and answer again.` });
  }
  throw new Error("unreachable");
}
