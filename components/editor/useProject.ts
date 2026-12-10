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

  useEffect(() => {
    fetch(`/api/projects/${id}`)
      .then((r) => r.json())
      .then((data) => (data.project ? setState(data) : setErrors(data.errors ?? ["Project not found"])));
  }, [id]);

  const accept = useCallback((data: State) => {
    setState({ project: data.project, warnings: data.warnings, history: data.history });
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

  const undo = useCallback(async () => {
    const response = await fetch(`/api/projects/${id}/undo`, { method: "POST" });
    const data = await response.json();
    if (response.ok) {
      setErrors([]);
      accept(data);
      setSyncKey((k) => k + 1);
    } else setErrors(data.errors ?? ["Nothing to undo"]);
  }, [id, accept]);

  const refreshPreview = useCallback(() => setVersion((v) => v + 1), []);

  return { state, errors, setErrors, version, syncKey, saving, apply, undo, refreshPreview };
}

export type ProjectApi = ReturnType<typeof useProject>;
