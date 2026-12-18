"use client";

import { RenderDemo } from "@/canvas-screens/devl";
import { useRef } from "react";
import { ElementEditor } from "./element-editor";
import type { ElementEdit } from "./studio-document";
import { play } from "cuelume";

import {
  ArtboardEffectWrapper,
  getWrapEffectMeta,
} from "@/canvas-screens/effect-bridge";
import type { CanvasArtboardDefinition } from "@/canvas-screens/types";
import { Play, Sparkles } from "@/components/icons";
import { cn } from "@/lib/utils";

import { ArtboardSurface } from "./artboard-portal";
import { ArtboardQaOverlay } from "./qa-overlays";
import { ArtboardReviewPins } from "./review-pins";
import { SelectionFrame } from "./selection-frame";
import type {
  ResizeHandle,
  ResolvedArtboardNode,
  ReviewPin,
  Tool,
} from "./studio-document";

export function ArtboardFrame({
  node,
  pins,
  activePinId,
  isSelected,
  renderDemo = false,
  onFocusDemo,
  isInteracting,
  panel,
  panning,
  onToggleEdit,
  onElements,
  showGrid,
  showXray,
  zoom,
  tool,
  onToggleInteract,
  onPlacePin,
  onSelectPin,
  onUpdatePin,
  onRemovePin,
  onResizeStart,
}: {
  node: ResolvedArtboardNode<CanvasArtboardDefinition>;
  pins: readonly ReviewPin[];
  activePinId: string | null;
  isSelected: boolean;
  renderDemo?: boolean;
  onFocusDemo?: () => void;
  isInteracting: boolean;
  panel: HTMLElement | null;
  panning: boolean;
  onToggleEdit: () => void;
  onElements: (elements: ElementEdit[]) => void;
  showGrid: boolean;
  showXray: boolean;
  zoom: number;
  tool: Tool;
  onToggleInteract: (id: string) => void;
  onPlacePin: (artboardId: string, rx: number, ry: number) => void;
  onSelectPin: (id: string | null) => void;
  onUpdatePin: (
    id: string,
    patch: Partial<Pick<ReviewPin, "note" | "resolved">>,
  ) => void;
  onRemovePin: (id: string) => void;
  onResizeStart: (handle: ResizeHandle, e: React.MouseEvent) => void;
}) {
  const screen = useRef<HTMLDivElement>(null);
  const Screen = node.definition.Component;
  const effectMeta = getWrapEffectMeta(node.effectSlug);
  const labelScale = Math.min(1.6, Math.max(0.85, 1 / zoom));
  const cursor =
    tool === "comment"
      ? "cursor-crosshair"
      : isInteracting
        ? "cursor-default"
        : node.locked || tool !== "move"
          ? "cursor-default"
          : "cursor-move";

  const themeClass =
    node.themeOverride === "dark"
      ? "canvas-theme-dark dark"
      : node.themeOverride === "light"
        ? "canvas-theme-light"
        : "";

  const handleSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (tool !== "comment") return;
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const ry = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    play("bloom");
    onPlacePin(node.id, rx, ry);
  };

  return (
    <div
      data-node-id={node.id}
      data-node-kind="artboard"
      className={cn("absolute", cursor)}
      style={{
        left: node.x,
        top: node.y,
        width: node.width,
        height: node.height,
        opacity: node.opacity / 100,
      }}
    >
      {/* Keep all 42 titles readable at overview zoom. */}
      {node.definition.devlSlug && zoom < 0.32 && onFocusDemo ? (
        <button
          type="button"
          title={node.name}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={onFocusDemo}
          className="absolute bottom-full left-0 mb-2 truncate rounded bg-background/90 px-1 text-left text-[11px] font-medium leading-tight hover:text-blue-500"
          style={{
            transformOrigin: "bottom left",
            transform: "scale(" + 1 / zoom + ")",
            maxWidth: node.width * zoom,
          }}
        >
          {node.name}
        </button>
      ) : (
        <div
          data-artboard-header={node.id}
          className="absolute bottom-full left-0 mb-2 flex items-center gap-2 whitespace-nowrap"
          style={{
            transform: `scale(${labelScale})`,
            transformOrigin: "bottom left",
          }}
        >
          <span
            className={cn(
              "text-[13px] font-medium tracking-tight transition-colors duration-150 ease-out",
              isInteracting
                ? "text-emerald-600 dark:text-emerald-400"
                : isSelected
                  ? "text-blue-600 dark:text-blue-400"
                  : "text-foreground/80",
            )}
          >
            {node.name}
          </span>
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {Math.round(node.width)} × {Math.round(node.height)}
          </span>
          {node.themeOverride !== "inherit" ? (
            <span className="chip h-5 px-2 font-mono text-[10px] uppercase">
              {node.themeOverride}
            </span>
          ) : null}
          {effectMeta ? (
            <span className="chip h-5 gap-1 px-2 font-mono text-[10px]">
              <Sparkles className="size-2.5" />
              {effectMeta.label}
            </span>
          ) : null}
          {!node.locked && (
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={onToggleEdit}
              className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium hover:text-blue-500"
            >
              {panel ? "Exit edit" : "Edit elements"}
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              play("bloom");
              onToggleInteract(node.id);
            }}
            className={cn(
              "pressable inline-flex h-5 cursor-pointer items-center gap-1 rounded-[calc(var(--radius)*0.8)] px-2 font-mono text-[10px] font-medium transition-colors duration-150 ease-out",
              isInteracting
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "bg-muted/75 text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Play className="size-2.5" />
            {isInteracting ? "Live · Esc" : "Interact"}
          </button>
        </div>
      )}
      {/* Artboard Surface (@container + optional Theme Override + QA Overlays) */}
      <div
        data-canvas-interact={isInteracting ? "true" : undefined}
        onClick={handleSurfaceClick}
        className={cn(
          "@container relative size-full overflow-hidden rounded-frame bg-background text-foreground ring-1 shadow-[var(--shadow-panel)] transition-colors duration-150 ease-out",
          isInteracting ? "ring-emerald-500/60" : "ring-border",
          themeClass,
          showXray && "canvas-xray",
        )}
      >
        <ArtboardSurface active={isInteracting && tool !== "comment"}>
          <ArtboardEffectWrapper
            effectSlug={node.effectSlug}
            effectProps={node.effectProps}
          >
            <div ref={screen} style={{ display: "contents" }}>
              <RenderDemo.Provider value={renderDemo}>
                <Screen />
              </RenderDemo.Provider>
            </div>
          </ArtboardEffectWrapper>
        </ArtboardSurface>

        <ArtboardQaOverlay
          device={node.device}
          showGrid={showGrid}
          showXray={showXray}
        />

        <ElementEditor
          key={panel ? "editing" : "render"}
          screen={screen}
          panel={panel}
          panning={panning}
          elements={node.elements}
          zoom={zoom}
          onChange={onElements}
          onDone={onToggleEdit}
        />
        {!isInteracting && !panel && tool !== "comment" ? (
          <div
            onDoubleClick={(e) => {
              e.stopPropagation();
              play("bloom");
              onToggleInteract(node.id);
            }}
            title="Double-click to interact inside screen"
            className="absolute inset-0 z-10"
          />
        ) : null}

        <ArtboardReviewPins
          pins={pins}
          zoom={zoom}
          activePinId={activePinId}
          onSelectPin={onSelectPin}
          onUpdatePin={onUpdatePin}
          onRemovePin={onRemovePin}
        />
      </div>

      {isSelected && !panel ? (
        <SelectionFrame
          width={node.width}
          height={node.height}
          zoom={zoom}
          locked={node.locked || isInteracting}
          accent={isInteracting ? "emerald" : "blue"}
          onResizeStart={onResizeStart}
        />
      ) : null}
    </div>
  );
}
