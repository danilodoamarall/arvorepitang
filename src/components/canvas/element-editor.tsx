"use client";

import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import {
  applyEdits,
  identify,
  labelNode,
  locate,
  pick,
  type Layer,
  type Target,
} from "./element-dom";
import {
  elementLimits,
  type ElementEdit,
  type ElementStyle,
} from "./studio-document";

const empty: ElementEdit[] = [];
const same = (a: Target, b: Target) =>
  a.path === b.path && a.fingerprint === b.fingerprint;
type Rect = { left: number; top: number; width: number; height: number };
type Info = {
  rect: Rect;
  tag: string;
  text?: string;
  values: ElementStyle;
  parent: Target | null;
  children: { target: Target; name: string }[];
};
type Gesture = {
  startX: number;
  startY: number;
  base: ElementStyle;
  resize: boolean;
  pointer: number;
};
function rectFor(el: Element, host: HTMLElement, zoom: number): Rect {
  const frame = el.ownerDocument.defaultView?.frameElement;
  if (
    frame instanceof HTMLIFrameElement &&
    frame.hasAttribute("data-devl-frame")
  ) {
    const offset = rectFor(frame, host, zoom);
    const box = el.getBoundingClientRect();
    return {
      left: offset.left + box.left,
      top: offset.top + box.top,
      width: box.width,
      height: box.height,
    };
  }
  const box = el.getBoundingClientRect(),
    origin = host.getBoundingClientRect();
  return {
    left: (box.x - origin.x) / zoom,
    top: (box.y - origin.y) / zoom,
    width: box.width / zoom,
    height: box.height / zoom,
  };
}
function asHex(value: string) {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return "#000000";
  ctx.fillStyle = value;
  const hex = ctx.fillStyle;
  if (hex.startsWith("#")) return hex;
  ctx.fillRect(0, 0, 1, 1);
  return (
    "#" +
    Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("")
  );
}
function inspect(
  root: HTMLElement,
  el: Layer,
  host: HTMLElement,
  zoom: number,
  applied: Map<Layer, Target>,
): Info {
  const css = getComputedStyle(el),
    rect = rectFor(el, host, zoom);
  const parent = el.parentElement;
  return {
    rect,
    tag: el.localName,
    text: labelNode(el)?.data,
    parent: parent && parent !== root ? identify(root, parent, applied) : null,
    children: Array.from(el.children).flatMap((child, i) => {
      const target = locate(el, String(i));
      return target
        ? [
            {
              target: identify(root, target, applied),
              name:
                child.localName +
                "  " +
                (child.getAttribute("aria-label") ||
                  labelNode(target)?.data.trim().slice(0, 50) ||
                  String(i + 1)),
            },
          ]
        : [];
    }),
    values: {
      x: 0,
      y: 0,
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      fontSize: parseFloat(css.fontSize),
      fontWeight: parseFloat(css.fontWeight) || 400,
      tracking: parseFloat(css.letterSpacing) || 0,
      opacity: Math.round(Number(css.opacity) * 100),
      radius: parseFloat(css.borderTopLeftRadius) || 0,
      padding: parseFloat(css.paddingTop) || 0,
      gap: parseFloat(css.gap) || 0,
      color: asHex(css.color),
      background: asHex(css.backgroundColor),
      ...applied.get(el),
    },
  };
}

function screenContent(host: HTMLDivElement | null) {
  const frame = host?.querySelector<HTMLIFrameElement>(
    "iframe[data-devl-frame]",
  );
  return frame
    ? (frame.contentDocument?.querySelector<HTMLElement>("body > main") ?? null)
    : host;
}

