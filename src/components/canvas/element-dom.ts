import type { ElementEdit } from "./studio-document";

export type Target = Pick<ElementEdit, "path" | "fingerprint">;
export type Layer = HTMLElement | SVGSVGElement;

function editable(el: Element | null): el is Layer {
  return (
    !!el &&
    (el.namespaceURI === "http://www.w3.org/1999/xhtml" ||
      el.localName === "svg") &&
    !el.matches("script,style,template,link,meta,noscript,br,option,source")
  );
}

// Preserve nested icons and handlers. Mixed runs are deliberately not flattened.
export function labelNode(el: Layer) {
  if (el.matches("input,textarea,select,svg,canvas,iframe,video")) return;
  const runs = Array.from(el.childNodes).filter(
    (n): n is Text => n.nodeType === Node.TEXT_NODE,
  );
  const meaningful = runs.filter((n) => n.data.trim());
  // React often renders a literal and an expression as adjacent text nodes.
  // Keep their identity so later updates and Undo still target the original runs.
  const nodes =
    el.childElementCount === 0 || runs.length === 1
      ? runs
      : meaningful.length === 1
        ? meaningful
        : [];
  if (nodes.length) return { nodes, data: nodes.map((n) => n.data).join("") };
}

export function locate(root: Element, path: string) {
  let el: Element | null = root;
  for (const i of path.split(".")) {
    el = el.children.item(Number(i));
    if (!el) return null;
  }
  return editable(el) ? el : null;
}

function fingerprint(el: Layer) {
  const key = JSON.stringify([
    el.localName,
    el.getAttribute("data-canvas-id"),
    el.id,
    el.getAttribute("class"),
    el.getAttribute("aria-label"),
    labelNode(el)?.data,
  ]);
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++)
    hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
}

export function identify(
  root: Element,
  el: Layer,
  applied: Map<Layer, Target>,
): Target {
  const current = applied.get(el);
  if (current) return { path: current.path, fingerprint: current.fingerprint };
  const path: number[] = [];
  for (let n: Element | null = el; n && n !== root; n = n.parentElement)
    path.unshift(Array.prototype.indexOf.call(n.parentElement!.children, n));
  return { path: path.join("."), fingerprint: fingerprint(el) };
}

// The normal preview remains inert. Let the browser resolve stacking, clipping,
// scrolling and transforms synchronously, then restore before dispatch continues.
export function pick(root: HTMLElement, x: number, y: number) {
  const frame = root.ownerDocument.defaultView?.frameElement;
  if (
    frame instanceof HTMLIFrameElement &&
    frame.hasAttribute("data-devl-frame")
  ) {
    const box = frame.getBoundingClientRect();
    const inside = root.ownerDocument.elementsFromPoint(
      ((x - box.left) * frame.clientWidth) / box.width,
      ((y - box.top) * frame.clientHeight) / box.height,
    );
    return (
      inside.find(
        (el): el is Layer => el !== root && root.contains(el) && editable(el),
      ) ?? null
    );
  }
  const content = root.closest<HTMLElement>("[data-artboard-content]");
  if (!content) return null;
  const inert = content.inert;
  const pointer = content.style.pointerEvents;
  try {
    content.inert = false;
    content.style.pointerEvents = "auto";
    for (const el of document.elementsFromPoint(x, y)) {
      if (el === root || !root.contains(el)) continue;
      if (editable(el)) return el;
    }
    return null;
  } finally {
    content.style.pointerEvents = pointer;
    content.inert = inert;
  }
}

export function applyEdits(
  root: Element,
  edits: readonly ElementEdit[],
  applied: Map<Layer, Target>,
) {
  const undo: (() => void)[] = [];
  for (const edit of edits) {
    const el = locate(root, edit.path);
    if (!el || fingerprint(el) !== edit.fingerprint) continue;
    applied.set(el, edit);
    const label = labelNode(el);
    if (label && edit.text !== undefined) {
      for (const [index, node] of label.nodes.entries()) {
        const original = node.data;
        const text = index === 0 ? edit.text : "";
        node.data = text;
        undo.push(() => {
          if (node.data === text) node.data = original;
        });
      }
    }
    function style(key: string, value?: string) {
      if (value === undefined) return;
      const css = el!.style;
      const previous = css.getPropertyValue(key);
      const priority = css.getPropertyPriority(key);
      css.setProperty(key, value, "important");
      const written = css.getPropertyValue(key);
      undo.push(() => {
        if (
          css.getPropertyValue(key) === written &&
          css.getPropertyPriority(key) === "important"
        )
          css.setProperty(key, previous, priority);
      });
    }
    const px = (n?: number) => (n === undefined ? undefined : n + "px");
    if (
      (edit.x !== undefined ||
        edit.y !== undefined ||
        edit.width !== undefined ||
        edit.height !== undefined) &&
      el.namespaceURI === "http://www.w3.org/1999/xhtml" &&
      getComputedStyle(el).display === "inline"
    )
      style("display", "inline-block");
    if (edit.text?.includes("\n")) style("white-space", "pre-wrap");
    style("color", edit.color);
    style("background-color", edit.background);
    style("width", px(edit.width));
    style("height", px(edit.height));
    style("font-size", px(edit.fontSize));
    style("font-weight", edit.fontWeight?.toString());
    style("letter-spacing", px(edit.tracking));
    style("text-align", edit.align);
    // Restore each original longhand, including asymmetric inline layouts.
    for (const corner of [
      "top-left",
      "top-right",
      "bottom-left",
      "bottom-right",
    ])
      style("border-" + corner + "-radius", px(edit.radius));
    for (const axis of ["column", "row"]) style(axis + "-gap", px(edit.gap));
    for (const side of ["top", "right", "bottom", "left"])
      style("padding-" + side, px(edit.padding));
    style(
      "opacity",
      edit.opacity === undefined ? undefined : String(edit.opacity / 100),
    );
    if (edit.x !== undefined || edit.y !== undefined)
      style("translate", (edit.x ?? 0) + "px " + (edit.y ?? 0) + "px");
  }
  return () => {
    applied.clear();
    for (const restore of undo.reverse()) restore();
  };
}
