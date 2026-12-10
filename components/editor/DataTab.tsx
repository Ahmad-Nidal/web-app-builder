"use client";

import { useState } from "react";
import { FIELD_TYPES, type Collection, type FieldType } from "@/lib/core/schema";
import { CollectionAdmin } from "@/lib/admin/CollectionAdmin";
import type { ProjectApi } from "./useProject";
import { buttonClass, Field, iconButtonClass, inputClass, PanelTitle, primaryButtonClass } from "./ui";

const TYPE_LABELS: Record<FieldType, string> = {
  text: "Short text",
  longtext: "Long text",
  number: "Number",
  boolean: "Yes / no",
  date: "Date",
  image: "Image URL",
  choice: "Choice",
};

interface DraftField {
  id?: string;
  label: string;
  type: FieldType;
  required: boolean;
  options: string;
}

export function DataTab({ api }: { api: ProjectApi }) {
  const doc = api.state!.project;
  const [selected, setSelected] = useState<string | "new">(doc.collections[0]?.id ?? "new");
  const collection = doc.collections.find((c) => c.id === selected) ?? null;

  return (
    <div className="grid h-full grid-cols-[230px_1fr] gap-3 overflow-hidden p-3">
      <aside className="overflow-y-auto rounded-lg border border-slate-200 bg-white p-3">
        <PanelTitle>Collections</PanelTitle>
        <p className="mb-3 text-xs text-slate-500">Collections hold your app&apos;s data, such as products, posts or bookings.</p>
        <ul className="mb-3 flex flex-col gap-1">
          {doc.collections.map((c) => (
            <li key={c.id}>
              <button onClick={() => setSelected(c.id)} className={`w-full rounded-md px-2 py-1 text-start text-sm ${c.id === selected ? "bg-blue-50 text-blue-800" : "hover:bg-slate-100"}`}>
                {c.name}
              </button>
            </li>
          ))}
        </ul>
        <button className={buttonClass} onClick={() => setSelected("new")}>
          + New collection
        </button>
      </aside>

      <section className="flex flex-col gap-4 overflow-y-auto rounded-lg border border-slate-200 bg-white p-4">
        <CollectionEditor
          key={`${collection?.id ?? "new"}:${api.syncKey}`}
          api={api}
          collection={collection}
          onCreated={(id) => setSelected(id)}
          onRemoved={() => setSelected(doc.collections.find((c) => c.id !== collection?.id)?.id ?? "new")}
        />
        {collection && (
          <div className="border-t border-slate-200 pt-4">
            <CollectionAdmin key={collection.id + JSON.stringify(collection.fields)} apiBase={`/api/projects/${doc.id}`} collection={collection} />
          </div>
        )}
      </section>
    </div>
  );
}

function CollectionEditor({
  api,
  collection,
  onCreated,
  onRemoved,
}: {
  api: ProjectApi;
  collection: Collection | null;
  onCreated: (id: string) => void;
  onRemoved: () => void;
}) {
  const [name, setName] = useState(collection?.name ?? "");
  const [publicRead, setPublicRead] = useState(collection?.publicRead ?? false); // private by default: data can hold phone numbers
  const [publicSubmit, setPublicSubmit] = useState(collection?.publicSubmit ?? false);
  const [fields, setFields] = useState<DraftField[]>(
    collection?.fields.map((f) => ({ id: f.id, label: f.label, type: f.type, required: f.required, options: (f.options ?? []).join(", ") })) ?? [
      { label: "Name", type: "text", required: true, options: "" },
    ],
  );

  const update = (i: number, patch: Partial<DraftField>) => setFields(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const payload = fields
    .filter((f) => f.label.trim())
    .map((f) => ({
      id: f.id,
      label: f.label.trim(),
      type: f.type,
      required: f.required,
      ...(f.type === "choice" ? { options: f.options.split(",").map((o) => o.trim()).filter(Boolean) } : {}),
    }));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    if (collection) {
      await api.apply(`Update collection "${name}"`, [{ op: "updateCollection", collectionId: collection.id, name: name.trim(), publicRead, publicSubmit, fields: payload }]);
    } else {
      const before = new Set(api.state!.project.collections.map((c) => c.id));
      const ok = await api.apply(`Create collection "${name}"`, [{ op: "addCollection", collection: { name: name.trim(), publicRead, publicSubmit, fields: payload } }]);
      if (ok) {
        const res = await fetch(`/api/projects/${api.state!.project.id}`);
        const created = (await res.json()).project.collections.find((c: Collection) => !before.has(c.id));
        if (created) onCreated(created.id);
      }
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <PanelTitle
        action={
          collection && (
            <button
              type="button"
              className="text-xs text-red-700 hover:underline"
              onClick={async () => {
                if (!confirm(`Remove the "${collection.name}" collection definition? Its entries stay in the database.`)) return;
                if (await api.apply(`Remove collection "${collection.name}"`, [{ op: "removeCollection", collectionId: collection.id }])) onRemoved();
              }}
            >
              Remove collection
            </button>
          )
        }
      >
        {collection ? "Collection" : "New collection"}
      </PanelTitle>
      <Field label="Name" htmlFor="collection-name">
        <input id="collection-name" className={inputClass} placeholder="For example Products" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-xs font-medium text-slate-600">Fields</legend>
        {fields.map((f, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <input aria-label="Field label" className={`${inputClass} max-w-48`} placeholder="Label" value={f.label} onChange={(e) => update(i, { label: e.target.value })} />
            <select aria-label="Field type" className={`${inputClass} max-w-36`} value={f.type} onChange={(e) => update(i, { type: e.target.value as FieldType })}>
              {FIELD_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABELS[t]}
                </option>
              ))}
            </select>
            {f.type === "choice" && (
              <input aria-label="Choices" className={`${inputClass} max-w-56`} placeholder="Choices, comma separated" value={f.options} onChange={(e) => update(i, { options: e.target.value })} />
            )}
            <label className="flex items-center gap-1 text-xs">
              <input type="checkbox" checked={f.required} onChange={(e) => update(i, { required: e.target.checked })} /> Required
            </label>
            <button type="button" className={iconButtonClass} disabled={fields.length === 1} onClick={() => setFields(fields.filter((_, j) => j !== i))} aria-label="Remove field">
              ✕
            </button>
          </div>
        ))}
        <button type="button" className={`${buttonClass} self-start`} onClick={() => setFields([...fields, { label: "", type: "text", required: false, options: "" }])}>
          + Add field
        </button>
      </fieldset>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-xs font-medium text-slate-600">Visitor access</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={publicRead} onChange={(e) => setPublicRead(e.target.checked)} /> Visitors can view entries (for lists and detail pages)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={publicSubmit} onChange={(e) => setPublicSubmit(e.target.checked)} /> Visitors can submit entries (for forms)
        </label>
      </fieldset>

      <button className={`${primaryButtonClass} self-start`}>{collection ? "Save collection" : "Create collection"}</button>
    </form>
  );
}
