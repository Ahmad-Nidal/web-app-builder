"use client";

import { useEffect, useRef, useState } from "react";
import type { OpInput } from "@/lib/core/ops";
import type { ProjectApi } from "./useProject";
import { buttonClass, inputClass, PanelTitle, primaryButtonClass } from "./ui";

interface Proposal {
  reply: string;
  summary: string;
  ops: OpInput[];
  descriptions: string[];
  warnings: string[];
}

interface Turn {
  request: string;
  proposal?: Proposal;
  error?: string;
  /** "skipped": the user sent a new message without applying or rejecting. */
  outcome?: "applied" | "rejected" | "skipped";
}

const SUGGESTIONS = [
  "Add a menu page that lists our dishes with name, price and photo, with a page for each dish",
  "Add a contact page with a form for name, email and message",
  "Make the design warmer with an orange main color and a serif font",
  "Rewrite the home page text for a family bakery in Amman",
];

const OUTCOME_LABEL = { applied: "Applied. Use Undo to revert.", rejected: "Rejected.", skipped: "Not applied." };

/** What the server needs from earlier turns so the AI understands follow-up messages. */
function toHistory(turns: Turn[]) {
  return turns
    .filter((t) => t.proposal)
    .map((t) => ({
      request: t.request,
      reply: t.proposal!.reply,
      changes: t.proposal!.descriptions,
      outcome: t.proposal!.ops.length === 0 ? "none" : t.outcome === "applied" ? "applied" : t.outcome ? "rejected" : "pending",
    }));
}

