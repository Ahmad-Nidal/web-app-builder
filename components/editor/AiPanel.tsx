"use client";

import { useState } from "react";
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
  outcome?: "applied" | "rejected";
}

const SUGGESTIONS = [
  "Add a menu page that lists our dishes with name, price and photo, with a page for each dish",
  "Add a contact page with a form for name, email and message",
  "Make the design warmer with an orange main color and a serif font",
  "Rewrite the home page text for a family bakery in Amman",
];

/** Side chat: stays open next to any editor tab. */
export function AiPanel({ api, onClose }: { api: ProjectApi; onClose: () => void }) {
  const doc = api.state!.project;
  const [text, setText] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const pending = turns.find((t) => t.proposal && t.proposal.ops.length > 0 && !t.outcome);

  const update = (index: number, patch: Partial<Turn>) => setTurns((all) => all.map((t, i) => (i === index ? { ...t, ...patch } : t)));

  async function ask(request: string) {
    if (!request.trim() || busy) return;
    const index = turns.length;
    setTurns((all) => [...all, { request }]);
    setText("");
    setBusy(true);
    try {
      const response = await fetch(`/api/projects/${doc.id}/ai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request }),
      });
      const data = await response.json();
      if (!response.ok) update(index, { error: (data.errors ?? ["The AI request failed"]).join(", ") });
      else update(index, { proposal: data.proposal });
    } catch {
      update(index, { error: "Could not reach the builder server" });
    } finally {
      setBusy(false);
    }
  }

  async function applyProposal(index: number, proposal: Proposal) {
    const ok = await api.apply(`AI: ${proposal.summary}`, proposal.ops, "ai");
    if (ok) update(index, { outcome: "applied" });
  }

  return (
    <aside aria-label="AI assistant" className="flex h-full min-h-0 w-[360px] shrink-0 flex-col border-s border-slate-200 bg-white p-4">
        <PanelTitle
          action={
            <button onClick={onClose} className={buttonClass} aria-label="Close AI assistant">
              ✕
            </button>
          }
        >
          AI assistant
        </PanelTitle>
        <p className="mb-3 text-xs text-slate-500">
          Describe what you want. The AI proposes changes using the same tools as the editor; nothing changes until you press Apply, and
          Undo works as usual. It sees your app&apos;s structure, not the entries in your data.
        </p>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto" aria-live="polite">
          {turns.length === 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-slate-600">Try:</p>
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => ask(s)} className="rounded-md border border-slate-200 p-2 text-start text-sm hover:bg-slate-50">
                  {s}
                </button>
              ))}
            </div>
          )}
          {turns.map((turn, i) => (
            <div key={i} className="flex flex-col gap-2">
              <p className="self-end rounded-lg bg-blue-600 px-3 py-2 text-sm text-white">{turn.request}</p>
              {!turn.proposal && !turn.error && <p className="text-sm text-slate-500">Thinking…</p>}
              {turn.error && (
                <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                  {turn.error}
                </p>
              )}
              {turn.proposal && (
                <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                  <p>{turn.proposal.reply}</p>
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
                        <p className={`text-xs font-semibold ${turn.outcome === "applied" ? "text-green-700" : "text-slate-500"}`}>
                          {turn.outcome === "applied" ? "Applied. Use Undo to revert." : "Rejected."}
                        </p>
                      ) : (
                        <div className="flex gap-2">
                          <button className={primaryButtonClass} onClick={() => applyProposal(i, turn.proposal!)} disabled={api.saving}>
                            Apply
                          </button>
                          <button className={buttonClass} onClick={() => update(i, { outcome: "rejected" })}>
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
        </div>

        <form
          className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
        >
          <label htmlFor="ai-request" className="sr-only">
            Request
          </label>
          <textarea
            id="ai-request"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="For example: add a page with our opening hours"
            className={inputClass}
            disabled={busy}
          />
          <button className={primaryButtonClass} disabled={busy || !text.trim() || Boolean(pending)}>
            {busy ? "Working…" : pending ? "Apply or reject the proposal first" : "Ask AI"}
          </button>
        </form>
    </aside>
  );
}
