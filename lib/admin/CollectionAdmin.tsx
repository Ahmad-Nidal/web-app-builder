"use client";

// Generic entry manager driven by a collection definition. Used by the builder's
// Data tab and copied unchanged into every exported app as its owner admin panel.
import { useCallback, useEffect, useState } from "react";
import type { Collection, Entry } from "@/lib/core/schema";

const input = "w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm";

export function CollectionAdmin({ apiBase, collection }: { apiBase: string; collection: Collection }) {
  const url = `${apiBase}/collections/${collection.id}/entries`;
  const [entries, setEntries] = useState<Entry[]>([]);
  const [editing, setEditing] = useState<Entry | "new" | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  const load = useCallback(async () => {
    const response = await fetch(url);
    const data = await response.json();
    setEntries(data.entries ?? []);
  }, [url]);

  useEffect(() => {
    let live = true;
    fetch(url)
      .then((r) => r.json())
      .then((data) => live && setEntries(data.entries ?? []));
    return () => {
      live = false;
    };
  }, [url]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data: Record<string, unknown> = {};
    for (const field of collection.fields) {
      const el = form.elements.namedItem(field.key) as HTMLInputElement | null;
      data[field.key] = field.type === "boolean" ? Boolean(el?.checked) : (el?.value ?? "");
    }
    const isNew = editing === "new";
    const response = await fetch(isNew ? url : `${url}/${(editing as Entry).id}`, {
      method: isNew ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) return setErrors(result.errors ?? ["Could not save"]);
    setErrors([]);
    setEditing(null);
    load();
  }

  async function remove(entry: Entry) {
    if (!confirm("Delete this entry?")) return;
    await fetch(`${url}/${entry.id}`, { method: "DELETE" });
    load();
  }

  const shown = collection.fields.slice(0, 4);
  const current = editing && editing !== "new" ? editing.data : {};

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">
          {collection.name} <span className="text-sm font-normal text-slate-500">({entries.length})</span>
        </h3>
        <button onClick={() => setEditing("new")} className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-700">
          + Add entry
        </button>
      </div>

      {editing && (
        <form key={editing === "new" ? "new" : editing.id} onSubmit={save} className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <h4 className="text-sm font-semibold">{editing === "new" ? "New entry" : "Edit entry"}</h4>
          {collection.fields.map((field) => {
            const id = `entry-${field.key}`;
            const value = current[field.key];
            return (
              <div key={field.key} className="flex flex-col gap-1">
                {field.type === "boolean" ? (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name={field.key} defaultChecked={Boolean(value)} /> {field.label}
                  </label>
                ) : (
                  <>
                    <label htmlFor={id} className="text-xs font-medium text-slate-600">
                      {field.label}
                      {field.required && " *"}
                    </label>
                    {field.type === "longtext" ? (
                      <textarea id={id} name={field.key} rows={4} defaultValue={String(value ?? "")} className={input} />
                    ) : field.type === "choice" ? (
                      <select id={id} name={field.key} defaultValue={String(value ?? "")} className={input}>
                        <option value="">—</option>
                        {(field.options ?? []).map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id={id}
                        name={field.key}
                        type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
                        step={field.type === "number" ? "any" : undefined}
                        placeholder={field.type === "image" ? "Image URL, https://…" : undefined}
                        defaultValue={value === null || value === undefined ? "" : String(value)}
                        className={input}
                      />
                    )}
                  </>
                )}
              </div>
            );
          })}
          {errors.length > 0 && (
            <ul role="alert" className="text-sm text-red-700">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <button className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white">Save</button>
            <button type="button" onClick={() => (setEditing(null), setErrors([]))} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-start text-xs text-slate-500">
            <tr>
              {shown.map((f) => (
                <th key={f.key} className="px-3 py-2 text-start font-medium">
                  {f.label}
                </th>
              ))}
              <th className="px-3 py-2 text-start font-medium">Added</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id} className="border-t border-slate-100">
                {shown.map((f) => (
                  <td key={f.key} className="max-w-48 truncate px-3 py-2">
                    {f.type === "boolean" ? (entry.data[f.key] ? "Yes" : "No") : String(entry.data[f.key] ?? "")}
                  </td>
                ))}
                <td className="whitespace-nowrap px-3 py-2 text-slate-500">{new Date(entry.createdAt).toLocaleDateString()}</td>
                <td className="whitespace-nowrap px-3 py-2 text-end">
                  <button onClick={() => setEditing(entry)} className="rounded px-2 py-1 text-blue-700 hover:bg-blue-50">
                    Edit
                  </button>
                  <button onClick={() => remove(entry)} className="rounded px-2 py-1 text-red-700 hover:bg-red-50">
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td colSpan={shown.length + 2} className="px-3 py-6 text-center text-slate-500">
                  No entries yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
