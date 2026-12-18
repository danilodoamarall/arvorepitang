"use client";
import { useEffect, useRef } from "react";
import type { ResolvedCanvasNode } from "./studio-document";

// Only a matching opaque clipboard entry can reuse an in-memory Studio node.
// Never deserialize executable markup, asset ids or component definitions.
const format = "application/x-canvasui-node";
function ownsInput(target: EventTarget | null) {
  return (
    target instanceof Element &&
    !!target.closest(
      'input,textarea,select,[contenteditable="true"],[data-canvas-interact="true"],[role="dialog"],[role="textbox"],[role="slider"]',
    )
  );
}

export function useCanvasClipboard(options: {
  active: boolean;
  selected: ResolvedCanvasNode | null;
  generation: { current: number };
  duplicate: (node: ResolvedCanvasNode) => void;
  insertText: (text: string) => void;
  insertImage: (file: File, index: number) => void;
}) {
  const copied = useRef<{
    token: string;
    node: ResolvedCanvasNode;
    generation: number;
  } | null>(null);
  useEffect(() => {
    if (!options.active) return;
    const copy = (event: ClipboardEvent) => {
      if (
        !options.selected ||
        event.defaultPrevented ||
        ownsInput(event.target) ||
        !event.clipboardData ||
        window.getSelection()?.toString()
      )
        return;
      const token = crypto.randomUUID();
      const node = options.selected;
      copied.current = { node, token, generation: options.generation.current };
      event.clipboardData.setData(format, token);
      event.clipboardData.setData(
        "text/plain",
        node.kind === "shape" ? (node.text ?? node.name) : node.name,
      );
      event.preventDefault();
    };
    const paste = (event: ClipboardEvent) => {
      const data = event.clipboardData;
      if (event.defaultPrevented || ownsInput(event.target) || !data) return;
      const local = copied.current;
      if (
        local &&
        data.getData(format) === local.token &&
        options.generation.current === local.generation
      ) {
        event.preventDefault();
        options.duplicate(local.node);
        return;
      }
      const images = Array.from(data.files).filter((f) =>
        f.type.startsWith("image/"),
      );
      if (images.length) {
        event.preventDefault();
        images.forEach(options.insertImage);
        return;
      }
      const text = data.getData("text/plain");
      if (!text.trim()) return;
      event.preventDefault();
      if (/^\s*<svg[\s>]/i.test(text)) {
        options.insertImage(
          new File([text], "Pasted SVG.svg", { type: "image/svg+xml" }),
          0,
        );
      } else options.insertText(text);
    };
    window.addEventListener("copy", copy);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("copy", copy);
      window.removeEventListener("paste", paste);
    };
  }, [options]);
}
