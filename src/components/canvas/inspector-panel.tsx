"use client";

import { DevlSource } from "@/canvas-screens/devl";
import { play } from "cuelume";
import { useState } from "react";

import {
  buildArtboardInstallCommands,
  buildArtboardPrompt,
  buildArtboardSnippet,
} from "@/canvas-screens/codegen";
import { CANVAS_WRAP_EFFECTS } from "@/canvas-screens/effect-bridge";
import { getEffectTuningSchema } from "@/canvas-screens/effect-schemas";
import type { ScreenSourceEntry } from "@/canvas-screens/server-sources";
import type {
  CanvasArtboardDefinition,
  CanvasFrameworkId,
} from "@/canvas-screens/types";
import { SegmentedRow } from "@/components/demos/segmented-row";
import {
  ChoiceSelect,
  type ChoiceOption,
} from "@/components/docs/choice-select";
import { FRAMEWORK_IDS, MANAGER_IDS } from "@/components/docs/install-tabs";
import { useLiveRendererStatus } from "@/components/docs/live-renderer";
import { RENDERERS, useRenderer } from "@/components/docs/renderer";
import { Scrubber } from "@/components/docs/scrubber";
import {
  ArrowRight,
  Check,
  Circle as CircleIcon,
  Copy,
  Eye as EyeIcon,
  EyeOff as EyeOffIcon,
  ImageIcon,
  Layers,
  Lock as LockIcon,
  Pen,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Type,
  Unlock as UnlockIcon,
  X,
} from "@/components/icons";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Separator } from "@/components/ui/separator";
import { usePreference } from "@/hooks/use-preference";
import { cn } from "@/lib/utils";

import {
  DEVICE_DIMENSIONS,
  MIN_ARTBOARD_SIZE,
  MIN_SHAPE_SIZE,
  SWATCHES,
  projectArtboardForExport,
  type ArtboardOverride,
  type DevicePreset,
  type InspectorTab,
  type ResolvedArtboardNode,
  type ResolvedCanvasNode,
  type ShapeNode,
  type StudioFlow,
  type ThemeOverride,
} from "./studio-document";

const FRAMEWORK_OPTIONS: readonly { id: CanvasFrameworkId; label: string }[] = [
  { id: "react", label: "React" },
  { id: "vue", label: "Vue" },
  { id: "svelte", label: "Svelte" },
  { id: "solid", label: "Solid" },
  { id: "preact", label: "Preact" },
  { id: "vanilla", label: "Vanilla" },
];

const FRAMEWORK_LABELS: Record<CanvasFrameworkId, string> = {
  react: "React",
  vue: "Vue",
  svelte: "Svelte",
  solid: "Solid",
  preact: "Preact",
  vanilla: "Vanilla",
};

const INSPECTOR_TABS: readonly { id: InspectorTab; label: string }[] = [
  { id: "design", label: "Design" },
  { id: "prototype", label: "Prototype" },
  { id: "inspect", label: "Inspect" },
];

const PRESET_OPTIONS: readonly { id: DevicePreset; label: string }[] = (
  Object.keys(DEVICE_DIMENSIONS) as DevicePreset[]
).map((id) => ({ id, label: DEVICE_DIMENSIONS[id].label }));

