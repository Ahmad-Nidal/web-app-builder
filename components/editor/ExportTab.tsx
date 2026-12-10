"use client";

import type { ProjectApi } from "./useProject";

export function ExportTab({ api }: { api: ProjectApi }) {
  void api;
  return <p className="p-10 text-center text-slate-500">Export coming next.</p>;
}
