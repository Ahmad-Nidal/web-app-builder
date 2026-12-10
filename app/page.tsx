"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface ProjectSummary {
  id: string;
  name: string;
  pages: number;
  collections: number;
  updatedAt: string;
}

export default function Dashboard() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [creating, setCreating] = useState(false);

  async function load() {
    const response = await fetch("/api/projects");
    setProjects((await response.json()).projects);
  }

  useEffect(() => {
    let live = true;
    fetch("/api/projects")
      .then((r) => r.json())
      .then((data) => live && setProjects(data.projects));
    return () => {
      live = false;
    };
  }, []);

  async function create(form: NewProject) {
    const response = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const { project } = await response.json();
    router.push(`/projects/${project.id}${form.build ? "?build=1" : ""}`);
  }

  async function remove(project: ProjectSummary) {
    if (!confirm(`Delete "${project.name}" and all its data? This cannot be undone.`)) return;
    await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
    load();
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12">
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-72 bg-gradient-to-b from-blue-100/70 via-violet-50/40 to-transparent" />
      <header className="mb-10 flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h1 className="flex items-center gap-3 text-3xl font-bold">
            <span aria-hidden className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-lg text-white shadow-md">
              ✦
            </span>
            Web App Builder
          </h1>
          <p className="mt-2 text-slate-600">Build data-driven web apps visually. Export clean code you own, any time.</p>
        </div>
        <button onClick={() => setCreating(true)} className="rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white shadow-md shadow-blue-600/25 transition hover:-translate-y-0.5 hover:bg-blue-700">
          + Create project
        </button>
      </header>
      {creating && <NewProjectDialog onCancel={() => setCreating(false)} onCreate={create} />}


      <h2 className="mb-4 text-lg font-semibold">Your projects</h2>
      {projects === null ? (
        <p className="text-slate-500">Loading…</p>
      ) : projects.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">No projects yet. Press &ldquo;Create project&rdquo; to start your first one.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {projects.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start gap-3">
                <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-lg font-bold text-white ${avatarColor(p.id)}`}>
                  {[...p.name.trim()][0]?.toUpperCase() ?? "?"}
                </span>
                <div className="min-w-0">
                <h3 className="text-lg font-semibold">{p.name}</h3>
                <p className="text-sm text-slate-500">
                  {p.pages} page{p.pages === 1 ? "" : "s"} · {p.collections} collection{p.collections === 1 ? "" : "s"} · updated {new Date(p.updatedAt).toLocaleDateString()}
                </p>
                </div>
              </div>
              <div className="flex gap-2">
                <a href={`/projects/${p.id}`} className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-blue-700">
                  Open
                </a>
                <a href={`/preview/${p.id}`} target="_blank" className="rounded-lg border border-slate-300 px-4 py-1.5 text-sm hover:bg-slate-50">
                  Preview
                </a>
                <button onClick={() => remove(p)} className="ms-auto rounded-lg px-3 py-1.5 text-sm text-red-700 hover:bg-red-50">
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

interface NewProject {
  name: string;
  description: string;
  aiInstructions: string;
  build: boolean;
}

const field = "w-full rounded-lg border border-slate-300 px-3 py-2";

/** The new-project form: a name, plus optional description and AI instructions. */
function NewProjectDialog({ onCancel, onCreate }: { onCancel: () => void; onCreate: (form: NewProject) => Promise<void> }) {
  const [form, setForm] = useState<NewProject>({ name: "", description: "", aiInstructions: "", build: false });
  const [busy, setBusy] = useState(false);
  const canBuild = form.description.trim().length > 0;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    await onCreate({ ...form, build: form.build && canBuild });
  }

  return (
    <div className="fixed inset-0 z-10 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-6" onKeyDown={(e) => e.key === "Escape" && onCancel()}>
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-project-title"
        className="mt-10 flex w-full max-w-lg flex-col gap-4 rounded-xl bg-white p-6 shadow-xl"
      >
        <h2 id="new-project-title" className="text-xl font-semibold">
          New project
        </h2>
        <div>
          <label htmlFor="new-project-name" className="mb-1 block text-sm font-medium">
            Project name
          </label>
          <input
            id="new-project-name"
            required
            autoFocus
            maxLength={80}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="For example Sunrise Bakery"
            className={field}
          />
        </div>
        <div>
          <label htmlFor="new-project-description" className="mb-1 block text-sm font-medium">
            Description <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <textarea
            id="new-project-description"
            rows={3}
            maxLength={2000}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="What is your app for? For example: a family bakery in Amman. Show our cakes with prices and take orders for pickup."
            className={field}
          />
        </div>

        <fieldset className="flex flex-col gap-3 rounded-lg border border-violet-200 bg-violet-50/50 p-4">
          <legend className="px-1 text-sm font-semibold text-violet-900">✦ AI assistant (optional)</legend>
          <div>
            <label htmlFor="new-project-ai" className="mb-1 block text-sm font-medium">
              Instructions for the AI
            </label>
            <textarea
              id="new-project-ai"
              rows={3}
              maxLength={4000}
              value={form.aiInstructions}
              onChange={(e) => setForm({ ...form, aiInstructions: e.target.value })}
              placeholder="Rules the AI should always follow in this project. For example: friendly tone, short sentences, always show prices in JOD."
              className={field}
            />
            <p className="mt-1 text-xs text-slate-500">You can change these later in the Theme tab.</p>
          </div>
          <label className={`flex items-start gap-2 text-sm ${canBuild ? "" : "text-slate-400"}`}>
            <input type="checkbox" className="mt-0.5" disabled={!canBuild} checked={form.build && canBuild} onChange={(e) => setForm({ ...form, build: e.target.checked })} />
            <span>
              Let the AI draft a first version from the description
              <span className="block text-xs text-slate-500">{canBuild ? "You review the proposal and choose Apply or Reject." : "Write a description first."}</span>
            </span>
          </label>
        </fieldset>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50">
            Cancel
          </button>
          <button disabled={busy} className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
            {busy ? "Creating…" : "Create project"}
          </button>
        </div>
      </form>
    </div>
  );
}

const AVATAR_COLORS = ["bg-blue-600", "bg-violet-600", "bg-emerald-600", "bg-amber-600", "bg-rose-600", "bg-cyan-600"];

/** A stable colour per project, so cards are easy to tell apart at a glance. */
function avatarColor(id: string) {
  let n = 0;
  for (const ch of id) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[n % AVATAR_COLORS.length];
}