const THEME_OPTIONS: readonly { id: ThemeOverride; label: string }[] = [
  { id: "inherit", label: "Auto" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

const EFFECT_CHOICES: readonly ChoiceOption<string>[] = [
  { id: "none", label: "None (plain live HTML)" },
  ...CANVAS_WRAP_EFFECTS.map((effect) => ({
    id: effect.slug,
    label: effect.label,
  })),
];

const PM_CHOICES: readonly ChoiceOption<(typeof MANAGER_IDS)[number]>[] =
  MANAGER_IDS.map((id) => ({ id, label: id }));

const INSPECT_VIEW_OPTIONS = [
  { id: "wrapper", label: "Usage" },
  { id: "source", label: "Full Source" },
] as const;

type InspectView = (typeof INSPECT_VIEW_OPTIONS)[number]["id"];

export function InspectorPanel({
  editingElements,
  onEditElements,
  setElementPanel,
  onBeginScrub,
  onEndScrub,
  onCancelScrub,
  tab,
  onTabChange,
  node,
  nodes,
  flows,
  screenSources,
  selectedId,
  interactingId,
  onSelect,
  onFocusNode,
  onToggleInteract,
  onUpdateArtboard,
  onUpdateShape,
  onCreateMirror,
  onToggleVisible,
  onToggleLocked,
  onDeleteNode,
  onAddFlow,
  onRemoveFlow,
  onResetLayout,
}: {
  editingElements: boolean;
  onEditElements: () => void;
  setElementPanel: (element: HTMLDivElement | null) => void;
  onBeginScrub: () => void;
  onEndScrub: () => void;
  onCancelScrub: () => void;
  tab: InspectorTab;
  onTabChange: (next: InspectorTab) => void;
  node: ResolvedCanvasNode<CanvasArtboardDefinition> | null;
  nodes: readonly ResolvedCanvasNode<CanvasArtboardDefinition>[];
  flows: readonly StudioFlow[];
  screenSources: Record<string, ScreenSourceEntry>;
  selectedId: string | null;
  interactingId: string | null;
  onSelect: (id: string) => void;
  onFocusNode: (id: string) => void;
  onToggleInteract: (id: string) => void;
  onUpdateArtboard: (id: string, patch: ArtboardOverride) => void;
  onUpdateShape: (id: string, patch: Partial<ShapeNode>) => void;
  onCreateMirror: (
    source: ResolvedArtboardNode<CanvasArtboardDefinition>,
    variant: "mobile" | "dark" | "light",
  ) => void;
  onToggleVisible: (id: string) => void;
  onToggleLocked: (id: string) => void;
  onDeleteNode: (id: string) => void;
  onAddFlow: (fromId: string, toId: string, label: string) => void;
  onRemoveFlow: (flowId: string) => void;
  onResetLayout: () => void;
}) {
  const artboards = nodes.filter(
    (entry): entry is ResolvedArtboardNode<CanvasArtboardDefinition> =>
      entry.kind === "artboard",
  );
  const canDeleteSelected =
    node && !node.locked && (node.kind === "shape" || node.isMirror);

  return (
    <aside
      onPointerDownCapture={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('[role="slider"]')
        )
          onBeginScrub();
      }}
      onPointerUpCapture={onEndScrub}
      onPointerCancelCapture={onCancelScrub}
      onLostPointerCapture={onEndScrub}
      className="surface-panel absolute right-4 bottom-4 z-20 flex max-h-[calc(100svh-5.25rem)] w-[316px] flex-col overflow-hidden rounded-panel"
    >
      <div className="shrink-0 p-2 pb-1.5">
        <div className="rounded-control bg-muted/60 p-[3px]">
          <SegmentedControl
            variant="track"
            label="Inspector mode"
            options={INSPECTOR_TABS}
            value={tab}
            onValueChange={(next) => {
              play("bloom");
              onTabChange(next);
            }}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === "design" && editingElements && <div ref={setElementPanel} />}
        {tab === "design" &&
          !editingElements &&
          node?.kind === "artboard" &&
          node.visible &&
          !node.locked && (
            <button
              className="mx-3 mt-2 flex w-[calc(100%-1.5rem)] items-center justify-center rounded-control bg-muted px-3 py-2 text-xs font-medium hover:bg-accent"
              onClick={onEditElements}
            >
              Edit elements
            </button>
          )}
        {tab === "design" && !editingElements ? (
          <DesignTab
            key={node?.id}
            node={node}
            interactingId={interactingId}
            onToggleInteract={onToggleInteract}
            onUpdateArtboard={onUpdateArtboard}
            onUpdateShape={onUpdateShape}
            onCreateMirror={onCreateMirror}
          />
        ) : null}

        {tab === "prototype" ? (
          <PrototypeTab
            node={node}
            artboards={artboards}
            flows={flows}
            onFocusNode={onFocusNode}
            onAddFlow={onAddFlow}
            onRemoveFlow={onRemoveFlow}
          />
        ) : null}

        {tab === "inspect" ? (
          node?.kind === "artboard" && node.definition.devlSlug ? (
            <DevlSource key={node.sourceId} slug={node.definition.devlSlug} />
          ) : (
            <InspectTab node={node} screenSources={screenSources} />
          )
        ) : null}
      </div>

      <Separator className="bg-border-subtle" />

      <div className="max-h-48 shrink-0 overflow-y-auto px-3 py-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-medium tracking-tight text-muted-foreground">
            Layers{" "}
            <span className="font-mono text-[10px] text-muted-foreground/70 tabular-nums">
              {nodes.length}
            </span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                play("bloom");
                onResetLayout();
              }}
              title="Reset canvas layout"
              className="pressable inline-flex cursor-pointer items-center gap-1 rounded-[7px] px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors duration-150 hover:bg-[var(--surface-hover)] hover:text-foreground"
            >
              <RotateCcw className="size-3" />
              Reset
            </button>
            {canDeleteSelected && node ? (
              <button
                type="button"
                onClick={() => {
                  play("bloom");
                  onDeleteNode(node.id);
                }}
                className="pressable cursor-pointer rounded-[7px] px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors duration-150 hover:bg-destructive/10 hover:text-destructive"
              >
                Delete
              </button>
            ) : null}
          </div>
        </div>
        <div className="space-y-0.5">
          {nodes.length === 0 ? (
            <p className="px-2 py-2 text-[12px] text-muted-foreground">
              No layers yet.
            </p>
          ) : (
            [...nodes].reverse().map((layer) => {
              const isActive = selectedId === layer.id;
              return (
                <div
                  key={layer.id}
                  data-layer-id={layer.id}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-2 rounded-control px-2 py-1.5 text-left text-[12.5px] transition-colors duration-150 ease-out",
                    isActive
                      ? "bg-blue-500/10 font-medium text-blue-600 dark:text-blue-400"
                      : "text-foreground/85 hover:bg-[var(--surface-hover)]",
                  )}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleVisible(layer.id);
                    }}
                    aria-label={layer.visible ? "Hide" : "Show"}
                    className="grid size-4 cursor-pointer place-items-center text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {layer.visible ? (
                      <EyeIcon className="size-3.5" />
                    ) : (
                      <EyeOffIcon className="size-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={`Select ${layer.name}`}
                    aria-pressed={isActive}
                    onClick={() => onSelect(layer.id)}
                    onDoubleClick={() => onFocusNode(layer.id)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                  >
                    <LayerIcon node={layer} />
                    <span className="flex-1 truncate">{layer.name}</span>
                    {layer.kind === "artboard" && layer.effectSlug ? (
                      <span className="chip h-5 px-1.5 font-mono text-[10px]">
                        {layer.effectSlug}
                      </span>
                    ) : null}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleLocked(layer.id);
                    }}
                    title={
                      layer.locked
                        ? "Unlock geometry and deletion"
                        : "Lock geometry and deletion"
                    }
                    aria-label={layer.locked ? "Unlock" : "Lock"}
                    className="grid size-4 cursor-pointer place-items-center text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {layer.locked ? (
                      <LockIcon className="size-3.5" />
                    ) : (
                      <UnlockIcon className="size-3.5" />
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}

