"use client";

import { useEffect } from "react";

/**
 * Keeps site links inside the preview, and in edit mode lets the user click a
 * section to select it in the editor (sent to the parent window).
 */
export function PreviewBridge({ prefix, edit }: { prefix: string; edit: boolean }) {
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (edit) {
        const node = target.closest("[data-node]");
        if (node) {
          event.preventDefault();
          window.parent.postMessage({ type: "builder:select", id: node.getAttribute("data-node") }, window.location.origin);
          return;
        }
      }
      const link = target.closest("a");
      const href = link?.getAttribute("href");
      if (link && href && href.startsWith("/") && !href.startsWith(prefix)) {
        event.preventDefault();
        // Keep the preview mode (?edit=1, ?draft=...) when following a link.
        window.location.href = prefix + href + window.location.search;
      }
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [prefix, edit]);

  if (!edit) return null;
  return <style>{`[data-node]{cursor:pointer}[data-node]:hover{outline:2px dashed #2563eb;outline-offset:-2px}`}</style>;
}
