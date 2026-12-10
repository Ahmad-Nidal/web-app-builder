"use client";

import { useState } from "react";
import type { ProjectApi } from "./useProject";
import { Preview } from "./Preview";
import { Field, inputClass, PanelTitle, primaryButtonClass } from "./ui";

export function ThemeTab({ api }: { api: ProjectApi }) {
  const doc = api.state!.project;
  const [form, setForm] = useState({
    name: doc.name,
    description: doc.description ?? "",
    aiInstructions: doc.aiInstructions ?? "",
    dir: doc.dir,
    lang: doc.lang,
    ...doc.theme,
  });

  function save(event: React.FormEvent) {
    event.preventDefault();
    const { name, description, aiInstructions, dir, lang, ...theme } = form;
    api.apply("Update theme and project settings", [
      { op: "setProject", name, description, aiInstructions, dir, lang },
      { op: "setTheme", theme },
    ]);
  }

  const color = (key: "primary" | "background" | "text", label: string) => (
    <Field label={label} htmlFor={`theme-${key}`}>
      <div className="flex gap-2">
        <input id={`theme-${key}`} type="color" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="h-9 w-12 rounded border border-slate-300" />
        <input aria-label={`${label} hex`} className={inputClass} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
      </div>
    </Field>
  );

  return (
    <div className="grid h-full grid-cols-[320px_1fr] gap-3 overflow-hidden p-3">
      <form onSubmit={save} className="flex flex-col gap-4 overflow-y-auto rounded-lg border border-slate-200 bg-white p-4">
        <PanelTitle>Project</PanelTitle>
        <Field label="Project name" htmlFor="project-name">
          <input id="project-name" className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Description (optional)" htmlFor="project-description" help="What the app is for. The AI reads it.">
          <textarea id="project-description" rows={3} className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <Field label="Instructions for the AI (optional)" htmlFor="project-ai" help="Rules the AI assistant always follows in this project. Only you can change them.">
          <textarea id="project-ai" rows={3} className={inputClass} value={form.aiInstructions} onChange={(e) => setForm({ ...form, aiInstructions: e.target.value })} />
        </Field>
        <Field label="Text direction" htmlFor="project-dir" help="Choose right to left for Arabic and other RTL languages.">
          <select id="project-dir" className={inputClass} value={form.dir} onChange={(e) => setForm({ ...form, dir: e.target.value as "ltr" | "rtl" })}>
            <option value="ltr">Left to right</option>
            <option value="rtl">Right to left</option>
          </select>
        </Field>
        <Field label="Language code" htmlFor="project-lang" help='For example "en" or "ar".'>
          <input id="project-lang" className={inputClass} value={form.lang} onChange={(e) => setForm({ ...form, lang: e.target.value })} />
        </Field>

        <PanelTitle>Theme</PanelTitle>
        {color("primary", "Main color")}
        {color("background", "Background")}
        {color("text", "Text")}
        <Field label="Font" htmlFor="theme-font">
          <select id="theme-font" className={inputClass} value={form.font} onChange={(e) => setForm({ ...form, font: e.target.value as "sans" | "serif" | "mono" })}>
            <option value="sans">Modern (sans-serif)</option>
            <option value="serif">Classic (serif)</option>
            <option value="mono">Technical (monospace)</option>
          </select>
        </Field>
        <Field label={`Corner roundness: ${form.radius}px`} htmlFor="theme-radius">
          <input id="theme-radius" type="range" min={0} max={24} value={form.radius} onChange={(e) => setForm({ ...form, radius: Number(e.target.value) })} />
        </Field>
        <button className={primaryButtonClass}>Save settings</button>
      </form>
      <Preview src={`/preview/${doc.id}`} version={api.version} />
    </div>
  );
}
