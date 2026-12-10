"use client";

import { useEffect, useState } from "react";

const WIDTHS = { Desktop: "100%", Tablet: "768px", Mobile: "390px" } as const;

/** Live preview in an iframe, at desktop, tablet or mobile width. Clicking a section selects it. */
export function Preview({
  src,
  version,
  onSelect,
  banner,
}: {
  src: string;
  version: number;
  onSelect?: (sectionId: string) => void;
  /** Shown above the preview, e.g. while showing an AI proposal that is not applied yet. */
  banner?: React.ReactNode;
}) {
  const [width, setWidth] = useState<keyof typeof WIDTHS>("Desktop");

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin === window.location.origin && event.data?.type === "builder:select" && onSelect) onSelect(event.data.id);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onSelect]);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex items-center justify-center gap-1" role="group" aria-label="Preview width">
        {(Object.keys(WIDTHS) as (keyof typeof WIDTHS)[]).map((w) => (
          <button
            key={w}
            onClick={() => setWidth(w)}
            aria-pressed={width === w}
            className={`rounded-md px-3 py-1 text-xs ${width === w ? "bg-slate-800 text-white" : "bg-white text-slate-600 hover:bg-slate-100"}`}
          >
            {w}
          </button>
        ))}
      </div>
      {banner}
      <div className="flex flex-1 justify-center overflow-auto rounded-lg bg-slate-200 p-2">
        <iframe
          key={`${src}-${version}`}
          src={src}
          title="Page preview"
          className="h-full rounded-md bg-white shadow"
          style={{ width: WIDTHS[width], minHeight: "100%" }}
        />
      </div>
    </div>
  );
}
