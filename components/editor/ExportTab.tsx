"use client";

import { useCallback, useEffect, useState } from "react";
import type { ProjectApi } from "./useProject";
import { buttonClass, PanelTitle, primaryButtonClass } from "./ui";

interface FileChange {
  path: string;
  status: "modified" | "deleted" | "added";
}
interface ExportInfo {
  dir: string;
  status: { exportedAt: string; changes: FileChange[]; password: string } | null;
  run: { status: string; url: string; log: string[] } | null;
}
interface ExportResult {
  written: string[];
  unchanged: number;
  preserved: string[];
  removed: string[];
}

const STATUS_TEXT: Record<string, string> = {
  installing: "Installing packages (the first run takes a minute)…",
  starting: "Starting the app…",
  running: "Running",
  failed: "Stopped with an error, see the log below",
  stopped: "Stopped",
};

export function ExportTab({ api }: { api: ProjectApi }) {
  const id = api.state!.project.id;
  const [info, setInfo] = useState<ExportInfo | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch(`/api/projects/${id}/export`);
    if (response.ok) setInfo(await response.json());
  }, [id]);

  useEffect(() => {
    let live = true;
    fetch(`/api/projects/${id}/export`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => live && data && setInfo(data));
    return () => {
      live = false;
    };
  }, [id]);

  // Poll while the site is installing or starting.
  const runStatus = info?.run?.status;
  useEffect(() => {
    if (runStatus !== "installing" && runStatus !== "starting") return;
    const timer = setInterval(load, 1500);
    return () => clearInterval(timer);
  }, [runStatus, load]);

  async function doExport() {
    setBusy(true);
    try {
      const response = await fetch(`/api/projects/${id}/export`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) api.setErrors(data.errors ?? ["Export failed"]);
      else setResult(data.result);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function run(start: boolean) {
    const response = await fetch(`/api/projects/${id}/run`, { method: start ? "POST" : "DELETE" });
    if (!response.ok) api.setErrors((await response.json()).errors ?? ["Could not start the site"]);
    await load();
  }

  const status = info?.status;
  const changes = status?.changes ?? [];
  const running = info?.run && ["installing", "starting", "running"].includes(info.run.status);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 overflow-y-auto p-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <PanelTitle>Export your app</PanelTitle>
        <p className="mb-4 text-sm text-slate-600">
          Creates a complete Next.js app with your pages, an admin panel and an SQLite database. It runs without this builder, so a
          developer can host or extend it. Exporting again updates the app but <strong>never overwrites files a developer changed</strong>{" "}
          or the app&apos;s own data.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button className={primaryButtonClass} onClick={doExport} disabled={busy}>
            {busy ? "Exporting…" : status ? "Export again" : "Export app"}
          </button>
          {/* Exports first, so the ZIP always matches the builder. Status refreshes after the download starts. */}
          <a
            href={`/api/projects/${id}/export/zip`}
            download
            onClick={() => setTimeout(load, 2000)}
            className={buttonClass}
            title="One file to send to a developer. It has the code and data, but not the admin password (.env)."
          >
            ⬇ Download ZIP
          </a>
          {status && <span className="text-xs text-slate-500">Last export: {new Date(status.exportedAt).toLocaleString()}</span>}
        </div>
        {info && status && (
          <dl className="mt-4 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-slate-500">Folder</dt>
            <dd className="break-all font-mono text-xs">{info.dir}</dd>
            <dt className="text-slate-500">Admin password</dt>
            <dd className="font-mono text-xs">
              <Secret value={status.password} />
            </dd>
          </dl>
        )}
        {result && (
          <p role="status" className="mt-3 rounded-md bg-green-50 p-3 text-sm text-green-800">
            Export done: {result.written.length} file{result.written.length === 1 ? "" : "s"} written, {result.unchanged} unchanged
            {result.removed.length > 0 && `, ${result.removed.length} removed`}.
            {result.preserved.length > 0 && (
              <span className="mt-1 block">
                Kept the developer&apos;s version of {result.preserved.join(", ")}. Your newer builder changes to{" "}
                {result.preserved.length === 1 ? "this file are" : "these files are"} saved in <code>.builder/pending/</code> for the
                developer to merge.
              </span>
            )}
          </p>
        )}
      </section>

      {status && (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <PanelTitle
            action={
              <button className={buttonClass} onClick={load}>
                Check again
              </button>
            }
          >
            Changes made outside the builder
          </PanelTitle>
          {changes.length === 0 ? (
            <p className="text-sm text-slate-600">No changes since the last export. The code matches the builder.</p>
          ) : (
            <>
              <p className="mb-3 text-sm text-slate-600">
                These files were changed by a developer or another tool. They are kept as they are on the next export. A changed page is
                treated as custom code: new visual edits to it are not applied until a developer merges them.
              </p>
              <ul className="flex flex-col gap-1 text-sm">
                {changes.map((c) => (
                  <li key={c.path} className="flex items-center gap-2">
                    <span
                      className={`w-20 rounded px-1.5 py-0.5 text-center text-xs font-medium ${
                        c.status === "added" ? "bg-blue-50 text-blue-800" : c.status === "deleted" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {c.status}
                    </span>
                    <span className="font-mono text-xs">{c.path}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {status && (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <PanelTitle>Run full site</PanelTitle>
          <p className="mb-3 text-sm text-slate-600">Starts the exported app on this computer, including any custom code a developer added.</p>
          <div className="flex flex-wrap items-center gap-3">
            {running ? (
              <button className={buttonClass} onClick={() => run(false)}>
                Stop site
              </button>
            ) : (
              <button className={primaryButtonClass} onClick={() => run(true)}>
                Run full site
              </button>
            )}
            {info?.run && <span className="text-sm">{STATUS_TEXT[info.run.status] ?? info.run.status}</span>}
            {info?.run?.status === "running" && (
              <>
                <a className={primaryButtonClass} href={info.run.url} target="_blank" rel="noreferrer">
                  Open site
                </a>
                <a className={buttonClass} href={`${info.run.url}/admin`} target="_blank" rel="noreferrer">
                  Open admin
                </a>
              </>
            )}
          </div>
          {info?.run && info.run.log.length > 0 && (
            <pre className="mt-3 max-h-48 overflow-auto rounded-md bg-slate-900 p-3 text-xs text-slate-100">{info.run.log.slice(-25).join("\n")}</pre>
          )}
        </section>
      )}
    </div>
  );
}

/** Shows a secret only when asked, so it is not visible on screen shares or recordings by default. */
function Secret({ value }: { value: string }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      {shown ? value : "••••••••••"}{" "}
      <button type="button" onClick={() => setShown(!shown)} className="ms-2 font-sans text-blue-700 hover:underline">
        {shown ? "Hide" : "Show"}
      </button>
    </>
  );
}
