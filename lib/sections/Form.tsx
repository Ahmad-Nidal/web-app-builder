"use client";

import { useState } from "react";
import type { Collection } from "@/lib/core/schema";

export interface FormProps {
  id: string;
  heading?: string;
  collection: Collection | null;
  /** URL that receives the submitted entry as JSON. */
  action: string;
  submitLabel?: string;
  successMessage?: string;
}

export function Form({ id, heading = "", collection, action, submitLabel = "Send", successMessage = "Thank you!" }: FormProps) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [errors, setErrors] = useState<string[]>([]);

  if (!collection) {
    return (
      <section data-node={id} className="px-6 py-16 text-center opacity-60">
        Choose a collection for this form.
      </section>
    );
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data: Record<string, unknown> = {};
    for (const field of collection!.fields) {
      const input = form.elements.namedItem(field.key) as HTMLInputElement | null;
      data[field.key] = field.type === "boolean" ? Boolean(input?.checked) : (input?.value ?? "");
    }
    setStatus("sending");
    setErrors([]);
    const response = await fetch(action, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    if (response.ok) {
      setStatus("sent");
      form.reset();
    } else {
      const result = await response.json().catch(() => ({ errors: ["Something went wrong. Please try again."] }));
      setErrors(result.errors ?? ["Something went wrong. Please try again."]);
      setStatus("idle");
    }
  }

  return (
    <section data-node={id} className="px-6 py-16">
      <div className="mx-auto max-w-xl">
        {heading && <h2 className="mb-8 text-center text-3xl font-bold">{heading}</h2>}
        {status === "sent" ? (
          <p role="status" className="border border-black/10 p-6 text-center" style={{ borderRadius: "var(--radius)" }}>
            {successMessage}
          </p>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            {collection.fields.map((field) => {
              const inputId = `${id}-${field.key}`;
              const common = {
                id: inputId,
                name: field.key,
                required: field.required,
                className: "w-full border border-black/20 bg-transparent px-3 py-2",
                style: { borderRadius: "var(--radius)" },
              };
              if (field.type === "boolean") {
                return (
                  <label key={field.key} htmlFor={inputId} className="flex items-center gap-2">
                    <input type="checkbox" id={inputId} name={field.key} /> {field.label}
                  </label>
                );
              }
              return (
                <div key={field.key} className="flex flex-col gap-1">
                  <label htmlFor={inputId} className="text-sm font-medium">
                    {field.label}
                    {field.required && <span aria-hidden="true"> *</span>}
                  </label>
                  {field.type === "longtext" ? (
                    <textarea rows={4} {...common} />
                  ) : field.type === "choice" ? (
                    <select {...common} defaultValue="">
                      <option value="" disabled>
                        Choose…
                      </option>
                      {(field.options ?? []).map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  ) : (
                    <input type={field.type === "number" ? "number" : field.type === "date" ? "date" : field.type === "image" ? "url" : "text"} {...common} />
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
            <button
              type="submit"
              disabled={status === "sending"}
              className="px-6 py-3 font-semibold text-white disabled:opacity-60"
              style={{ background: "var(--c-primary)", borderRadius: "var(--radius)" }}
            >
              {status === "sending" ? "Sending…" : submitLabel}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