export function ElementEditor({
  screen,
  panel,
  panning,
  elements = empty,
  zoom,
  onChange,
  onDone,
}: {
  screen: RefObject<HTMLDivElement | null>;
  panel: HTMLElement | null;
  panning: boolean;
  elements?: ElementEdit[];
  zoom: number;
  onChange: (next: ElementEdit[]) => void;
  onDone: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const applied = useRef(new Map<Layer, Target>());
  const [selection, select] = useState<Target | null>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const [hover, setHover] = useState<Rect | null>(null);
  const [typing, setTyping] = useState(false);
  const gesture = useRef<Gesture | null>(null);
  const [preview, setPreview] = useState<ElementStyle | null>(null);
  const [missing, setMissing] = useState(0);
  const current = elements.find((e) => selection && same(e, selection));
  const display = useMemo(
    () =>
      preview && selection
        ? [
            ...elements.filter((e) => e.path !== selection.path),
            { ...selection, ...current, ...preview },
          ]
        : elements,
    [preview, selection, elements, current],
  );

  useLayoutEffect(() => {
    const container = host.current!;
    const surface = container.parentElement!;
    const map = applied.current;
    if (!panel && !display.length) return;
    let restore = () => {};
    let frame = 0;
    const measure = () => {
      const root = screenContent(screen.current);
      if (!root || !panel) return;
      const el = selection && locate(root, selection.path);
      const next =
        el && selection && same(identify(root, el, map), selection)
          ? inspect(root, el, container, zoom, map)
          : null;
      setInfo((old) =>
        JSON.stringify(old) === JSON.stringify(next) ? old : next,
      );
      setMissing(display.length - map.size);
    };
    let frameDoc: Document | undefined;
    const resize = new ResizeObserver(measure);
    const observe = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(sync);
    });
    function sync() {
      frame = 0;
      observe.disconnect();
      resize.disconnect();
      restore();
      const root = screenContent(screen.current);
      if (root) {
        if (frameDoc !== root.ownerDocument) {
          frameDoc?.removeEventListener("scroll", measure, true);
          frameDoc = root.ownerDocument;
          if (frameDoc !== document)
            frameDoc.addEventListener("scroll", measure, true);
        }
        restore = applyEdits(root, display, map);
        const el = selection && locate(root, selection.path);
        if (panel && el) resize.observe(el);
        observe.observe(root, {
          childList: true,
          characterData: true,
          attributes: true,
          attributeFilter: ["class", "id", "data-canvas-id", "aria-label"],
          subtree: true,
        });
      } else observe.observe(surface, { childList: true, subtree: true });
      measure();
    }
    const onLoad = (e: Event) => {
      if (e.target instanceof HTMLIFrameElement && !frame)
        frame = requestAnimationFrame(sync);
    };
    surface.addEventListener("load", onLoad, true);
    sync();
    surface.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(frame);
      frameDoc?.removeEventListener("scroll", measure, true);
      surface.removeEventListener("load", onLoad, true);
      surface.removeEventListener("scroll", measure, true);
      observe.disconnect();
      resize.disconnect();
      restore();
    };
  }, [display, panel, screen, selection, zoom]);

  function commit(patch: ElementStyle | null) {
    if (!selection || !info) return;
    const rest = elements.filter((e) => e.path !== selection.path);
    if (patch) rest.push({ ...selection, ...current, ...patch });
    onChange(rest);
  }
  function cancel() {
    gesture.current = null;
    setPreview(null);
  }
  useLayoutEffect(() => {
    if (!panel) return;
    function keys(e: KeyboardEvent) {
      if (e.key === "Escape" && gesture.current) {
        e.preventDefault();
        cancel();
        return;
      }
      if (
        e.defaultPrevented ||
        e.isComposing ||
        (e.target instanceof Element &&
          e.target.closest("input,textarea,select,[contenteditable=true]"))
      )
        return;
      if (e.key === "Escape" && selection) {
        e.preventDefault();
        select(null);
        setTyping(false);
        return;
      }
      if (!info || !selection || e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        e.key === "Enter" &&
        info.text !== undefined &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        e.preventDefault();
        setTyping(true);
      }
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const x =
          (current?.x ?? 0) +
          step *
            (Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft"));
        const y =
          (current?.y ?? 0) +
          step * (Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp"));
        commit({ x: bound("x", x), y: bound("y", y) });
      }
    }
    window.addEventListener("keydown", keys, true);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("keydown", keys, true);
      window.removeEventListener("blur", cancel);
    };
  });
  function hit(e: React.PointerEvent | React.MouseEvent) {
    const root = screenContent(screen.current);
    if (!root) return;
    const el = pick(root, e.clientX, e.clientY);
    if (el) return { el, target: identify(root, el, applied.current) };
  }
  return (
    <>
      <div
        ref={host}
        data-element-overlay={panel ? "active" : undefined}
        className={
          panel
            ? "absolute inset-0 z-10 cursor-default touch-none"
            : "pointer-events-none absolute inset-0 invisible"
        }
        onMouseDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          if (
            panning ||
            e.button !== 0 ||
            !e.isPrimary ||
            (e.target as Element).closest("textarea")
          )
            return;
          if (
            document.activeElement instanceof HTMLElement &&
            document.activeElement.matches("input,textarea")
          )
            document.activeElement.blur();
          const resizing = (e.target as Element).hasAttribute(
            "data-element-resize",
          );
          const onLabel = (e.target as Element).hasAttribute(
            "data-element-drag",
          );
          const item =
            (resizing || onLabel) && selection ? { target: selection } : hit(e);
          setHover(null);
          select(item?.target ?? null);
          if (!item) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const base = elements.find((edit) => same(edit, item.target));
          gesture.current = {
            pointer: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            base: resizing ? info!.values : (base ?? {}),
            resize: resizing,
          };
        }}
        onPointerMove={(e) => {
          const drag = gesture.current;
          if (!drag) {
            if (typing || panning) return;
            const el = hit(e)?.el;
            setHover(el ? rectFor(el, e.currentTarget, zoom) : null);
            return;
          }
          if (drag.pointer !== e.pointerId) return;
          const dx = e.clientX - drag.startX,
            dy = e.clientY - drag.startY;
          if (Math.hypot(dx, dy) < 3) {
            setPreview(null);
            return;
          }
          const delta = (key: keyof typeof elementLimits, n: number) =>
            bound(key, (drag.base[key] ?? 0) + Math.round(n / zoom));
          setPreview(
            drag.resize
              ? { width: delta("width", dx), height: delta("height", dy) }
              : { x: delta("x", dx), y: delta("y", dy) },
          );
        }}
        onPointerLeave={() => setHover(null)}
        onPointerUp={(e) => {
          if (gesture.current?.pointer === e.pointerId) {
            if (preview) commit(preview);
            cancel();
          }
        }}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if ((e.target as Element).closest("textarea")) return;
          const item = hit(e);
          if (item && labelNode(item.el)) {
            select(item.target);
            setTyping(true);
          }
        }}
      >
        {panel && hover && (
          <div
            className="pointer-events-none absolute outline-blue-400"
            style={{ ...hover, outlineWidth: 1 / zoom, outlineStyle: "solid" }}
          />
        )}
        {panel && selection && info && (
          <div
            className="pointer-events-none absolute outline-blue-500"
            style={{
              ...info.rect,
              outlineWidth: 2 / zoom,
              outlineStyle: "solid",
            }}
          >
            {!typing && (
              <span
                data-element-drag=""
                className="pointer-events-auto absolute left-0 cursor-move rounded-t bg-blue-500 px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-white select-none"
                style={{
                  transformOrigin: "bottom left",
                  transform: "scale(" + 1 / zoom + ")",
                  bottom: "100%",
                }}
              >
                {info.tag} &middot; {Math.round(info.rect.width)} &times;{" "}
                {Math.round(info.rect.height)}
              </span>
            )}
            {!typing && (
              <div
                data-element-resize=""
                className="pointer-events-auto absolute right-0 bottom-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize border border-blue-500 bg-white"
                style={{ width: 10 / zoom, height: 10 / zoom }}
              />
            )}
            {typing && info.text !== undefined && (
              <TextEdit
                inline
                label="Edit text on canvas"
                value={info.text}
                size={info.values.fontSize}
                onEnd={(text) => {
                  setTyping(false);
                  if (text !== undefined && text !== info.text)
                    commit({ text });
                }}
              />
            )}
          </div>
        )}
      </div>
      {panel &&
        createPortal(
          <div
            className="space-y-3 p-3 text-xs"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <strong>Elements</strong>
              <button
                className="rounded-md bg-foreground px-3 py-1.5 text-background"
                onClick={onDone}
              >
                Done editing
              </button>
            </div>
            {info && selection ? (
              <div key={selection.path} className="space-y-3">
                <div className="flex items-center justify-between">
                  <code>&lt;{info.tag}&gt;</code>
                  {info.parent && (
                    <button onClick={() => select(info.parent)}>
                      Select parent ↑
                    </button>
                  )}
                  <button
                    disabled={!current}
                    className="disabled:opacity-40"
                    onClick={() => commit(null)}
                  >
                    Reset element
                  </button>
                </div>
                {info.children.length > 0 && (
                  <details>
                    <summary className="cursor-pointer text-muted-foreground">
                      Children ({info.children.length})
                    </summary>
                    <div className="mt-1 max-h-32 overflow-y-auto">
                      {info.children.map(({ target, name }) => (
                        <button
                          key={target.path}
                          className="block w-full truncate rounded-md px-2 py-1.5 text-left hover:bg-muted"
                          onClick={() => select(target)}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  </details>
                )}
                {info.text !== undefined && (
                  <TextEdit
                    key={info.text}
                    label="Element text"
                    value={info.text}
                    onEnd={(text) => {
                      if (text !== undefined && text !== info.text)
                        commit({ text });
                    }}
                  />
                )}
                <div className="grid grid-cols-2 gap-2">
                  {fields.map(([key, label]) => (
                    <NumberEdit
                      key={key + String(info.values[key])}
                      name={key}
                      label={label}
                      value={info.values[key] ?? 0}
                      save={(v) => commit({ [key]: v })}
                    />
                  ))}
                  {(["color", "background"] as const).map((key) => (
                    <ColorEdit
                      key={key + info.values[key]}
                      label={key === "color" ? "Text color" : "Fill"}
                      value={info.values[key]!}
                      save={(value) => commit({ [key]: value })}
                    />
                  ))}
                </div>
                <div className="flex gap-2">
                  {(["left", "center", "right"] as const).map((align) => (
                    <button
                      key={align}
                      className="flex-1 rounded-md bg-muted p-1.5 capitalize aria-pressed:text-blue-500"
                      aria-pressed={current?.align === align}
                      onClick={() => commit({ align })}
                    >
                      {align}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="leading-relaxed text-muted-foreground">
                Click an element to select it. Drag to move or use the corner to
                resize. Double-click text to edit.
              </p>
            )}
            {missing > 0 && (
              <p role="status">
                {missing === 1
                  ? "1 edit no longer matches"
                  : missing + " edits no longer match"}{" "}
                this screen.
              </p>
            )}
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Local to this screen</span>
              {elements.length > 0 && (
                <button
                  onClick={() => {
                    onChange([]);
                    select(null);
                  }}
                >
                  Reset all edits
                </button>
              )}
            </div>
          </div>,
          panel,
        )}
    </>
  );
}

const fields = [
  ["x", "Offset X"],
  ["y", "Offset Y"],
  ["width", "Width"],
  ["height", "Height"],
  ["fontSize", "Font size"],
  ["fontWeight", "Weight"],
  ["tracking", "Tracking"],
  ["opacity", "Opacity %"],
  ["padding", "Padding"],
  ["gap", "Gap"],
  ["radius", "Radius"],
] as const;
type Metric = keyof typeof elementLimits;
function bound(key: Metric, n: number) {
  const [min, max] = elementLimits[key];
  return Math.max(min, Math.min(max, n));
}
function NumberEdit({
  name,
  label,
  value,
  save,
}: {
  name: Metric;
  label: string;
  value: number;
  save: (v: number) => void;
}) {
  return (
    <label className="flex min-w-0 items-center justify-between rounded-md bg-muted px-2 py-1.5 text-muted-foreground">
      {label}
      <input
        aria-label={label}
        className="w-14 text-right text-foreground"
        inputMode="decimal"
        defaultValue={Number(value.toFixed(2))}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            e.currentTarget.value = e.currentTarget.defaultValue;
            e.currentTarget.blur();
          }
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const input = e.currentTarget;
          const v = Number(input.value);
          if (
            input.value.trim() &&
            Number.isFinite(v) &&
            input.value !== input.defaultValue &&
            bound(name, v) !== value
          )
            save(bound(name, v));
          else input.value = input.defaultValue;
        }}
      />
    </label>
  );
}
function ColorEdit({
  label,
  value,
  save,
}: {
  label: string;
  value: string;
  save: (v: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  return (
    <div className="col-span-2 flex items-center gap-2 rounded-md bg-muted px-2 py-1 text-muted-foreground">
      <span className="flex-1">{label}</span>
      <input
        aria-label={label + " hex"}
        className="w-16 text-right font-mono text-foreground"
        defaultValue={value}
        maxLength={7}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            e.currentTarget.value = value;
            e.currentTarget.blur();
          }
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const input = e.currentTarget;
          if (!/^#?[a-f0-9]{6}$/i.test(input.value)) {
            input.value = value;
            return;
          }
          const hex = "#" + input.value.replace(/^#/, "").toLowerCase();
          input.value = hex;
          if (hex !== value) save(hex);
        }}
      />
      <input
        aria-label={label}
        type="color"
        className="h-6 w-8"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        ref={(input) => {
          if (!input) return;
          const change = () => {
            if (input.value !== value) save(input.value);
          };
          input.addEventListener("change", change);
          return () => input.removeEventListener("change", change);
        }}
      />
    </div>
  );
}
function TextEdit({
  value,
  label,
  inline,
  size,
  onEnd,
}: {
  value: string;
  label: string;
  inline?: boolean;
  size?: number;
  onEnd: (v?: string) => void;
}) {
  const cancelled = useRef(false);
  return (
    <textarea
      data-inline-editor=""
      aria-label={label}
      autoFocus={inline}
      defaultValue={value}
      maxLength={20000}
      className={
        inline
          ? "pointer-events-auto absolute inset-0 size-full min-h-9 min-w-32 resize-none bg-background text-foreground outline-2 outline-blue-500"
          : "w-full rounded-md bg-muted p-2"
      }
      style={inline ? { fontSize: size, lineHeight: 1.15 } : undefined}
      onFocus={(e) => {
        if (inline) e.currentTarget.select();
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Escape") {
          e.stopPropagation();
          cancelled.current = true;
          e.currentTarget.value = value;
          e.currentTarget.blur();
        }
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      onBlur={(e) => {
        onEnd(cancelled.current ? undefined : e.currentTarget.value);
        cancelled.current = false;
      }}
    />
  );
}
