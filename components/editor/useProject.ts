"use client";

import { useCallback, useEffect, useState } from "react";
import type { OpInput } from "@/lib/core/ops";
import type { ProjectDoc } from "@/lib/core/schema";

export interface HistoryItem {
  seq: number;
  at: string;
  source: string;
  summary: string;
}

interface State {
  project: ProjectDoc;
  warnings: string[];
  history: HistoryItem[];
  /** How many undone changes Redo can bring back. */
  redo: number;
}

/** Loads a project and applies change sets through the API. */
export function useProject(id: string) {
  const [state, setState] = useState<State | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  // Changes when the document is changed by something other than the open form
  // (AI or Undo). Forms use it as part of their key so they reload fresh values.
  const [syncKey, setSyncKey] = useState(0);
  // Key of an AI proposal saved as a draft and shown in the preview, or null.
  const [draft, setDraft] = useState<string | null>(null);
  // The page open in the Pages tab. Shared so the AI knows what "this page" means.
  const [pageId, setPageId] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/projects/${id}`)
      .then((r) => r.json())
      .then((data) => (data.project ? setState(data) : setErrors(data.errors ?? ["Project not found"])));
  }, [id]);

  const accept = useCallback((data: State) => {
    setState({ project: data.project, warnings: data.warnings, history: data.history, redo: data.redo ?? 0 });
    setVersion((v) => v + 1);
  }, []);

  const apply = useCallback(
    async (summary: string, ops: OpInput[], source: "user" | "ai" = "user"): Promise<boolean> => {
      setSaving(true);
      try {
        const response = await fetch(`/api/projects/${id}/changes`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ source, summary, ops }),
        });
        const data = await response.json();
        if (!response.ok) {
          setErrors(data.errors ?? ["The change could not be saved"]);
          return false;
        }
        setErrors([]);
        accept(data);
        if (source !== "user") setSyncKey((k) => k + 1);
        return true;
      } finally {
        setSaving(false);
      }
    },
    [id, accept],
  );

  const step = useCallback(
    async (kind: "undo" | "redo") => {
      const response = await fetch(`/api/projects/${id}/${kind}`, { method: "POST" });
      const data = await response.json();
      if (response.ok) {
        setErrors([]);
        accept(data);
        setSyncKey((k) => k + 1);
      } else setErrors(data.errors ?? [`Nothing to ${kind}`]);
    },
    [id, accept],
  );
  const undo = useCallback(() => step("undo"), [step]);
  const redo = useCallback(() => step("redo"), [step]);

  const refreshPreview = useCallback(() => setVersion((v) => v + 1), []);

  return { state, errors, setErrors, version, syncKey, saving, apply, undo, redo, draft, setDraft, pageId, setPageId, refreshPreview };
}

export type ProjectApi = ReturnType<typeof useProject>;
