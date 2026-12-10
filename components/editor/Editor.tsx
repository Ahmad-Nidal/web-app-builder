"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useProject } from "./useProject";
import { PagesTab } from "./PagesTab";
import { ThemeTab } from "./ThemeTab";
import { DataTab } from "./DataTab";
import { AiPanel } from "./AiPanel";
import { ExportTab } from "./ExportTab";
import { buttonClass } from "./ui";

// Sent once when the user asks the new-project form to build a first version.
const FIRST_BUILD_REQUEST =
  "Build the first version of my app from the project description: the pages, sections and data collections it needs, with real text for my business.";

const TABS = ["Pages", "Data", "Theme", "Export"] as const;
type Tab = (typeof TABS)[number];

export function Editor({ id, build = false }: { id: string; build?: boolean }) {
  const api = useProject(id);
  const [tab, setTab] = useState<Tab>("Pages");
  const [showWarnings, setShowWarnings] = useState(false);
  // The AI chat is opened once and then only hidden, so the conversation survives tab switches.
  const [aiOpen, setAiOpen] = useState(build);
  const [aiMounted, setAiMounted] = useState(build);
  const toggleAi = () => {
    setAiMounted(true);
    setAiOpen(!aiOpen);
  };

  // Ctrl+Z / Ctrl+Y (and Ctrl+Shift+Z) for undo and redo, except while typing in a field,
  // where the browser's own text undo is what the user expects.
  const { undo, redo } = api;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (key === "y" || (key === "z" && e.shiftKey)) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  if (!api.state) {
    return <p className="p-10 text-center text-slate-500">{api.errors.length ? api.errors.join(", ") : "Loading…"}</p>;
  }
  const { project, warnings, history } = api.state;

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center gap-4 border-b border-slate-200 bg-white px-4 py-2">
        <Link href="/" className="text-sm text-slate-500 hover:text-slate-900" aria-label="Back to projects">
          ← Projects
        </Link>
        <h1 className="flex items-center gap-2 font-semibold">
          <span aria-hidden className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-xs text-white">
            ✦
          </span>
          {project.name}
        </h1>
        <nav className="flex gap-1" aria-label="Editor sections">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              aria-current={tab === t ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 text-sm ${tab === t ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
            >
              {t}
            </button>
          ))}
        </nav>
        <div className="ms-auto flex items-center gap-2">
          <span className="text-xs text-slate-400" aria-live="polite">
            {api.saving ? "Saving…" : "All changes saved"}
          </span>
          {warnings.length > 0 && (
            <button onClick={() => setShowWarnings(!showWarnings)} className="rounded-md bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-900">
              {warnings.length} suggestion{warnings.length === 1 ? "" : "s"}
            </button>
          )}
          <button className={buttonClass} onClick={api.undo} disabled={history.length < 2} title={history[0] ? `Undo: ${history[0].summary} (Ctrl+Z)` : undefined}>
            ↶ Undo
          </button>
          <button className={buttonClass} onClick={api.redo} disabled={!api.state.redo} title="Redo the last undone change (Ctrl+Y)">
            ↷ Redo
          </button>
          <a href={`/preview/${project.id}`} target="_blank" className={buttonClass}>
            Open preview
          </a>
          <button
            onClick={toggleAi}
            aria-expanded={aiOpen}
            className={aiOpen ? "rounded-md bg-violet-700 px-3 py-1.5 text-sm font-semibold text-white" : "rounded-md bg-violet-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-violet-700"}
          >
            ✦ AI assistant
          </button>
        </div>
      </header>

      {api.errors.length > 0 && (
        <div role="alert" className="flex items-start gap-3 border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">
          <ul className="flex-1 list-disc ps-4">
            {api.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          <button onClick={() => api.setErrors([])} aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}
      {showWarnings && warnings.length > 0 && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          <p className="font-medium">Suggestions (these never block saving or export):</p>
          <ul className="list-disc ps-5">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <main className="min-h-0 min-w-0 flex-1">
          {tab === "Pages" && <PagesTab api={api} />}
          {tab === "Data" && <DataTab api={api} />}
          {tab === "Theme" && <ThemeTab key={api.syncKey} api={api} />}
          {tab === "Export" && <ExportTab api={api} />}
        </main>
        {aiMounted && (
          <div className={aiOpen ? "contents" : "hidden"}>
            <AiPanel api={api} firstRequest={build ? FIRST_BUILD_REQUEST : undefined} onClose={() => setAiOpen(false)} onShowPreview={() => setTab("Pages")} />
          </div>
        )}
      </div>
    </div>
  );
}