function DesignTab({
  node,
  interactingId,
  onToggleInteract,
  onUpdateArtboard,
  onUpdateShape,
  onCreateMirror,
}: {
  node: ResolvedCanvasNode<CanvasArtboardDefinition> | null;
  interactingId: string | null;
  onToggleInteract: (id: string) => void;
  onUpdateArtboard: (id: string, patch: ArtboardOverride) => void;
  onUpdateShape: (id: string, patch: Partial<ShapeNode>) => void;
  onCreateMirror: (
    source: ResolvedArtboardNode<CanvasArtboardDefinition>,
    variant: "mobile" | "dark" | "light",
  ) => void;
}) {
  const [textDraft, setTextDraft] = useState<string | null>(null);
  const [renderer, setRenderer] = useRenderer(true);
  const preview = useLiveRendererStatus();

  if (!node) {
    return (
      <div className="px-4 py-7 text-center">
        <div className="text-[12px] font-medium text-foreground">
          No selection
        </div>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
          Pick an artboard or shape, or press <span className="kbd">F</span>{" "}
          <span className="kbd">O</span> <span className="kbd">T</span>{" "}
          <span className="kbd">P</span> <span className="kbd">C</span>.
        </p>
      </div>
    );
  }

  const schema =
    node.kind === "artboard" ? getEffectTuningSchema(node.effectSlug) : null;

  const props = node.kind === "artboard" ? (node.effectProps ?? {}) : {};
  const selectedPreset = schema?.presets?.find(
    ({ values }) =>
      Object.keys(values).length === Object.keys(props).length &&
      Object.entries(values).every(([key, value]) =>
        Object.is(value, props[key]),
      ),
  );

  const updateEffectProp = (key: string, value: unknown) => {
    if (node.kind !== "artboard") return;
    onUpdateArtboard(node.id, {
      effectProps: { ...(node.effectProps ?? {}), [key]: value },
    });
  };

  return (
    <div className="space-y-3 px-3 py-2">
      {node.kind === "artboard" ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-[13px] font-medium tracking-tight text-foreground">
                {node.name}
              </div>
              <div className="text-[11.5px] text-muted-foreground">
                {node.isMirror ? "Linked Mirror" : "Artboard"} ·{" "}
                {DEVICE_DIMENSIONS[node.device].label}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                play("bloom");
                onToggleInteract(node.id);
              }}
              disabled={!node.visible}
              className={cn(
                "pressable inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-control px-3 text-[12.5px] font-medium transition-colors duration-150 ease-out",
                interactingId === node.id
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-muted/60 text-foreground hover:bg-muted",
              )}
            >
              <Play className="size-3" />
              {interactingId === node.id ? "Live" : "Interact"}
            </button>
          </div>

          <InspectorSection
            title={node.locked ? "Viewport · Locked" : "Viewport"}
          >
            <fieldset
              disabled={node.locked}
              className="min-w-0 rounded-control bg-muted/60 p-[3px] disabled:opacity-60"
            >
              <SegmentedControl
                variant="track"
                label="Viewport preset"
                options={PRESET_OPTIONS}
                value={node.device}
                onValueChange={(preset) => {
                  const meta = DEVICE_DIMENSIONS[preset];
                  play("bloom");
                  onUpdateArtboard(node.id, {
                    device: preset,
                    width: meta.width,
                    height: meta.height,
                  });
                }}
              />
            </fieldset>
          </InspectorSection>

          <SegmentedRow
            label="Theme"
            options={THEME_OPTIONS}
            value={node.themeOverride}
            onValueChange={(next) => {
              play("bloom");
              onUpdateArtboard(node.id, { themeOverride: next });
            }}
          />

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                play("bloom");
                onCreateMirror(node, "mobile");
              }}
              className="pressable inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-control bg-muted/60 px-2 text-[12px] font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Layers className="size-3.5 text-muted-foreground" />+ Mobile
              Mirror
            </button>
            <button
              type="button"
              onClick={() => {
                play("bloom");
                onCreateMirror(
                  node,
                  node.themeOverride === "dark" ? "light" : "dark",
                );
              }}
              className="pressable inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-control bg-muted/60 px-2 text-[12px] font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Layers className="size-3.5 text-muted-foreground" />
              {node.themeOverride === "dark"
                ? "+ Light Mirror"
                : "+ Dark Mirror"}
            </button>
          </div>

          <InspectorSection title="Canvas UI Effect">
            <ChoiceSelect
              label="Canvas UI Effect"
              options={EFFECT_CHOICES}
              value={node.effectSlug ?? "none"}
              onValueChange={(value) =>
                onUpdateArtboard(node.id, {
                  effectSlug: value === "none" ? null : value,
                  effectProps: {},
                })
              }
              className="w-full bg-muted/60 text-foreground hover:bg-muted/80"
            />
          </InspectorSection>

          <SegmentedRow
            label="Renderer"
            options={RENDERERS}
            value={renderer}
            onValueChange={(next) => {
              play("bloom");
              setRenderer(next);
            }}
          />

          {preview.fallback && (
            <p className="text-xs text-muted-foreground">
              Preview uses WebGL because WebGPU is unavailable. Export keeps
              your preference.
            </p>
          )}
          {node.effectSlug === "glass" && (
            <p className="text-xs text-muted-foreground">
              {preview.captureSupported
                ? "Lens zoom needs a data-glass-target element."
                : "Refraction and zoom need HTML-in-Canvas. This preview shows the fallback."}
            </p>
          )}

          {schema ? (
            <InspectorSection title="Effect Tuning">
              <div className="space-y-1.5">
                {schema.presets ? (
                  <ChoiceSelect
                    label="Effect preset"
                    options={[
                      ...(selectedPreset
                        ? []
                        : [{ id: "custom", label: "Preset · Custom" }]),
                      ...schema.presets.map((p) => ({
                        id: p.id,
                        label: `Preset · ${p.label}`,
                      })),
                    ]}
                    value={selectedPreset?.id ?? "custom"}
                    onValueChange={(presetId) => {
                      const preset = schema.presets?.find(
                        (p) => p.id === presetId,
                      );
                      if (!preset) return;
                      onUpdateArtboard(node.id, {
                        effectProps: { ...preset.values },
                      });
                    }}
                    className="w-full bg-muted/60 text-foreground hover:bg-muted/80"
                  />
                ) : null}

                {schema.params.map((param) => {
                  const currentVal = node.effectProps?.[param.key];
                  if (param.kind === "scrub") {
                    const num =
                      typeof currentVal === "number"
                        ? currentVal
                        : param.defaultValue;
                    return (
                      <Scrubber
                        key={param.key}
                        label={param.label}
                        value={num}
                        min={param.min}
                        max={param.max}
                        step={param.step}
                        decimals={param.decimals}
                        onValueChange={(v) => updateEffectProp(param.key, v)}
                      />
                    );
                  }
                  if (param.kind === "choice") {
                    const str =
                      typeof currentVal === "string"
                        ? currentVal
                        : param.defaultValue;
                    return (
                      <SegmentedRow
                        key={param.key}
                        label={param.label}
                        options={param.options}
                        value={str}
                        onValueChange={(v) => {
                          play("bloom");
                          updateEffectProp(param.key, v);
                        }}
                      />
                    );
                  }
                  const bool =
                    typeof currentVal === "boolean"
                      ? currentVal
                      : param.defaultValue;
                  return (
                    <button
                      key={param.key}
                      type="button"
                      onClick={() => {
                        play("bloom");
                        updateEffectProp(param.key, !bool);
                      }}
                      className="pressable flex h-8 w-full cursor-pointer items-center justify-between rounded-control bg-muted/60 px-3 text-[12.5px] font-medium text-foreground/90 transition-colors hover:bg-muted/80"
                    >
                      <span>{param.label}</span>
                      <span
                        className={cn(
                          "font-mono text-[11px]",
                          bool ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {bool ? "On" : "Off"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </InspectorSection>
          ) : null}
        </>
      ) : null}

      <InspectorSection title="Position">
        <div className="grid grid-cols-2 gap-1.5">
          <NumberField
            disabled={node.locked}
            label="X"
            value={Math.round(node.x)}
            onChange={(v) =>
              node.kind === "artboard"
                ? onUpdateArtboard(node.id, { x: v })
                : onUpdateShape(node.id, { x: v })
            }
          />
          <NumberField
            disabled={node.locked}
            label="Y"
            value={Math.round(node.y)}
            onChange={(v) =>
              node.kind === "artboard"
                ? onUpdateArtboard(node.id, { y: v })
                : onUpdateShape(node.id, { y: v })
            }
          />
        </div>
      </InspectorSection>

      <InspectorSection title="Size">
        <div className="grid grid-cols-2 gap-1.5">
          <NumberField
            disabled={node.locked}
            label="W"
            value={Math.round(node.width)}
            onChange={(v) =>
              node.kind === "artboard"
                ? onUpdateArtboard(node.id, {
                    width: Math.max(MIN_ARTBOARD_SIZE.width, v),
                  })
                : onUpdateShape(node.id, {
                    width: Math.max(MIN_SHAPE_SIZE.width, v),
                  })
            }
          />
          <NumberField
            disabled={node.locked}
            label="H"
            value={Math.round(node.height)}
            onChange={(v) =>
              node.kind === "artboard"
                ? onUpdateArtboard(node.id, {
                    height: Math.max(MIN_ARTBOARD_SIZE.height, v),
                  })
                : onUpdateShape(node.id, {
                    height: Math.max(MIN_SHAPE_SIZE.height, v),
                  })
            }
          />
        </div>
      </InspectorSection>

      {node.kind === "shape" && node.type === "text" ? (
        <InspectorSection title="Text">
          <textarea
            rows={2}
            aria-label="Text content"
            value={textDraft ?? node.text ?? ""}
            onChange={(e) => setTextDraft(e.target.value)}
            onBlur={() => {
              if (textDraft !== null && textDraft !== node.text)
                onUpdateShape(node.id, { text: textDraft });
              setTextDraft(null);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.blur();
              }
              if (event.key === "Escape") {
                event.stopPropagation();
                setTextDraft(null);
              }
            }}
            className="min-h-12 w-full rounded-control bg-muted/60 px-2.5 py-2 text-[12.5px] text-foreground outline-none transition-colors hover:bg-muted/80 focus:bg-muted/80"
          />
        </InspectorSection>
      ) : null}

      {node.kind === "shape" ? (
        <InspectorSection
          title={node.type === "path" ? "Stroke & Opacity" : "Appearance"}
        >
          <div className="space-y-2">
            {node.type !== "image" ? (
              <div className="flex items-center gap-2 rounded-control bg-muted/60 px-2.5 py-2">
                {SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Fill ${c}`}
                    onClick={() => {
                      play("bloom");
                      onUpdateShape(node.id, { fill: c });
                    }}
                    className={cn(
                      "pressable size-5 cursor-pointer rounded-md border transition-shadow",
                      node.fill === c
                        ? "border-foreground/60 ring-2 ring-foreground/20 ring-offset-2 ring-offset-popover"
                        : "border-border hover:border-foreground/40",
                    )}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            ) : null}

            {node.type === "path" ? (
              <Scrubber
                label="Stroke"
                value={node.strokeWidth ?? 4}
                min={1}
                max={16}
                step={1}
                decimals={0}
                onValueChange={(v) =>
                  onUpdateShape(node.id, { strokeWidth: v })
                }
              />
            ) : null}

            <Scrubber
              label="Opacity"
              value={node.opacity}
              min={0}
              max={100}
              step={1}
              decimals={0}
              onValueChange={(v) => onUpdateShape(node.id, { opacity: v })}
            />
          </div>
        </InspectorSection>
      ) : null}
    </div>
  );
}

function PrototypeTab({
  node,
  artboards,
  flows,
  onFocusNode,
  onAddFlow,
  onRemoveFlow,
}: {
  node: ResolvedCanvasNode<CanvasArtboardDefinition> | null;
  artboards: readonly ResolvedArtboardNode<CanvasArtboardDefinition>[];
  flows: readonly StudioFlow[];
  onFocusNode: (id: string) => void;
  onAddFlow: (fromId: string, toId: string, label: string) => void;
  onRemoveFlow: (flowId: string) => void;
}) {
  const [targetId, setTargetId] = useState("");
  const [label, setLabel] = useState("Navigate");

  if (!node || node.kind !== "artboard") {
    return (
      <div className="px-4 py-7 text-center">
        <div className="text-[12px] font-medium text-foreground">
          Prototype Flows
        </div>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
          Select an artboard to inspect or connect screen transitions.
        </p>
      </div>
    );
  }

  const others = artboards.filter((a) => a.id !== node.id);
  const resolvedTarget = others.some((a) => a.id === targetId)
    ? targetId
    : (others[0]?.id ?? "");
  const outgoing = flows.filter((f) => f.fromId === node.id);
  const nameById = new Map(artboards.map((a) => [a.id, a.name]));
  const targetOptions: ChoiceOption<string>[] = others.map((other) => ({
    id: other.id,
    label: `→ ${other.name}`,
  }));

  return (
    <div className="space-y-3 px-3 py-2">
      <InspectorSection title={`From ${node.name}`}>
        {outgoing.length === 0 ? (
          <p className="rounded-control bg-muted/40 px-3 py-2.5 text-[12px] text-muted-foreground">
            No outgoing links yet.
          </p>
        ) : (
          <div className="space-y-1">
            {outgoing.map((flow) => (
              <div
                key={flow.id}
                className="flex items-center gap-2 rounded-control bg-muted/60 px-2.5 py-1.5 text-[12.5px]"
              >
                <ArrowRight className="size-3.5 shrink-0 text-blue-500" />
                <button
                  type="button"
                  onClick={() => {
                    play("bloom");
                    onFocusNode(flow.toId);
                  }}
                  className="min-w-0 flex-1 cursor-pointer truncate text-left font-medium text-foreground hover:text-blue-600 dark:hover:text-blue-400"
                >
                  {nameById.get(flow.toId) ?? flow.toId}
                  {flow.label ? (
                    <span className="ml-1.5 font-normal text-muted-foreground">
                      · {flow.label}
                    </span>
                  ) : null}
                </button>
                <button
                  type="button"
                  aria-label="Remove flow"
                  onClick={() => {
                    play("bloom");
                    onRemoveFlow(flow.id);
                  }}
                  className="pressable grid size-6 cursor-pointer place-items-center rounded-[7px] text-muted-foreground transition-colors hover:bg-[var(--surface-hover)] hover:text-destructive"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </InspectorSection>

      {others.length > 0 ? (
        <InspectorSection title="Add Connection">
          <div className="space-y-1.5">
            <ChoiceSelect
              label="Target artboard"
              options={targetOptions}
              value={resolvedTarget}
              onValueChange={setTargetId}
              className="w-full bg-muted/60 text-foreground hover:bg-muted/80"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Trigger label"
                className="h-8 min-w-0 flex-1 rounded-control bg-muted/60 px-2.5 text-[12.5px] text-foreground outline-none transition-colors hover:bg-muted/80 focus:bg-muted/80"
              />
              <button
                type="button"
                onClick={() => {
                  if (!resolvedTarget) return;
                  play("bloom");
                  onAddFlow(node.id, resolvedTarget, label.trim() || "Click");
                }}
                className="pressable h-8 cursor-pointer rounded-control bg-foreground px-3.5 text-[12.5px] font-medium text-background transition-opacity hover:opacity-85"
              >
                Link
              </button>
            </div>
          </div>
        </InspectorSection>
      ) : null}
    </div>
  );
}

function InspectTab({
  node,
  screenSources,
}: {
  node: ResolvedCanvasNode<CanvasArtboardDefinition> | null;
  screenSources: Record<string, ScreenSourceEntry>;
}) {
  const [frameworkId, setFrameworkId] = usePreference(
    "framework",
    "react",
    FRAMEWORK_IDS,
  );
  const [managerId, setManagerId] = usePreference("pm", "npm", MANAGER_IDS);
  const [renderer, setRenderer] = useRenderer(true);
  const [view, setView] = useState<InspectView>("wrapper");
  const [copied, setCopied] = useState<string | null>(null);

  const [copyFailed, setCopyFailed] = useState(false);
  const copyError = copyFailed ? (
    <p role="alert" className="text-xs text-destructive">
      Could not copy. Check clipboard permissions.
    </p>
  ) : null;

  const copy = async (key: string, text: string) => {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(text);
      play("bloom");
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1200);
    } catch {
      setCopied(null);
      setCopyFailed(true);
    }
  };

  if (!node) {
    return (
      <div className="px-4 py-7 text-center">
        <div className="text-[12px] font-medium text-foreground">
          Code Inspect
        </div>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
          Select an artboard or shape to inspect real source code, tuned props,
          and shadcn install commands.
        </p>
      </div>
    );
  }

  if (node.kind === "shape") {
    const css = `position: absolute;\nleft: ${Math.round(node.x)}px;\ntop: ${Math.round(node.y)}px;\nwidth: ${Math.round(node.width)}px;\nheight: ${Math.round(node.height)}px;\n${node.type === "path" ? `stroke: ${node.fill};\nstroke-width: ${node.strokeWidth ?? 4}px;` : `background: ${node.fill};`}\nopacity: ${(node.opacity / 100).toFixed(2)};`;
    return (
      <div className="space-y-3 px-3 py-2">
        {copyError}
        <div className="frame">
          <div className="frame-bar px-1">
            <span className="text-[11.5px] font-medium text-muted-foreground">
              CSS
            </span>
            <button
              type="button"
              onClick={() => void copy("css", css)}
              className="pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-[7px] px-2 text-[11.5px] text-muted-foreground hover:bg-[var(--surface-hover)] hover:text-foreground"
            >
              {copied === "css" ? (
                <Check className="size-3" />
              ) : (
                <Copy className="size-3" />
              )}
              {copied === "css" ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="frame-inset overflow-x-auto p-2.5 font-mono text-[11px] leading-relaxed text-foreground">
            {css}
          </pre>
        </div>
      </div>
    );
  }

  const fw = frameworkId as CanvasFrameworkId;
  const projected = projectArtboardForExport(node);
  const realSource = screenSources[projected.sourceId];
  const installCommands = buildArtboardInstallCommands(projected, {
    managerId,
    frameworkId: fw,
    renderer,
  });
  const snippet = buildArtboardSnippet(projected, {
    frameworkId: fw,
    renderer,
  });
  const aiPrompt = buildArtboardPrompt(projected, {
    managerId,
    frameworkId: fw,
    renderer,
    source: realSource,
    screenCode: realSource?.code,
  });

  return (
    <div className="space-y-2.5 px-3 py-2">
      {copyError}
      <div className="grid grid-cols-2 gap-1.5">
        <ChoiceSelect
          label="Framework"
          options={FRAMEWORK_OPTIONS}
          value={fw}
          onValueChange={(next) => setFrameworkId(next)}
          className="w-full bg-muted/60 text-foreground hover:bg-muted/80"
        />
        <ChoiceSelect
          label="Package manager"
          options={PM_CHOICES}
          value={managerId}
          onValueChange={(next) => setManagerId(next)}
          className="w-full bg-muted/60 text-foreground hover:bg-muted/80"
        />
      </div>

      <SegmentedRow
        label="Renderer"
        options={RENDERERS}
        value={renderer}
        onValueChange={(next) => {
          play("bloom");
          setRenderer(next);
        }}
      />

      {installCommands.length > 0 ? (
        <div className="frame">
          <div className="frame-bar px-1">
            <span className="text-[11.5px] font-medium text-muted-foreground">
              Install ({FRAMEWORK_LABELS[fw]})
            </span>
            <button
              type="button"
              onClick={() => void copy("install", installCommands.join("\n"))}
              className="pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-[7px] px-2 text-[11.5px] text-muted-foreground hover:bg-[var(--surface-hover)] hover:text-foreground"
            >
              {copied === "install" ? (
                <Check className="size-3" />
              ) : (
                <Copy className="size-3" />
              )}
              {copied === "install" ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="frame-inset overflow-x-auto p-2.5 font-mono text-[10.5px] leading-relaxed text-foreground">
            {installCommands.join("\n")}
          </pre>
        </div>
      ) : null}

      <div className="rounded-control bg-muted/60 p-[3px]">
        <SegmentedControl
          variant="track"
          label="Code view"
          options={INSPECT_VIEW_OPTIONS}
          value={view}
          onValueChange={(next) => {
            play("bloom");
            setView(next);
          }}
        />
      </div>

      {fw !== "react" && !projected.snippets?.[fw] ? (
        <p className="rounded-control bg-muted/45 px-2.5 py-1.5 text-[11px] leading-snug text-muted-foreground">
          Exports the native{" "}
          <strong className="font-medium text-foreground">
            {FRAMEWORK_LABELS[fw]}
          </strong>{" "}
          Effect wrapper + container/theme shell. Screen source is React TSX —
          port markup into the marked slot or copy the AI prompt.
        </p>
      ) : null}

      <div className="frame">
        <div className="frame-bar px-1">
          <span className="truncate text-[11.5px] font-medium text-muted-foreground">
            {view === "source" && realSource
              ? realSource.filePath.replace(/^src\/canvas-screens\//, "")
              : `${FRAMEWORK_LABELS[fw]} Usage`}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() =>
                void copy(
                  "code",
                  view === "source" && realSource ? realSource.code : snippet,
                )
              }
              className="pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-[7px] px-2 text-[11.5px] text-muted-foreground hover:bg-[var(--surface-hover)] hover:text-foreground"
            >
              {copied === "code" ? (
                <Check className="size-3" />
              ) : (
                <Copy className="size-3" />
              )}
              {copied === "code" ? "Copied" : "Code"}
            </button>
            <button
              type="button"
              onClick={() => void copy("ai", aiPrompt)}
              className="pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-[7px] bg-foreground px-2 text-[11.5px] font-medium text-background hover:opacity-85"
            >
              {copied === "ai" ? (
                <Check className="size-3" />
              ) : (
                <Sparkles className="size-3" />
              )}
              {copied === "ai" ? "Copied" : "AI"}
            </button>
          </div>
        </div>

        {view === "source" && realSource ? (
          <div
            className="docs-code frame-inset max-h-48 overflow-auto p-2.5 text-[10.5px] leading-relaxed [&_.shiki]:!bg-transparent"
            dangerouslySetInnerHTML={{ __html: realSource.html }}
          />
        ) : (
          <pre className="frame-inset max-h-48 overflow-auto p-2.5 font-mono text-[10.5px] leading-relaxed text-foreground">
            {snippet}
          </pre>
        )}
      </div>
    </div>
  );
}

function LayerIcon({
  node,
}: {
  node: ResolvedCanvasNode<CanvasArtboardDefinition>;
}) {
  if (node.kind === "artboard") {
    return node.isMirror ? (
      <Layers className="size-3.5 shrink-0 text-emerald-500" />
    ) : (
      <Sparkles className="size-3.5 shrink-0 text-blue-500" />
    );
  }
  if (node.type === "ellipse")
    return <CircleIcon className="size-3.5 shrink-0 text-muted-foreground" />;
  if (node.type === "text")
    return <Type className="size-3.5 shrink-0 text-muted-foreground" />;
  if (node.type === "image")
    return <ImageIcon className="size-3.5 shrink-0 text-muted-foreground" />;
  if (node.type === "path")
    return <Pen className="size-3.5 shrink-0 text-muted-foreground" />;
  return <Square className="size-3.5 shrink-0 text-muted-foreground" />;
}

function InspectorSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="px-0.5 text-[11px] font-medium tracking-tight text-muted-foreground">
        {title}
      </div>
      {children}
    </div>
  );
}

function NumberField({
  disabled,
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  disabled: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const displayed = draft ?? String(value);
  return (
    <label className="flex h-8 items-center gap-2 rounded-control bg-muted/60 px-2.5 transition-colors duration-150 hover:bg-muted/80 has-focus:bg-muted/80">
      <span className="font-mono text-[11px] text-muted-foreground">
        {label}
      </span>
      <input
        type="text"
        inputMode="numeric"
        disabled={disabled}
        value={displayed}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== null) {
            const n = Number(draft);
            if (!disabled && draft.trim() && Number.isFinite(n) && n !== value)
              onChange(n);
            setDraft(null);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className="w-full bg-transparent text-right font-mono text-[12px] text-foreground tabular-nums outline-none"
      />
    </label>
  );
}
