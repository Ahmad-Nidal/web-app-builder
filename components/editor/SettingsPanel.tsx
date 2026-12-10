"use client";

import { useEffect, useRef, useState } from "react";
import type { ProjectDoc, Section } from "@/lib/core/schema";
import type { SectionDef, SettingDef } from "@/lib/sections/catalog";
import { Field, iconButtonClass, inputClass, buttonClass, PanelTitle } from "./ui";

type Settings = Record<string, unknown>;

/** Settings form generated from the section's contract. Changes save automatically. */
export function SettingsPanel({
  section,
  def,
  doc,
  onSave,
}: {
  section: Section;
  def: SectionDef;
  doc: ProjectDoc;
  onSave: (settings: Settings) => void;
}) {
  const [settings, setSettings] = useState<Settings>(section.settings);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<Settings | null>(null);

  useEffect(() => {
    setSettings(section.settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section.id]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (pending.current) onSave(pending.current);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [section.id],
  );

  // Only the fields the user edited are saved (updateSection merges them), so a
  // change made meanwhile by the AI or Undo to other fields is never overwritten.
  function change(key: string, value: unknown) {
    setSettings({ ...settings, [key]: value });
    pending.current = { ...pending.current, [key]: value };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const edited = pending.current;
      pending.current = null;
      if (edited) onSave(edited);
    }, 600);
  }

  return (
    <div>
      <PanelTitle>{def.label}</PanelTitle>
      <p className="mb-4 text-xs text-slate-500">{def.description}</p>
      <div className="flex flex-col gap-4">
        {def.settings.map((setting) => (
          <SettingInput
            key={setting.key}
            id={`${section.id}-${setting.key}`}
            def={setting}
            value={settings[setting.key]}
            settings={settings}
            doc={doc}
            onChange={(v) => change(setting.key, v)}
          />
        ))}
      </div>
    </div>
  );
}

function SettingInput({
  id,
  def,
  value,
  settings,
  doc,
  onChange,
}: {
  id: string;
  def: SettingDef;
  value: unknown;
  settings: Settings;
  doc: ProjectDoc;
  onChange: (value: unknown) => void;
}) {
  switch (def.type) {
    case "textarea":
      return (
        <Field label={def.label} htmlFor={id} help={def.help}>
          <textarea id={id} rows={3} className={inputClass} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />
        </Field>
      );
    case "select":
      return (
        <Field label={def.label} htmlFor={id}>
          <select id={id} className={inputClass} value={String(value ?? def.options?.[0])} onChange={(e) => onChange(e.target.value)}>
            {def.options?.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </Field>
      );
    case "boolean":
      return (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} /> {def.label}
        </label>
      );
    case "number":
      return (
        <Field label={def.label} htmlFor={id}>
          <input
            id={id}
            type="number"
            min={0}
            className={inputClass}
            value={typeof value === "number" ? value : ""}
            onChange={(e) => e.target.value !== "" && onChange(Math.max(0, Math.round(Number(e.target.value))))}
          />
        </Field>
      );
    case "collection":
      return (
        <Field label={def.label} htmlFor={id} help={doc.collections.length ? undefined : "Create a collection in the Data tab first."}>
          <select id={id} className={inputClass} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)}>
            <option value="">Choose a collection…</option>
            {doc.collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      );
    case "field": {
      const collection = doc.collections.find((c) => c.id === settings.collectionId);
      return (
        <Field label={def.label} htmlFor={id}>
          <select id={id} className={inputClass} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} disabled={!collection}>
            <option value="">{collection ? "None" : "Choose a collection first"}</option>
            {collection?.fields.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </Field>
      );
    }
    case "list": {
      const items = Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
      const update = (index: number, key: string, v: unknown) => onChange(items.map((item, i) => (i === index ? { ...item, [key]: v } : item)));
      const empty = Object.fromEntries((def.itemFields ?? []).map((f) => [f.key, ""]));
      return (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-xs font-medium text-slate-600">{def.label}</legend>
          {items.map((item, index) => (
            <div key={index} className="flex flex-col gap-1.5 rounded-md border border-slate-200 bg-slate-50 p-2">
              <div className="flex justify-end gap-1">
                <button type="button" className={iconButtonClass} disabled={index === 0} onClick={() => onChange(swap(items, index, index - 1))} aria-label="Move up">
                  ↑
                </button>
                <button type="button" className={iconButtonClass} disabled={index === items.length - 1} onClick={() => onChange(swap(items, index, index + 1))} aria-label="Move down">
                  ↓
                </button>
                <button type="button" className={iconButtonClass} onClick={() => onChange(items.filter((_, i) => i !== index))} aria-label="Remove">
                  ✕
                </button>
              </div>
              {(def.itemFields ?? []).map((f) =>
                f.type === "textarea" ? (
                  <textarea key={f.key} rows={2} aria-label={f.label} placeholder={f.label} className={inputClass} value={String(item[f.key] ?? "")} onChange={(e) => update(index, f.key, e.target.value)} />
                ) : (
                  <input key={f.key} aria-label={f.label} placeholder={f.label} className={inputClass} value={String(item[f.key] ?? "")} onChange={(e) => update(index, f.key, e.target.value)} />
                ),
              )}
            </div>
          ))}
          <button type="button" className={buttonClass} onClick={() => onChange([...items, empty])}>
            + Add item
          </button>
        </fieldset>
      );
    }
    default:
      return (
        <Field label={def.label} htmlFor={id} help={def.help}>
          <input
            id={id}
            type={def.type === "image" || def.type === "url" ? "text" : "text"}
            placeholder={def.type === "image" ? "https://…" : undefined}
            className={inputClass}
            value={String(value ?? "")}
            onChange={(e) => onChange(e.target.value)}
          />
        </Field>
      );
  }
}

function swap<T>(list: T[], a: number, b: number): T[] {
  const copy = [...list];
  [copy[a], copy[b]] = [copy[b], copy[a]];
  return copy;
}
