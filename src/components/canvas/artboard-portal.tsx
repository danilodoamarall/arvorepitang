"use client";

import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type KeyboardEvent,
  type ReactNode,
  type SetStateAction,
} from "react";
import { createPortal } from "react-dom";

interface OverlayScope {
  host: HTMLDivElement | null;
  dialogs: string[];
  setDialogs: Dispatch<SetStateAction<string[]>>;
}

const Scope = createContext<OverlayScope | null>(null);

/** Keep editor controls, QA overlays and Review Pins outside this boundary. */
export function ArtboardSurface({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [dialogs, setDialogs] = useState<string[]>([]);
  const inert = !active || dialogs.length > 0;
  return (
    <Scope.Provider value={{ host: active ? host : null, dialogs, setDialogs }}>
      <div
        data-artboard-content=""
        inert={inert}
        className={
          inert
            ? "size-full pointer-events-none isolate"
            : "size-full pointer-events-auto"
        }
      >
        {children}
      </div>
      {active && (
        <div
          data-artboard-overlays=""
          ref={setHost}
          className="pointer-events-none absolute inset-0 z-10"
          style={{ contain: "layout paint" }}
        />
      )}
    </Scope.Provider>
  );
}

const subscribe = () => () => {};
const pageHost = () => document.body;
const serverHost = () => null;

/** A missing provider means a standalone exported Screen. A null host inside
 * Studio means an inactive Artboard and must never fall back to the page. */
export function ArtboardPortal({ children }: { children: ReactNode }) {
  const scope = useContext(Scope);
  const body = useSyncExternalStore(subscribe, pageHost, serverHost);
  const host = scope ? scope.host : body;
  if (!host) return null;
  return createPortal(
    <div style={{ display: "contents", pointerEvents: "auto" }}>
      {children}
    </div>,
    host,
  );
}

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function ArtboardDialog({
  open,
  ...props
}: DialogProps & { open: boolean }) {
  if (!open) return null;
  return (
    <ArtboardPortal>
      <DialogPanel {...props} />
    </ArtboardPortal>
  );
}

function DialogPanel({ title, onClose, children }: DialogProps) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const scope = useContext(Scope);
  const setDialogs = scope?.setDialogs;
  const covered = scope?.dialogs.includes(id) && scope.dialogs.at(-1) !== id;

  useLayoutEffect(() => {
    const element = panel.current!;
    const active = document.activeElement;
    // Strict Mode may replay this setup with the close button already focused.
    if (active instanceof HTMLElement && !element.contains(active))
      previousFocus.current = active;
    const opener = previousFocus.current;
    setDialogs?.((ids) => [...ids, id]);
    element.querySelector("button")?.focus({ preventScroll: true });
    return () => {
      setDialogs?.((ids) => ids.filter((entry) => entry !== id));
      if (
        opener &&
        (element.contains(document.activeElement) ||
          document.activeElement === document.body)
      ) {
        // Wait for React to release inert. Never steal focus back from Studio.
        queueMicrotask(() => {
          if (opener.isConnected && document.activeElement === document.body) {
            opener.focus({ preventScroll: true });
          }
        });
      }
    };
  }, [id, setDialogs]);

  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      event.preventDefault();
      onClose();
    } else if (event.key === "Tab") {
      const controls = Array.from(
        event.currentTarget.querySelectorAll<HTMLElement>(
          "button, a[href], input, select, textarea, [tabindex], [contenteditable=true]",
        ),
      ).filter(
        (el) =>
          el.tabIndex >= 0 &&
          !el.matches(":disabled") &&
          !el.closest("[inert]") &&
          el.getClientRects().length &&
          getComputedStyle(el).visibility === "visible",
      );
      const first = controls[0];
      const last = controls.at(-1);
      if (document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    }
  }

  // This dialog is modal only within its Artboard. A document-wide aria-modal
  // or showModal() would also remove the Studio from keyboard navigation.
  return (
    <div
      data-artboard-backdrop=""
      inert={covered}
      className="fixed inset-0 grid grid-rows-[minmax(0,1fr)] place-items-center bg-black/45 p-4"
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-labelledby={id}
        ref={panel}
        onKeyDown={handleKeys}
        className="max-h-full w-full max-w-sm overflow-auto rounded-xl bg-background p-4 text-foreground shadow-lg"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id={id} className="font-medium">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close dialog">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
