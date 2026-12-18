"use client";

import { play } from "cuelume";
import { useState } from "react";

import { Check, X } from "@/components/icons";
import { cn } from "@/lib/utils";

import type { ReviewPin } from "./studio-document";

export function ArtboardReviewPins({
  pins,
  zoom,
  activePinId,
  onSelectPin,
  onUpdatePin,
  onRemovePin,
}: {
  pins: readonly ReviewPin[];
  zoom: number;
  activePinId: string | null;
  onSelectPin: (id: string | null) => void;
  onUpdatePin: (
    id: string,
    patch: Partial<Pick<ReviewPin, "note" | "resolved">>,
  ) => void;
  onRemovePin: (id: string) => void;
}) {
  const [draft, setDraft] = useState<{ pinId: string; value: string } | null>(
    null,
  );
  if (pins.length === 0) return null;

  const pinScale = Math.min(2.2, Math.max(0.85, 1 / zoom));

  const commitDraft = (pin: ReviewPin) => {
    if (draft && draft.pinId === pin.id) {
      if (draft.value !== pin.note) {
        onUpdatePin(pin.id, { note: draft.value });
      }
      setDraft(null);
    }
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-30">
      {pins.map((pin, index) => {
        const isOpen = activePinId === pin.id;
        const noteValue =
          draft && draft.pinId === pin.id ? draft.value : pin.note;
        return (
          <div
            key={pin.id}
            data-review-pin={pin.id}
            className="pointer-events-auto absolute"
            style={{
              left: `${pin.rx * 100}%`,
              top: `${pin.ry * 100}%`,
              transform: `translate(-50%, -50%) scale(${pinScale})`,
              transformOrigin: "center",
            }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label={`Review pin ${index + 1}: ${pin.note || "Empty note"}`}
              onClick={(e) => {
                e.stopPropagation();
                play("bloom");
                if (isOpen) {
                  commitDraft(pin);
                  onSelectPin(null);
                } else {
                  setDraft({ pinId: pin.id, value: pin.note });
                  onSelectPin(pin.id);
                }
              }}
              className={cn(
                "pressable flex size-6 cursor-pointer items-center justify-center rounded-full border-2 border-white font-mono text-[10px] font-semibold text-white shadow-md transition-transform",
                pin.resolved
                  ? "bg-emerald-500 opacity-70"
                  : isOpen
                    ? "scale-110 bg-amber-500"
                    : "bg-blue-600 hover:scale-105",
              )}
            >
              {pin.resolved ? <Check className="size-3" /> : index + 1}
            </button>

            {isOpen ? (
              <div
                onClick={(e) => e.stopPropagation()}
                className="surface-popover absolute top-full left-1/2 mt-2 w-60 -translate-x-1/2 space-y-2 p-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-muted-foreground">
                    Pin #{index + 1} · {Math.round(pin.rx * 100)}%,{" "}
                    {Math.round(pin.ry * 100)}%
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={pin.resolved ? "Reopen pin" : "Resolve pin"}
                      onClick={() => {
                        play("bloom");
                        commitDraft(pin);
                        onUpdatePin(pin.id, { resolved: !pin.resolved });
                      }}
                      className={cn(
                        "pressable grid size-5 cursor-pointer place-items-center rounded text-muted-foreground hover:bg-[var(--surface-hover)] hover:text-emerald-600",
                        pin.resolved && "text-emerald-600",
                      )}
                    >
                      <Check className="size-3" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete pin"
                      onClick={() => {
                        play("bloom");
                        setDraft(null);
                        onRemovePin(pin.id);
                        onSelectPin(null);
                      }}
                      className="pressable grid size-5 cursor-pointer place-items-center rounded text-muted-foreground hover:bg-[var(--surface-hover)] hover:text-destructive"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                </div>
                <textarea
                  autoFocus
                  rows={2}
                  value={noteValue}
                  placeholder="Describe the UI change for the agent..."
                  onChange={(e) => {
                    setDraft({ pinId: pin.id, value: e.target.value });
                  }}
                  onBlur={() => commitDraft(pin)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                      e.preventDefault();
                      commitDraft(pin);
                      onSelectPin(null);
                    }
                  }}
                  className="w-full resize-none rounded-control bg-muted/60 p-2 text-[12px] leading-snug text-foreground outline-none focus:bg-muted/80"
                />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