/** Side chat: stays open next to any editor tab and remembers the conversation. */
export function AiPanel({
  api,
  firstRequest,
  onClose,
  onShowPreview,
}: {
  api: ProjectApi;
  /** Sent automatically once, for example "build a first version" from the new-project form. */
  firstRequest?: string;
  onClose: () => void;
  onShowPreview: () => void;
}) {
  const doc = api.state!.project;
  const [text, setText] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  // Which proposal is shown in the preview as a draft (see api.draft).
  const [previewing, setPreviewing] = useState<number | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [turns]);

  useEffect(() => {
    input.current?.focus();
  }, []);

  // Send the first request once (the ref guards against React running effects twice in development),
  // then drop ?build=1 from the address so a reload does not ask again.
  const firstSent = useRef(false);
  useEffect(() => {
    if (!firstRequest || firstSent.current) return;
    firstSent.current = true;
    window.history.replaceState(null, "", window.location.pathname);
    void send(firstRequest);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on open
  }, [firstRequest]);

  function stopPreview() {
    setPreviewing(null);
    api.setDraft(null);
  }

  async function preview(index: number, proposal: Proposal) {
    if (previewing === index && api.draft) return stopPreview();
    const response = await fetch(`/api/projects/${doc.id}/draft`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ops: proposal.ops }),
    });
    const data = await response.json();
    if (!response.ok) return api.setErrors(data.errors ?? ["Could not preview this proposal"]);
    setPreviewing(index);
    api.setDraft(data.key);
    onShowPreview();
  }

  const update = (index: number, patch: Partial<Turn>) => setTurns((all) => all.map((t, i) => (i === index ? { ...t, ...patch } : t)));

  async function send(request: string) {
    request = request.trim();
    if (!request || busy) return;
    stopPreview();
    // A proposal left open counts as not applied once the user moves on.
    const earlier = turns.map((t) => (t.proposal?.ops.length && !t.outcome ? { ...t, outcome: "skipped" as const } : t));
    const index = earlier.length;
    setTurns([...earlier, { request }]);
    setText("");
    setBusy(true);
    try {
      const response = await fetch(`/api/projects/${doc.id}/ai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request, history: toHistory(earlier), pageId: api.pageId ?? doc.pages[0].id }),
      });
      const data = await response.json();
      if (!response.ok) update(index, { error: (data.errors ?? ["The AI request failed"]).join(", ") });
      else update(index, { proposal: data.proposal });
    } catch {
      update(index, { error: "Could not reach the builder server" });
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  }

  async function applyProposal(index: number, proposal: Proposal) {
    stopPreview();
    const ok = await api.apply(`AI: ${proposal.summary}`, proposal.ops, "ai");
    if (ok) update(index, { outcome: "applied" });
  }

  return (
    <aside aria-label="AI assistant" className="flex h-full min-h-0 w-[360px] shrink-0 flex-col border-s border-slate-200 bg-white p-4">
      <PanelTitle
        action={
          <div className="flex gap-1">
            {turns.length > 0 && (
              <button onClick={() => (stopPreview(), setTurns([]))} className={buttonClass} disabled={busy}>
                New chat
              </button>
            )}
            <button onClick={onClose} className={buttonClass} aria-label="Close AI assistant">
              ✕
            </button>
          </div>
        }
      >
        AI assistant
      </PanelTitle>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pe-1" aria-live="polite">
        {turns.length === 0 && (
          <>
            <p className="text-xs text-slate-500">
              Chat with the AI to change your app. It proposes changes using the same tools as the editor; nothing changes until you press
              Apply, and Undo works as usual. It sees your app&apos;s structure, not the entries in your data.
            </p>
            <p className="text-xs font-medium text-slate-600">Examples:</p>
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => send(s)} className="rounded-md border border-slate-200 px-2 py-1.5 text-start text-xs hover:bg-slate-50">
                {s}
              </button>
            ))}
          </>
        )}
        {turns.map((turn, i) => (
          <div key={i} className="flex flex-col gap-2">
            <p className="max-w-[90%] self-end whitespace-pre-wrap rounded-lg bg-blue-600 px-3 py-2 text-sm text-white">{turn.request}</p>
            {!turn.proposal && !turn.error && <p className="text-sm text-slate-500">Thinking… (usually 10–40 seconds)</p>}
            {turn.error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                {turn.error}
              </p>
            )}
            {turn.proposal && (
              <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                <p className="whitespace-pre-wrap">{turn.proposal.reply}</p>
                {turn.proposal.ops.length > 0 && (
                  <>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Proposed changes</p>
                    <ol className="list-decimal ps-5">
                      {turn.proposal.descriptions.map((d, j) => (
                        <li key={j}>{d}</li>
                      ))}
                    </ol>
                    {turn.proposal.warnings.length > 0 && (
                      <ul className="list-disc ps-5 text-xs text-amber-800">
                        {turn.proposal.warnings.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                    )}
                    {turn.outcome ? (
                      <p className={`text-xs font-semibold ${turn.outcome === "applied" ? "text-green-700" : "text-slate-500"}`}>{OUTCOME_LABEL[turn.outcome]}</p>
                    ) : (
                      <div className="flex gap-2">
                        <button className={primaryButtonClass} onClick={() => applyProposal(i, turn.proposal!)} disabled={api.saving}>
                          Apply
                        </button>
                        <button className={buttonClass} onClick={() => preview(i, turn.proposal!)}>
                          {previewing === i && api.draft ? "Stop preview" : "Preview"}
                        </button>
                        <button
                          className={buttonClass}
                          onClick={() => {
                            stopPreview();
                            update(i, { outcome: "rejected" });
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        ))}
        <div ref={bottom} />
      </div>

      <form
        className="mt-3 flex flex-col gap-2 border-t border-slate-200 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <label htmlFor="ai-request" className="text-xs font-medium text-slate-600">
          Message
        </label>
        <textarea
          id="ai-request"
          ref={input}
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(text);
            }
          }}
          placeholder="Type a message, e.g. add a page with our opening hours"
          className={inputClass}
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400">Enter to send, Shift+Enter for a new line</span>
          <button className={primaryButtonClass} disabled={busy || !text.trim()}>
            {busy ? "Working…" : "Send"}
          </button>
        </div>
      </form>
    </aside>
  );
}
