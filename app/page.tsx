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
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const response = await fetch("/api/projects");
    setProjects((await response.json()).projects);
  }

  useEffect(() => {
    load();
  }, []);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const response = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    const { project } = await response.json();
    router.push(`/projects/${project.id}`);
  }

  async function remove(project: ProjectSummary) {
    if (!confirm(`Delete "${project.name}" and all its data? This cannot be undone.`)) return;
    await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
    load();
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12">
      <header className="mb-10">
        <h1 className="text-3xl font-bold">Web App Builder</h1>
        <p className="mt-2 text-slate-600">Build data-driven web apps visually. Export clean code you own, any time.</p>
      </header>

      <form onSubmit={create} className="mb-10 flex gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <label htmlFor="new-project" className="sr-only">
          Project name
        </label>
        <input
          id="new-project"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New project name, for example Sunrise Bakery"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2"
        />
        <button disabled={busy} className="rounded-lg bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
          Create project
        </button>
      </form>

      <h2 className="mb-4 text-lg font-semibold">Your projects</h2>
      {projects === null ? (
        <p className="text-slate-500">Loading…</p>
      ) : projects.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">No projects yet. Create your first one above.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {projects.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <h3 className="text-lg font-semibold">{p.name}</h3>
                <p className="text-sm text-slate-500">
                  {p.pages} page{p.pages === 1 ? "" : "s"} · {p.collections} collection{p.collections === 1 ? "" : "s"} · updated {new Date(p.updatedAt).toLocaleString()}
                </p>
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
