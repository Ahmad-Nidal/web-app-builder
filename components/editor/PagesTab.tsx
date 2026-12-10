"use client";

import { useState } from "react";
import { getSectionDef, SECTION_DEFS } from "@/lib/sections/catalog";
import type { ProjectApi } from "./useProject";
import { Preview } from "./Preview";
import { SettingsPanel } from "./SettingsPanel";
import { buttonClass, Field, iconButtonClass, inputClass, PanelTitle, primaryButtonClass } from "./ui";

export function PagesTab({ api }: { api: ProjectApi }) {
  const doc = api.state!.project;
  const [pageId, setPageId] = useState(doc.pages[0].id);
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [newType, setNewType] = useState("Hero");
  const [newPage, setNewPage] = useState({ title: "", route: "" });

  const page = doc.pages.find((p) => p.id === pageId) ?? doc.pages[0];
  const section = page.sections.find((s) => s.id === sectionId) ?? null;
  const def = section ? getSectionDef(section.type) : undefined;
  const previewPath = page.route === "/" ? "" : page.route.replace("/[id]", "/sample");

  async function addPage(event: React.FormEvent) {
    event.preventDefault();
    const title = newPage.title.trim();
    if (!title) return;
    const route = newPage.route.trim() || "/" + title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const ok = await api.apply(`Add page "${title}"`, [{ op: "addPage", page: { title, route } }]);
    if (ok) setNewPage({ title: "", route: "" });
  }

  async function addSection() {
    const index = section ? page.sections.indexOf(section) + 1 : page.sections.length;
    await api.apply(`Add ${getSectionDef(newType)!.label}`, [{ op: "addSection", pageId: page.id, section: { type: newType }, index }]);
  }

  return (
    <div className="grid h-full grid-cols-[250px_1fr_320px] gap-3 overflow-hidden p-3">
      <aside className="flex flex-col gap-5 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3">
        <div>
          <PanelTitle>Pages</PanelTitle>
          <ul className="flex flex-col gap-1">
            {doc.pages.map((p, index) => (
              <li key={p.id} className={`group flex items-center gap-1 rounded-md px-2 py-1 ${p.id === page.id ? "bg-blue-50 text-blue-800" : "hover:bg-slate-100"}`}>
                <button
                  className="flex-1 text-start text-sm"
                  onClick={() => {
                    setPageId(p.id);
                    setSectionId(null);
                  }}
                >
                  {p.title} <span className="text-xs text-slate-400">{p.route}</span>
                </button>
                <button className={iconButtonClass} disabled={index === 0} onClick={() => api.apply(`Move page "${p.title}"`, [{ op: "movePage", pageId: p.id, index: index - 1 }])} aria-label={`Move ${p.title} up`}>
                  ↑
                </button>
                <button
                  className={iconButtonClass}
                  disabled={doc.pages.length === 1}
                  onClick={() => confirm(`Remove page "${p.title}"?`) && api.apply(`Remove page "${p.title}"`, [{ op: "removePage", pageId: p.id }])}
                  aria-label={`Remove ${p.title}`}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <form onSubmit={addPage} className="mt-3 flex flex-col gap-1.5">
            <input aria-label="New page title" placeholder="New page title" className={inputClass} value={newPage.title} onChange={(e) => setNewPage({ ...newPage, title: e.target.value })} />
            <input aria-label="New page route" placeholder="Route, e.g. /products/[id]" className={inputClass} value={newPage.route} onChange={(e) => setNewPage({ ...newPage, route: e.target.value })} />
            <button className={buttonClass}>+ Add page</button>
          </form>
        </div>

        <div>
          <PanelTitle>Sections on {page.title}</PanelTitle>
          <ul className="flex flex-col gap-1">
            {page.sections.map((s, index) => (
              <li key={s.id} className={`flex items-center gap-1 rounded-md px-2 py-1 ${s.id === sectionId ? "bg-blue-50 text-blue-800" : "hover:bg-slate-100"}`}>
                <button className="flex-1 text-start text-sm" onClick={() => setSectionId(s.id)}>
                  {getSectionDef(s.type)?.label ?? s.type}
                </button>
                <button className={iconButtonClass} disabled={index === 0} onClick={() => api.apply("Move section", [{ op: "moveSection", pageId: page.id, sectionId: s.id, index: index - 1 }])} aria-label="Move up">
                  ↑
                </button>
                <button
                  className={iconButtonClass}
                  disabled={index === page.sections.length - 1}
                  onClick={() => api.apply("Move section", [{ op: "moveSection", pageId: page.id, sectionId: s.id, index: index + 1 }])}
                  aria-label="Move down"
                >
                  ↓
                </button>
                <button
                  className={iconButtonClass}
                  onClick={() => {
                    if (s.id === sectionId) setSectionId(null);
                    api.apply(`Remove ${getSectionDef(s.type)?.label ?? s.type}`, [{ op: "removeSection", pageId: page.id, sectionId: s.id }]);
                  }}
                  aria-label="Remove section"
                >
                  ✕
                </button>
              </li>
            ))}
            {page.sections.length === 0 && <li className="text-sm text-slate-500">No sections yet.</li>}
          </ul>
          <div className="mt-3 flex gap-1.5">
            <select aria-label="Section type to add" className={inputClass} value={newType} onChange={(e) => setNewType(e.target.value)}>
              {SECTION_DEFS.map((d) => (
                <option key={d.type} value={d.type}>
                  {d.label}
                </option>
              ))}
            </select>
            <button className={primaryButtonClass} onClick={addSection}>
              Add
            </button>
          </div>
        </div>
      </aside>

      {api.draft ? (
        <Preview
          src={`/preview/${doc.id}${previewPath}?draft=${api.draft}`}
          version={api.version}
          banner={
            <div role="status" className="mb-2 flex items-center gap-2 rounded-md bg-amber-100 px-3 py-1.5 text-sm text-amber-900">
              <span className="flex-1">Previewing the AI proposal. It is not applied yet; links work, so you can open new pages.</span>
              <button className="rounded border border-amber-300 bg-white px-2 py-0.5 text-xs" onClick={() => api.setDraft(null)}>
                Stop preview
              </button>
            </div>
          }
        />
      ) : (
        <Preview src={`/preview/${doc.id}${previewPath}?edit=1`} version={api.version} onSelect={setSectionId} />
      )}

      <aside className="overflow-y-auto rounded-lg border border-slate-200 bg-white p-4">
        {section && def ? (
          <SettingsPanel
            key={`${section.id}:${api.syncKey}`}
            section={section}
            def={def}
            doc={doc}
            onSave={(settings) => api.apply(`Edit ${def.label}`, [{ op: "updateSection", pageId: page.id, sectionId: section.id, settings }])}
          />
        ) : (
          <PageSettings key={`${page.id}:${api.syncKey}`} api={api} pageId={page.id} />
        )}
      </aside>
    </div>
  );
}

function PageSettings({ api, pageId }: { api: ProjectApi; pageId: string }) {
  const page = api.state!.project.pages.find((p) => p.id === pageId)!;
  const [title, setTitle] = useState(page.title);
  const [route, setRoute] = useState(page.route);
  return (
    <div>
      <PanelTitle>Page settings</PanelTitle>
      <p className="mb-4 text-xs text-slate-500">Select a section in the list or click it in the preview to edit it.</p>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          api.apply(`Update page "${title}"`, [{ op: "updatePage", pageId, title, route }]);
        }}
      >
        <Field label="Title" htmlFor="page-title">
          <input id="page-title" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Route" htmlFor="page-route" help='Use "/[id]" at the end for a details page, for example /products/[id].'>
          <input id="page-route" className={inputClass} value={route} onChange={(e) => setRoute(e.target.value)} />
        </Field>
        <button className={primaryButtonClass}>Save page</button>
      </form>
    </div>
  );
}
