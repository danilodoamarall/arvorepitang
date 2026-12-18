"use client";

import { play } from "cuelume";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { devlWorkspace, DevlPicker } from "@/canvas-screens/devl";
import type { ScreenSourceEntry } from "@/canvas-screens/server-sources";
import type { CanvasArtboardDefinition } from "@/canvas-screens/types";
import { DURATION, EASE_OUT } from "@/components/common/motion-tokens";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { useLiveRendererStatus } from "@/components/docs/live-renderer";
import {
  Check,
  Circle as CircleIcon,
  Comment,
  Copy,
  Hand,
  Home,
  ImageIcon,
  LayoutGrid,
  Maximize,
  Maximize2,
  Minus as MinusIcon,
  MoreHorizontal,
  MousePointer2,
  Pen,
  Plus as PlusIcon,
  Redo,
  RotateCcw,
  Share2,
  Sparkles,
  Square,
  Type,
  Undo,
  X,
} from "@/components/icons";
import { downloadWorkspace, readWorkspace } from "./studio-archive";
import { useCanvasClipboard } from "./use-canvas-clipboard";
import { AgentConnection } from "./agent-connection";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  CanvasBoard,
  type CanvasBoardCamera,
  type CanvasBoardInstance,
  type CanvasBoardPoint,
} from "@/lib/CanvasBoard/CanvasBoard";
import { cn } from "@/lib/utils";

import { ArtboardFrame } from "./artboard-frame";
import { GuidesLayer } from "./guides-layer";
import { InspectorPanel } from "./inspector-panel";
import { PrototypeLayer } from "./prototype-layer";
import { SelectionFrame } from "./selection-frame";
import { discardUpload, newAssetId, saveImageAsset } from "./studio-assets";
import {
  readInitialDocument,
  defaultWorkspace,
  useStudioWorkspace,
} from "./use-studio-workspace";
import {
  SWATCHES,
  addFlow,
  addReviewPin,
  addShape,
  buildReviewPrompt,
  projectStudioContext,
  clearShapes,
  commitHistory,
  computeSnap,
  createMirror,
  deleteNode,
  duplicateStudioNode,
  redoHistory,
  reconcileManifestIds,
  removeFlow,
  removeReviewPin,
  resetCanvasLayout,
  resizeNodeRect,
  resolveStudioNodes,
  undoHistory,
  updateArtboard,
  updateReviewPin,
  updateShape,
  type ArtboardOverride,
  type DistanceGuide,
  type InspectorTab,
  type ResizeHandle,
  type ResolvedArtboardNode,
  type ResolvedCanvasNode,
  type ShapeNode,
  type ShapeType,
  type SnapGuide,
  type StudioDocument,
  type Tool,
} from "./studio-document";

const TOOLS: {
  id: Tool;
  icon: typeof MousePointer2;
  label: string;
  shortcut: string;
}[] = [
  { id: "move", icon: MousePointer2, label: "Move", shortcut: "V" },
  { id: "hand", icon: Hand, label: "Hand", shortcut: "H" },
  { id: "frame", icon: Square, label: "Frame", shortcut: "F" },
  { id: "ellipse", icon: CircleIcon, label: "Ellipse", shortcut: "O" },
  { id: "text", icon: Type, label: "Text", shortcut: "T" },
  { id: "pen", icon: Pen, label: "Pen", shortcut: "P" },
  { id: "image", icon: ImageIcon, label: "Place image", shortcut: "I" },
  { id: "comment", icon: Comment, label: "Review pin", shortcut: "C" },
  { id: "more", icon: MoreHorizontal, label: "More actions", shortcut: "" },
];

const SAFE_AREA_PADDING = { top: 92, right: 348, bottom: 72, left: 88 };

type DragState =
  | {
      kind: "create";
      type: "rectangle" | "ellipse" | "text";
      startW: CanvasBoardPoint;
      currentW: CanvasBoardPoint;
      fill: string;
    }
  | {
      kind: "draw";
      points: CanvasBoardPoint[];
      fill: string;
    }
  | {
      kind: "move";
      id: string;
      nodeKind: "artboard" | "shape";
      startW: CanvasBoardPoint;
      originX: number;
      originY: number;
      width: number;
      height: number;
      baseDoc: StudioDocument;
    }
  | {
      kind: "resize";
      id: string;
      nodeKind: "artboard" | "shape";
      handle: ResizeHandle;
      startW: CanvasBoardPoint;
      origin: { x: number; y: number; width: number; height: number };
      baseDoc: StudioDocument;
    };

function defaultShapeName(type: ShapeType, n: number): string {
  if (type === "rectangle") return `Frame ${n}`;
  if (type === "ellipse") return `Ellipse ${n}`;
  if (type === "image") return `Image ${n}`;
  if (type === "path") return `Stroke ${n}`;
  return `Text ${n}`;
}

function buildSvgPath(
  points: { x: number; y: number }[],
  w: number,
  h: number,
) {
  if (points.length === 0) return "";
  return points
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"} ${(p.x * w).toFixed(1)} ${(p.y * h).toFixed(1)}`,
    )
    .join(" ");
}

function shouldIgnoreBoardInteraction(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest('[data-canvas-interact="true"]') ||
    target.closest("[data-review-pin]") ||
    target.closest("[data-inline-editor]"),
  );
}

export function CanvasToolsClient({
  screenSources = {},
  collection = "default",
}: {
  collection?: "default" | "devl";
  screenSources?: Record<string, ScreenSourceEntry>;
}) {
  const devl = collection === "devl";
  const workspace = devl ? devlWorkspace : defaultWorkspace;
  const manifest = workspace.manifest;
  const {
    history,
    tuningPreview,
    generation,
    assetSession,
    ready,
    storageNotice,
    setStorageNotice,
    transitionHistory,
    commitDoc,
    editProperty,
    beginScrub,
    endScrub,
    cancelScrub,
    resetWorkspace,
    replaceWorkspace,
    canRestore,
    restorePrevious,
  } = useStudioWorkspace(workspace);
  const [liveDoc, setLiveDoc] = useState<StudioDocument | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(
    manifest[0]?.id ?? null,
  );
  const [elementId, setElementId] = useState<string | null>(null);
  const [elementPanel, setElementPanel] = useState<HTMLDivElement | null>(null);
  const [requestedLiveId, setInteractingId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("design");
  const [tool, setTool] = useState<Tool>("move");
  const [showGrid, setShowGrid] = useState(false);
  const [showXray, setShowXray] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [reviewCopied, setReviewCopied] = useState(false);
  const [camera, setCamera] = useState<CanvasBoardCamera>({
    x: 80,
    y: 80,
    zoom: 0.6,
  });
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!devl) return;
    const update = () =>
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    const frame = requestAnimationFrame(update);
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
    };
  }, [devl]);
  const [spaceDown, setSpaceDown] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [snapGuides, setSnapGuides] = useState<{
    guides: SnapGuide[];
    distances: DistanceGuide[];
  }>({ guides: [], distances: [] });
  const [creationCount, setCreationCount] = useState(1);
  const { label: rendererLabel } = useLiveRendererStatus();

  const rootRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<CanvasBoardInstance | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const initialFitDone = useRef(false);
  const cancelGesture = useCallback(() => {
    setSnapGuides({ guides: [], distances: [] });
    setLiveDoc(null);
    setDrag(null);
    cancelScrub();
  }, [cancelScrub]);

  // New file-backed IDs can arrive through Fast Refresh, without rehydration.
  // Resolve the collision before rendering and rebase the entire history once.
  const manifestIds = useMemo(
    () => new Set(manifest.map((s) => s.id)),
    [manifest],
  );
  const reconciled = useMemo(() => {
    const doc = history.present;
    return doc.shapes.some((s) => manifestIds.has(s.id)) ||
      doc.mirrors.some((m) => manifestIds.has(m.id))
      ? reconcileManifestIds(history, manifest)
      : history;
  }, [history, manifest, manifestIds]);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      let remapped = false;
      transitionHistory((prev) => {
        const next = reconcileManifestIds(prev, manifest);
        remapped = next !== prev;
        return next;
      });
      if (remapped) {
        cancelGesture();
        setSelectedId(null);
        setInteractingId(null);
        setEditingTextId(null);
      }
    });
    return () => {
      active = false;
    };
  }, [manifest, cancelGesture, transitionHistory]);

  const activeDoc =
    reconciled !== history
      ? reconciled.present
      : (liveDoc ?? tuningPreview ?? history.present);
  const nodes = useMemo(
    () => resolveStudioNodes(manifest, activeDoc),
    [manifest, activeDoc],
  );
  const selectedNode = nodes.find((n) => n.id === selectedId) ?? null;
  const interactingId =
    selectedNode?.kind === "artboard" &&
    selectedNode.visible &&
    selectedNode.id === requestedLiveId
      ? requestedLiveId
      : null;
  const editingElements =
    !!elementId &&
    selectedNode?.kind === "artboard" &&
    selectedNode.id === elementId &&
    selectedNode.visible &&
    !selectedNode.locked &&
    !interactingId &&
    tool === "move" &&
    inspectorTab === "design";
  const toggleElements = (id: string) => {
    if (editingElements && elementId === id) {
      setElementId(null);
      return;
    }
    cancelGesture();
    setActivePinId(null);
    setEditingTextId(null);
    setSelectedId(id);
    setInteractingId(null);
    setTool("move");
    setInspectorTab("design");
    setElementId(id);
  };
  const openPinsCount = activeDoc.pins.filter((p) => !p.resolved).length;
  const isPanGesture = tool === "hand" || spaceDown;

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      const urlNode = params.get("node");
      const urlTab = params.get("tab");
      if (urlNode) setSelectedId(urlNode);
      if (
        urlTab === "design" ||
        urlTab === "prototype" ||
        urlTab === "inspect"
      ) {
        setInspectorTab(urlTab);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const fitNodes = useCallback(
    (list: readonly ResolvedCanvasNode<CanvasArtboardDefinition>[]) => {
      const board = boardRef.current;
      const visible = list.filter((n) => n.visible);
      if (!board) return;
      if (visible.length === 0) {
        board.setCamera({ x: 80, y: 80, zoom: 1 });
        return;
      }
      board.fitBounds(
        {
          minX: Math.min(...visible.map((n) => n.x)),
          minY: Math.min(...visible.map((n) => n.y)),
          maxX: Math.max(...visible.map((n) => n.x + n.width)),
          maxY: Math.max(...visible.map((n) => n.y + n.height)),
        },
        SAFE_AREA_PADDING,
      );
    },
    [],
  );

  const handleBoardReady = useCallback(
    (instance: CanvasBoardInstance | null) => {
      boardRef.current = instance;
      if (instance && !initialFitDone.current) {
        initialFitDone.current = true;
        requestAnimationFrame(() => {
          const initialDoc = readInitialDocument(workspace);
          const initialNodes = resolveStudioNodes(manifest, initialDoc);
          const requested = new URLSearchParams(location.search).get("node");
          const target = initialNodes.find(
            (n) => n.visible && n.id === requested,
          );
          if (target) instance.focusRect(target, SAFE_AREA_PADDING);
          else fitNodes(initialNodes);
        });
      }
    },
    [fitNodes, workspace, manifest],
  );

  const handleUpdateArtboard = useCallback(
    (id: string, patch: ArtboardOverride) => {
      editProperty((doc) => updateArtboard(doc, id, patch));
    },
    [editProperty],
  );

  const handleUpdateShape = useCallback(
    (id: string, patch: Partial<ShapeNode>) => {
      editProperty((doc) => updateShape(doc, id, patch));
    },
    [editProperty],
  );

  const handleDeleteNode = useCallback(
    (id: string) => {
      cancelGesture();
      setInteractingId(null);
      transitionHistory((prev) => {
        const result = deleteNode(prev.present, id);
        return commitHistory(prev, result.doc);
      });
      setSelectedId((prev) => (prev === id ? null : prev));
    },
    [transitionHistory, cancelGesture],
  );

  const handleCreateMirror = useCallback(
    (
      source: ResolvedArtboardNode<CanvasArtboardDefinition>,
      variant: "mobile" | "dark" | "light",
    ) => {
      const next = commitDoc(
        (doc, reserved) =>
          createMirror(
            doc,
            source,
            variant,
            resolveStudioNodes(manifest, doc),
            100,
            reserved,
          ).doc,
      );
      setInteractingId(null);
      setSelectedId(next.present.mirrors.at(-1)!.id);
    },
    [commitDoc, manifest],
  );

  const zoomTo100 = useCallback(() => {
    const board = boardRef.current;
    if (!board) return;
    const rect = rootRef.current?.getBoundingClientRect();
    if (selectedNode && rect) {
      const availW = Math.max(
        120,
        rect.width - SAFE_AREA_PADDING.left - SAFE_AREA_PADDING.right,
      );
      const availH = Math.max(
        120,
        rect.height - SAFE_AREA_PADDING.top - SAFE_AREA_PADDING.bottom,
      );
      const cx = selectedNode.x + selectedNode.width / 2;
      const cy = selectedNode.y + selectedNode.height / 2;
      board.setCamera({
        zoom: 1,
        x: SAFE_AREA_PADDING.left + availW / 2 - cx,
        y: SAFE_AREA_PADDING.top + availH / 2 - cy,
      });
      return;
    }
    board.setCamera({ zoom: 1 });
  }, [selectedNode]);

  const focusNode = useCallback(
    (id: string) => {
      const target = nodes.find((n) => n.id === id);
      if (!target || !boardRef.current) return;
      setSelectedId(id);
      boardRef.current.focusRect(target, SAFE_AREA_PADDING);
    },
    [nodes],
  );

  const toggleInteract = useCallback((id: string) => {
    setElementId(null);
    setTool((prev) => (prev === "comment" ? "move" : prev));
    setSelectedId(id);
    setInteractingId((prev) => (prev === id ? null : id));
  }, []);

  const duplicateNode = useCallback(
    (source: ResolvedCanvasNode) => {
      if (
        source.kind === "artboard" &&
        !manifest.some((s) => s.id === source.sourceId)
      ) {
        setStorageNotice("The original screen is no longer available.");
        return;
      }
      if (
        source.kind === "shape" &&
        source.type === "image" &&
        ![...history.past, history.present, ...history.future].some((doc) =>
          doc.shapes.some((s) => s.imageSrc && s.imageSrc === source.imageSrc),
        )
      ) {
        setStorageNotice("The copied image is no longer in the workspace.");
        return;
      }
      cancelGesture();
      const next = commitDoc(
        (doc, reserved) =>
          duplicateStudioNode(
            doc,
            source,
            resolveStudioNodes(manifest, doc),
            reserved,
          ).doc,
      );
      const id =
        source.kind === "shape"
          ? next.present.shapes.at(-1)!.id
          : next.present.mirrors.at(-1)!.id;
      setInteractingId(null);
      setTool("move");
      setSelectedId(id);
      if (source.kind === "artboard")
        fitNodes(resolveStudioNodes(manifest, next.present));
      play("bloom");
    },
    [cancelGesture, commitDoc, fitNodes, history, setStorageNotice, manifest],
  );

  const duplicateSelected = useCallback(() => {
    if (selectedNode) duplicateNode(selectedNode);
  }, [selectedNode, duplicateNode]);

  const handleSelectTool = useCallback((next: Tool) => {
    setElementId(null);
    if (next === "more") {
      play("bloom");
      setMoreOpen((prev) => !prev);
      return;
    }
    setMoreOpen(false);
    if (next === "image") {
      play("bloom");
      fileInputRef.current?.click();
      return;
    }
    if (next !== "move" && next !== "hand") setInteractingId(null);
    setTool(next);
  }, []);

  const insertionPoint = () => {
    const rect = rootRef.current?.getBoundingClientRect();
    return (
      boardRef.current?.screenToWorld(
        (rect?.left ?? 0) + (rect?.width ?? 1000) / 2 - 120,
        (rect?.top ?? 0) + (rect?.height ?? 700) / 2,
      ) ?? { x: 200, y: 200 }
    );
  };
  const placeImage = async (file: File, index = 0, at = insertionPoint()) => {
    const epoch = generation.current;
    // Reserve identity before storage or decoding, independently of other tabs.
    const assetId = newAssetId();
    await assetSession.current;
    if (epoch !== generation.current) return;
    const saved = await saveImageAsset(assetId, file);
    if (epoch !== generation.current) return discardUpload(assetId, saved);
    const img = new window.Image();
    img.src = saved.objectUrl;
    try {
      await img.decode();
    } catch {
      discardUpload(assetId, saved);
      if (epoch === generation.current)
        setStorageNotice("Selected file could not be decoded as an image.");
      return;
    }
    if (epoch !== generation.current) return discardUpload(assetId, saved);
    if (!saved.ok) {
      setStorageNotice(
        `Image placed in session only — browser storage failed (${saved.error}). It will not survive reload.`,
      );
    }
    const ratio = img.naturalWidth / Math.max(img.naturalHeight, 1);
    const width = Math.max(12, ratio >= 1 ? 360 : Math.round(360 * ratio));
    const height = Math.max(12, ratio >= 1 ? Math.round(360 / ratio) : 360);
    const center = { x: at.x + index * 36, y: at.y + index * 36 };

    const next = commitDoc((doc, reserved) =>
      addShape(
        doc,
        {
          kind: "shape",
          id: "",
          type: "image",
          x: Math.round(center.x - width / 2),
          y: Math.round(center.y - height / 2),
          width,
          height,
          fill: "#ffffff",
          opacity: 100,
          visible: true,
          locked: false,
          ...(saved.ok ? { assetId } : {}),
          imageSrc: saved.objectUrl,
          name:
            file.name.replace(/\.[^.]+$/, "") ||
            defaultShapeName("image", creationCount),
        },
        reserved,
      ),
    );
    setSelectedId(next.present.shapes.at(-1)!.id);
    setCreationCount((c) => c + 1);
    setTool("move");
    play("bloom");
  };

  const handlePlaceImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    files.forEach((file, index) => void placeImage(file, index));
  };

  useCanvasClipboard({
    active: ready && !interactingId && !drag && !editingTextId,
    selected: selectedNode,
    generation,
    duplicate: duplicateNode,
    insertImage: placeImage,
    insertText(text) {
      const center = insertionPoint();
      const lines = text.split(/\r?\n/);
      const width = Math.min(
        680,
        Math.max(
          140,
          lines.reduce((v, line) => Math.max(v, line.length), 0) * 13,
        ),
      );
      const height = Math.min(
        560,
        Math.max(
          48,
          lines.reduce(
            (n, line) => n + Math.max(1, Math.ceil((line.length * 13) / width)),
            0,
          ) * 30,
        ),
      );
      const next = commitDoc((doc, reserved) =>
        addShape(
          doc,
          {
            kind: "shape",
            id: "",
            type: "text",
            text,
            name: lines[0].slice(0, 44) || "Pasted text",
            width,
            height,
            x: Math.round(center.x - width / 2),
            y: Math.round(center.y - height / 2),
            fill: SWATCHES[0],
            opacity: 100,
            locked: false,
            visible: true,
          },
          reserved,
        ),
      );
      setSelectedId(next.present.shapes.at(-1)!.id);
      setTool("move");
    },
  });

  const saveCopy = useCallback(async () => {
    setMoreOpen(false);
    try {
      await downloadWorkspace(history.present, manifest, collection);
    } catch (error) {
      setStorageNotice(
        error instanceof Error ? error.message : "Unable to save a copy.",
      );
    }
  }, [history.present, manifest, collection, setStorageNotice]);

  const showWorkspace = useCallback(
    (doc: StudioDocument, message: string) => {
      cancelGesture();
      setElementId(null);
      setSelectedId(null);
      setInteractingId(null);
      setEditingTextId(null);
      setActivePinId(null);
      setTool("move");
      fitNodes(resolveStudioNodes(manifest, doc));
      setStorageNotice(null);
      setCopyNotice(message);
    },
    [cancelGesture, fitNodes, manifest, setStorageNotice],
  );

  const handleRestore = async () => {
    setMoreOpen(false);
    setCopyNotice(null);
    try {
      const restored = await restorePrevious(history.present);
      showWorkspace(restored, "Previous canvas restored. Undo to go back.");
    } catch (error) {
      setStorageNotice(
        error instanceof Error
          ? error.message
          : "Recovery failed. Workspace unchanged.",
      );
    }
  };

  const openFile = useCallback(() => {
    setMoreOpen(false);
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = ".canvas.json,.json";
    picker.onchange = async () => {
      const file = picker.files?.[0];
      if (!file) return;
      const epoch = generation.current;
      setCopyNotice(null);
      try {
        await assetSession.current;
        const loaded = await readWorkspace(
          file,
          () => generation.current === epoch,
          manifest,
          collection,
        );
        try {
          replaceWorkspace(history.present, loaded.doc);
        } catch (error) {
          loaded.rollback();
          throw error;
        }
        showWorkspace(
          loaded.doc,
          "Canvas opened. Undo or use Restore previous canvas after reload.",
        );
      } catch (error) {
        if (generation.current === epoch)
          setStorageNotice(
            error instanceof Error && !(error instanceof SyntaxError)
              ? error.message
              : "Invalid Canvas file. Workspace unchanged.",
          );
      }
    };
    picker.click();
  }, [
    assetSession,
    manifest,
    collection,
    replaceWorkspace,
    showWorkspace,
    generation,
    history.present,
    setStorageNotice,
  ]);

  const handleShare = async () => {
    try {
      const url = new URL(window.location.pathname, window.location.origin);
      if (selectedNode?.kind === "artboard")
        url.searchParams.set("node", selectedNode.sourceId);
      url.searchParams.set("tab", inspectorTab);
      window.history.replaceState(null, "", url.toString());
      await navigator.clipboard.writeText(url.toString());
      play("bloom");
      setCopyNotice("View link copied. Edits and images stay local.");
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 1400);
    } catch {
      setCopyNotice("Could not copy. Check clipboard permissions.");
    }
  };

  const handleCopyContext = async () => {
    setMoreOpen(false);
    try {
      const snapshot = projectStudioContext(
        nodes,
        activeDoc,
        selectedNode?.id ?? null,
        inspectorTab,
      );
      await navigator.clipboard.writeText(JSON.stringify(snapshot, null, 2));
      setCopyNotice(
        "Agent context copied. Images and source files are excluded.",
      );
    } catch {
      setCopyNotice(
        "Could not copy agent context. Check clipboard permissions.",
      );
    }
  };

  const handleCopyReviewPrompt = async () => {
    try {
      const markdown = buildReviewPrompt(nodes, activeDoc.pins);
      await navigator.clipboard.writeText(markdown);
      play("bloom");
      setReviewCopied(true);
      window.setTimeout(() => setReviewCopied(false), 1400);
    } catch {
      setCopyNotice("Could not copy. Check clipboard permissions.");
    }
  };

  const handlePlacePin = useCallback(
    (artboardId: string, rx: number, ry: number) => {
      const next = commitDoc((doc, reserved) =>
        addReviewPin(doc, { id: "", artboardId, rx, ry, note: "" }, reserved),
      );
      setActivePinId(next.present.pins.at(-1)!.id);
      setTool("move");
    },
    [commitDoc],
  );

  const startResize = useCallback(
    (
      node: ResolvedCanvasNode<CanvasArtboardDefinition>,
      handle: ResizeHandle,
      e: React.MouseEvent,
    ) => {
      if (node.locked || !boardRef.current) return;
      const startW = boardRef.current.screenToWorld(e.clientX, e.clientY);
      setDrag({
        kind: "resize",
        id: node.id,
        nodeKind: node.kind,
        handle,
        startW,
        origin: {
          x: node.x,
          y: node.y,
          width: node.width,
          height: node.height,
        },
        baseDoc: history.present,
      });
    },
    [history.present],
  );

  const onViewportMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0 || isPanGesture || !boardRef.current) return;
    const target = e.target as Element;

    setMoreOpen(false);
    if (target.closest("[data-review-pin]")) return;
    if (target.closest("[data-resize-handle]")) return;
    if (target.closest('[data-canvas-interact="true"]')) return;
    if (target.closest("[data-inline-editor]")) return;
    if (target.closest("[data-element-overlay]")) return;
    setElementId(null);

    setActivePinId(null);

    const nodeEl = target.closest<HTMLElement>("[data-node-id]");
    const clickedId = nodeEl?.dataset.nodeId ?? null;
    const world = boardRef.current.screenToWorld(e.clientX, e.clientY);

    if (tool === "comment") return;

    if (tool === "pen") {
      const fill = SWATCHES[creationCount % SWATCHES.length] ?? SWATCHES[0];
      setEditingTextId(null);
      setInteractingId(null);
      setSelectedId(null);
      setDrag({ kind: "draw", points: [world], fill });
      return;
    }

    if (
      clickedId &&
      tool !== "frame" &&
      tool !== "ellipse" &&
      tool !== "text"
    ) {
      const node = nodes.find((n) => n.id === clickedId);
      if (!node) return;
      if (interactingId && interactingId !== node.id) {
        setInteractingId(null);
      }
      if (editingTextId && editingTextId !== node.id) {
        setEditingTextId(null);
      }
      setSelectedId(node.id);
      if (tool === "move" && !node.locked && interactingId !== node.id) {
        setDrag({
          kind: "move",
          id: node.id,
          nodeKind: node.kind,
          startW: world,
          originX: node.x,
          originY: node.y,
          width: node.width,
          height: node.height,
          baseDoc: history.present,
        });
      }
      return;
    }

    setInteractingId(null);
    setEditingTextId(null);

    if (tool === "frame" || tool === "ellipse" || tool === "text") {
      const shapeType = tool === "frame" ? "rectangle" : tool;
      const fill = SWATCHES[creationCount % SWATCHES.length] ?? SWATCHES[0];
      setDrag({
        kind: "create",
        type: shapeType,
        startW: world,
        currentW: world,
        fill,
      });
      setSelectedId(null);
      return;
    }

    setSelectedId(null);
  };

  // Window-level mousemove + mouseup for move (with snap), resize, shape creation, and pen.
  useEffect(() => {
    if (!drag) return;
    let latestDoc: StudioDocument | null = null;

    const onMove = (e: MouseEvent) => {
      const board = boardRef.current;
      if (!board) return;
      const world = board.screenToWorld(e.clientX, e.clientY);

      if (drag.kind === "create") {
        setDrag({ ...drag, currentW: world });
        return;
      }

      if (drag.kind === "draw") {
        const last = drag.points[drag.points.length - 1];
        if (last && Math.hypot(world.x - last.x, world.y - last.y) < 3) return;
        setDrag({ ...drag, points: [...drag.points, world] });
        return;
      }

      if (drag.kind === "move") {
        const rawX = drag.originX + (world.x - drag.startW.x);
        const rawY = drag.originY + (world.y - drag.startW.y);
        let nextX = rawX;
        let nextY = rawY;
        if (!e.altKey) {
          const peers = resolveStudioNodes(manifest, drag.baseDoc).filter(
            (n) => n.visible && n.id !== drag.id,
          );
          const snap = computeSnap(
            { x: rawX, y: rawY, width: drag.width, height: drag.height },
            peers,
            board.getCamera().zoom,
          );
          nextX = snap.x;
          nextY = snap.y;
          setSnapGuides({ guides: snap.guides, distances: snap.distances });
        } else {
          setSnapGuides({ guides: [], distances: [] });
        }
        latestDoc =
          Math.round(nextX) === drag.originX &&
          Math.round(nextY) === drag.originY
            ? drag.baseDoc
            : drag.nodeKind === "artboard"
              ? updateArtboard(drag.baseDoc, drag.id, {
                  x: Math.round(nextX),
                  y: Math.round(nextY),
                })
              : updateShape(drag.baseDoc, drag.id, {
                  x: Math.round(nextX),
                  y: Math.round(nextY),
                });
        setLiveDoc(latestDoc);
        return;
      }

      if (drag.kind === "resize") {
        const dx = world.x - drag.startW.x;
        const dy = world.y - drag.startW.y;
        const rect = resizeNodeRect(
          drag.origin,
          drag.handle,
          dx,
          dy,
          drag.nodeKind,
        );
        latestDoc =
          drag.nodeKind === "artboard"
            ? updateArtboard(drag.baseDoc, drag.id, {
                x: Math.round(rect.x),
                y: Math.round(rect.y),
                width: Math.round(rect.width),
                height: Math.round(rect.height),
              })
            : updateShape(drag.baseDoc, drag.id, {
                x: Math.round(rect.x),
                y: Math.round(rect.y),
                width: Math.round(rect.width),
                height: Math.round(rect.height),
              });
        setLiveDoc(latestDoc);
      }
    };

    const onUp = () => {
      setSnapGuides({ guides: [], distances: [] });
      if (latestDoc) {
        const committed = latestDoc;
        transitionHistory((prev) =>
          (drag.kind === "move" || drag.kind === "resize") &&
          prev.present === drag.baseDoc
            ? commitHistory(prev, committed)
            : prev,
        );
        setLiveDoc(null);
      } else if (drag.kind === "create") {
        const x1 = Math.min(drag.startW.x, drag.currentW.x);
        const y1 = Math.min(drag.startW.y, drag.currentW.y);
        const w = Math.abs(drag.currentW.x - drag.startW.x);
        const h = Math.abs(drag.currentW.y - drag.startW.y);
        if ((w >= 4 && h >= 4) || drag.type === "text") {
          const next = commitDoc((doc, reserved) => {
            const shape: ShapeNode = {
              kind: "shape",
              id: "",
              type: drag.type,
              x: Math.round(x1),
              y: Math.round(y1),
              width: Math.round(
                drag.type === "text" ? Math.max(w, 120) : Math.max(w, 12),
              ),
              height: Math.round(
                drag.type === "text" ? Math.max(h, 36) : Math.max(h, 12),
              ),
              fill: drag.fill,
              opacity: 100,
              visible: true,
              locked: false,
              text: drag.type === "text" ? "Text" : undefined,
              name: defaultShapeName(drag.type, creationCount),
            };
            return addShape(doc, shape, reserved);
          });
          const createdId = next.present.shapes.at(-1)!.id;
          setSelectedId(createdId);
          if (drag.type === "text") setEditingTextId(createdId);
          setCreationCount((c) => c + 1);
          setTool("move");
        }
      } else if (drag.kind === "draw" && drag.points.length >= 2) {
        const xs = drag.points.map((p) => p.x);
        const ys = drag.points.map((p) => p.y);
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        const width = Math.max(12, Math.max(...xs) - minX);
        const height = Math.max(12, Math.max(...ys) - minY);
        const normalized = drag.points.map((p) => ({
          x: (p.x - minX) / width,
          y: (p.y - minY) / height,
        }));
        const next = commitDoc((doc, reserved) => {
          const shape: ShapeNode = {
            kind: "shape",
            id: "",
            type: "path",
            x: Math.round(minX),
            y: Math.round(minY),
            width: Math.round(width),
            height: Math.round(height),
            fill: drag.fill,
            opacity: 100,
            visible: true,
            locked: false,
            points: normalized,
            strokeWidth: 4,
            name: defaultShapeName("path", creationCount),
          };
          return addShape(doc, shape, reserved);
        });
        setSelectedId(next.present.shapes.at(-1)!.id);
        setCreationCount((c) => c + 1);
        setTool("move");
      }
      setDrag(null);
    };

    const onCancel = () => {
      setSnapGuides({ guides: [], distances: [] });
      setLiveDoc(null);
      setDrag(null);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") onCancel();
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("blur", onCancel);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("blur", onCancel);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [drag, creationCount, transitionHistory, commitDoc, manifest]);

  const navigateHistory = useCallback(
    (direction: "undo" | "redo") => {
      cancelGesture();
      setInteractingId(null);
      setEditingTextId(null);
      setActivePinId(null);
      transitionHistory(direction === "undo" ? undoHistory : redoHistory);
    },
    [cancelGesture, transitionHistory],
  );

  // Keyboard shortcuts: undo/redo, tools, delete, duplicate, nudge, grid, xray, fit, zoom.
  useEffect(() => {
    const isTypingTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      return (
        el.tagName === "INPUT" ||
        el.tagName === "TEXTAREA" ||
        el.tagName === "SELECT" ||
        !!el.closest(
          '[role="slider"], [role="spinbutton"], [role="combobox"], [role="listbox"], [role="menu"], [role="dialog"]',
        ) ||
        el.isContentEditable
      );
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      if (e.key === "Escape") {
        cancelGesture();
        if (drag) return;
        if (moreOpen) {
          setMoreOpen(false);
          return;
        }
        if (activePinId) {
          setActivePinId(null);
          return;
        }
        if (editingTextId) {
          setEditingTextId(null);
          return;
        }
        if (editingElements) {
          setElementId(null);
          return;
        }
        if (interactingId) {
          setInteractingId(null);
          return;
        }
        setSelectedId(null);
        return;
      }
      if (isTypingTarget(e.target) || interactingId) return;

      if (
        (e.metaKey || e.ctrlKey) &&
        !e.altKey &&
        ["s", "o"].includes(e.key.toLowerCase())
      ) {
        e.preventDefault();
        if (!e.repeat && ready) {
          if (e.key.toLowerCase() === "s") void saveCopy();
          else openFile();
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          navigateHistory("redo");
        } else {
          navigateHistory("undo");
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelected();
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        e.key === "Enter" &&
        !editingElements &&
        selectedNode?.kind === "artboard" &&
        !selectedNode.locked &&
        selectedNode.visible &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        setTool("move");
        setInspectorTab("design");
        setElementId(selectedNode.id);
        return;
      }
      if (
        editingElements &&
        (e.key.startsWith("Arrow") || ["Delete", "Backspace"].includes(e.key))
      )
        return;
      if (e.shiftKey && (e.key === "!" || e.code === "Digit1")) {
        e.preventDefault();
        fitNodes(nodes);
        return;
      }

      if (
        e.shiftKey &&
        (e.key === "@" || e.code === "Digit2") &&
        selectedNode
      ) {
        e.preventDefault();
        focusNode(selectedNode.id);
        return;
      }

      if (e.key === "0" && !e.metaKey && !e.ctrlKey) {
        zoomTo100();
        return;
      }

      if (
        selectedNode &&
        !selectedNode.locked &&
        (e.key === "ArrowUp" ||
          e.key === "ArrowDown" ||
          e.key === "ArrowLeft" ||
          e.key === "ArrowRight")
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx =
          e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy =
          e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        if (selectedNode.kind === "artboard") {
          handleUpdateArtboard(selectedNode.id, {
            x: selectedNode.x + dx,
            y: selectedNode.y + dy,
          });
        } else {
          handleUpdateShape(selectedNode.id, {
            x: selectedNode.x + dx,
            y: selectedNode.y + dy,
          });
        }
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (
          selectedNode &&
          !selectedNode.locked &&
          (selectedNode.kind === "shape" || selectedNode.isMirror)
        ) {
          e.preventDefault();
          handleDeleteNode(selectedNode.id);
        }
        return;
      }

      const k = e.key.toLowerCase();
      if (["v", "h", "r", "f", "o", "t", "p", "c"].includes(k))
        setElementId(null);
      if (k === "v") setTool("move");
      else if (k === "h") setTool("hand");
      else if (k === "r" || k === "f") setTool("frame");
      else if (k === "o") setTool("ellipse");
      else if (k === "t") setTool("text");
      else if (k === "p") setTool("pen");
      else if (k === "c") setTool("comment");
      else if (k === "g") setShowGrid((prev) => !prev);
      else if (k === "x") setShowXray((prev) => !prev);
      else if (k === "i") fileInputRef.current?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    selectedNode,
    editingElements,
    interactingId,
    editingTextId,
    activePinId,
    moreOpen,
    nodes,
    duplicateSelected,
    ready,
    saveCopy,
    openFile,
    fitNodes,
    focusNode,
    zoomTo100,
    handleUpdateArtboard,
    handleUpdateShape,
    handleDeleteNode,
    drag,
    cancelGesture,
    navigateHistory,
  ]);

  const onToggleFullscreen = () => {
    if (typeof document === "undefined") return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void rootRef.current?.requestFullscreen?.().catch(() => {});
    }
  };

  // Reversible layout reset (F12): restores positions/sizes while keeping Shapes, Pins, Mirrors, Flows & tuning
  const handleResetLayout = () => {
    cancelGesture();
    const next = commitDoc((doc) => resetCanvasLayout(doc, manifest));
    requestAnimationFrame(() =>
      fitNodes(resolveStudioNodes(manifest, next.present)),
    );
  };

  const handleResetWorkspace = () => {
    if (
      !window.confirm(
        "Clear all local edits, images, the recovery copy and undo history? The screen files will stay in the project.",
      )
    )
      return;
    cancelGesture();
    setCopyNotice(null);
    const fresh = resetWorkspace();
    setInteractingId(null);
    setEditingTextId(null);
    setActivePinId(null);
    setSelectedId(manifest[0]?.id ?? null);
    requestAnimationFrame(() => fitNodes(resolveStudioNodes(manifest, fresh)));
  };

  const handleClearShapes = () => {
    commitDoc((doc) => clearShapes(doc));
    if (selectedNode?.kind === "shape" && !selectedNode.locked)
      setSelectedId(null);
    setMoreOpen(false);
    play("bloom");
  };

  const visibleNodes = nodes.filter((n) => n.visible);
  const previewRect =
    drag?.kind === "create"
      ? {
          x: Math.min(drag.startW.x, drag.currentW.x),
          y: Math.min(drag.startW.y, drag.currentW.y),
          width: Math.abs(drag.currentW.x - drag.startW.x),
          height: Math.abs(drag.currentW.y - drag.startW.y),
          fill: drag.fill,
          type: drag.type,
        }
      : null;

  const viewportCursor = isPanGesture
    ? "cursor-grab active:cursor-grabbing"
    : tool === "frame" ||
        tool === "ellipse" ||
        tool === "text" ||
        tool === "pen" ||
        tool === "comment"
      ? "cursor-crosshair"
      : "cursor-default";

  return (
    <TooltipProvider delay={200}>
      <div
        ref={rootRef}
        data-studio-ready={ready}
        onDragOver={(e) => {
          if (ready && !interactingId && e.dataTransfer.types.includes("Files"))
            e.preventDefault();
        }}
        onDrop={(e) => {
          if (
            !ready ||
            interactingId ||
            !e.dataTransfer.types.includes("Files")
          )
            return;
          e.preventDefault();
          const point = boardRef.current?.screenToWorld(e.clientX, e.clientY);
          const files = Array.from(e.dataTransfer.files).filter((f) =>
            f.type.startsWith("image/"),
          );
          if (!files.length)
            setStorageNotice("Drop image files or SVG on the canvas.");
          files.forEach((file, index) => void placeImage(file, index, point));
        }}
        className="relative h-svh w-full overflow-hidden"
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          disabled={!ready}
          accept="image/*,.svg"
          onChange={handlePlaceImageFile}
          className="hidden"
        />

        <CanvasBoard
          initialX={80}
          initialY={80}
          initialZoom={0.6}
          panMode={tool === "hand"}
          shouldIgnoreInteraction={shouldIgnoreBoardInteraction}
          onReady={handleBoardReady}
          onCameraChange={setCamera}
          onSpacePanChange={setSpaceDown}
          onViewportMouseDown={onViewportMouseDown}
          className="h-svh w-full bg-background text-foreground"
          viewportClassName={viewportCursor}
          overlay={
            <>
              <ToolsPalette
                tool={tool}
                moreOpen={moreOpen}
                canDuplicate={!!selectedNode}
                hasShapes={activeDoc.shapes.some((s) => !s.locked)}
                onChangeTool={handleSelectTool}
                onDuplicate={() => {
                  duplicateSelected();
                  setMoreOpen(false);
                }}
                onFit={() => {
                  play("bloom");
                  fitNodes(nodes);
                  setMoreOpen(false);
                }}
                onZoom100={() => {
                  play("bloom");
                  zoomTo100();
                  setMoreOpen(false);
                }}
                onSaveCopy={() => void saveCopy()}
                onOpenFile={openFile}
                onRestore={canRestore ? () => void handleRestore() : undefined}
                onCopyContext={() => void handleCopyContext()}
                onClearShapes={handleClearShapes}
                onResetLayout={() => {
                  play("bloom");
                  handleResetLayout();
                  setMoreOpen(false);
                }}
                onResetWorkspace={() => {
                  play("bloom");
                  handleResetWorkspace();
                  setMoreOpen(false);
                }}
              />

              {storageNotice || copyNotice ? (
                <div
                  role="status"
                  className="surface-popover absolute top-16 left-1/2 z-30 flex max-w-md -translate-x-1/2 items-center gap-2.5 px-3 py-2 text-[12px] text-foreground"
                >
                  <span className="flex-1 leading-snug">
                    {storageNotice ?? copyNotice}
                  </span>
                  <button
                    type="button"
                    aria-label="Dismiss notice"
                    onClick={() =>
                      storageNotice
                        ? setStorageNotice(null)
                        : setCopyNotice(null)
                    }
                    className="pressable grid size-5 shrink-0 cursor-pointer place-items-center rounded text-muted-foreground hover:bg-[var(--surface-hover)] hover:text-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ) : null}

              <CollabBar
                workspaceStatus={
                  <>
                    <Link
                      className="chip whitespace-nowrap text-xs"
                      href={devl ? "/canvas" : "/canvas/devl"}
                    >
                      {devl ? "My canvas" : "Devl · 42"}
                    </Link>
                    {devl && (
                      <DevlPicker
                        id={
                          camera.zoom >= 0.32 &&
                          selectedNode?.kind === "artboard"
                            ? selectedNode.sourceId
                            : null
                        }
                        focus={(id) => {
                          setElementId(null);
                          setInteractingId(null);
                          focusNode(id);
                        }}
                      />
                    )}
                    {process.env.NODE_ENV === "development" && ready ? (
                      <AgentConnection
                        manifest={manifest}
                        doc={history.present}
                        selectedId={selectedId}
                        tab={inspectorTab}
                      />
                    ) : (
                      <span className="chip hidden lg:inline-flex">
                        Local workspace
                      </span>
                    )}
                  </>
                }
                rendererLabel={rendererLabel}
                canUndo={history.past.length > 0}
                canRedo={history.future.length > 0}
                showGrid={showGrid}
                showXray={showXray}
                openPinsCount={openPinsCount}
                reviewCopied={reviewCopied}
                shareCopied={shareCopied}
                onUndo={() => {
                  play("bloom");
                  navigateHistory("undo");
                }}
                onRedo={() => {
                  play("bloom");
                  navigateHistory("redo");
                }}
                onToggleGrid={() => {
                  play("bloom");
                  setShowGrid((prev) => !prev);
                }}
                onToggleXray={() => {
                  play("bloom");
                  setShowXray((prev) => !prev);
                }}
                onCopyReview={() => void handleCopyReviewPrompt()}
                onShare={() => void handleShare()}
              />

              <ZoomControls
                zoom={camera.zoom}
                onIn={() => boardRef.current?.zoomBy(0.1)}
                onOut={() => boardRef.current?.zoomBy(-0.1)}
                onFit={() => {
                  play("bloom");
                  fitNodes(nodes);
                }}
                onResetZoom={() => {
                  play("bloom");
                  zoomTo100();
                }}
                onFullscreen={onToggleFullscreen}
              />

              <StatusPill
                selected={selectedNode}
                interacting={interactingId !== null}
                tool={tool}
                total={nodes.length}
              />

              <InspectorPanel
                editingElements={editingElements}
                setElementPanel={setElementPanel}
                onEditElements={() => {
                  if (selectedId) toggleElements(selectedId);
                }}
                onBeginScrub={beginScrub}
                onEndScrub={endScrub}
                onCancelScrub={cancelScrub}
                tab={inspectorTab}
                onTabChange={(tab) => {
                  setElementId(null);
                  setInspectorTab(tab);
                }}
                node={selectedNode}
                nodes={nodes}
                flows={activeDoc.flows}
                screenSources={screenSources}
                selectedId={selectedId}
                interactingId={interactingId}
                onSelect={(id) => {
                  setElementId(null);
                  setSelectedId(id);
                  if (interactingId && interactingId !== id) {
                    setInteractingId(null);
                  }
                }}
                onFocusNode={focusNode}
                onToggleInteract={toggleInteract}
                onUpdateArtboard={handleUpdateArtboard}
                onUpdateShape={handleUpdateShape}
                onCreateMirror={handleCreateMirror}
                onToggleVisible={(id) => {
                  if (id === elementId) setElementId(null);
                  if (id === requestedLiveId) setInteractingId(null);
                  const target = nodes.find((n) => n.id === id);
                  if (!target) return;
                  if (target.kind === "artboard") {
                    handleUpdateArtboard(id, { visible: !target.visible });
                  } else {
                    handleUpdateShape(id, { visible: !target.visible });
                  }
                }}
                onToggleLocked={(id) => {
                  if (id === elementId) setElementId(null);
                  const target = nodes.find((n) => n.id === id);
                  if (!target) return;
                  if (target.kind === "artboard") {
                    handleUpdateArtboard(id, { locked: !target.locked });
                  } else {
                    handleUpdateShape(id, { locked: !target.locked });
                  }
                }}
                onDeleteNode={handleDeleteNode}
                onAddFlow={(fromId, toId, label) => {
                  commitDoc((doc, reserved) =>
                    addFlow(doc, { fromId, toId, label }, reserved),
                  );
                }}
                onRemoveFlow={(flowId) => {
                  commitDoc((doc) => removeFlow(doc, flowId));
                }}
                onResetLayout={handleResetLayout}
              />
            </>
          }
        >
          <PrototypeLayer
            nodes={visibleNodes}
            flows={activeDoc.flows}
            selectedId={selectedId}
            emphasize={inspectorTab === "prototype"}
            onSelectTarget={focusNode}
          />

          <GuidesLayer
            guides={snapGuides.guides}
            distances={snapGuides.distances}
            zoom={camera.zoom}
          />

          {visibleNodes.map((node) =>
            node.kind === "artboard" ? (
              <ArtboardFrame
                key={node.id}
                node={node}
                pins={activeDoc.pins.filter((p) => p.artboardId === node.id)}
                activePinId={activePinId}
                onFocusDemo={() => focusNode(node.id)}
                renderDemo={
                  devl &&
                  (node.id === selectedId ||
                    !!node.elements?.length ||
                    (camera.zoom >= 0.32 &&
                      node.x * camera.zoom + camera.x < viewport.width &&
                      (node.x + node.width) * camera.zoom + camera.x > 0 &&
                      node.y * camera.zoom + camera.y < viewport.height &&
                      (node.y + node.height) * camera.zoom + camera.y > 0))
                }
                isSelected={node.id === selectedId}
                isInteracting={node.id === interactingId}
                panning={isPanGesture}
                panel={
                  editingElements && node.id === elementId ? elementPanel : null
                }
                onToggleEdit={() => toggleElements(node.id)}
                onElements={(elements) =>
                  handleUpdateArtboard(node.id, { elements })
                }
                showGrid={showGrid}
                showXray={showXray}
                zoom={camera.zoom}
                tool={tool}
                onToggleInteract={toggleInteract}
                onPlacePin={handlePlacePin}
                onSelectPin={setActivePinId}
                onUpdatePin={(pinId, patch) =>
                  commitDoc((doc) => updateReviewPin(doc, pinId, patch))
                }
                onRemovePin={(pinId) =>
                  commitDoc((doc) => removeReviewPin(doc, pinId))
                }
                onResizeStart={(handle, e) => startResize(node, handle, e)}
              />
            ) : (
              <ShapeRender
                key={node.id}
                shape={node}
                isSelected={node.id === selectedId}
                isEditing={node.id === editingTextId}
                zoom={camera.zoom}
                tool={tool}
                onStartEditText={() => setEditingTextId(node.id)}
                onCommitText={(value) => {
                  handleUpdateShape(node.id, { text: value });
                  setEditingTextId(null);
                }}
                onResizeStart={(handle, e) => startResize(node, handle, e)}
              />
            ),
          )}

          {previewRect && previewRect.width > 0 && previewRect.height > 0 ? (
            <div
              className="pointer-events-none absolute"
              style={{
                left: previewRect.x,
                top: previewRect.y,
                width: previewRect.width,
                height: previewRect.height,
              }}
            >
              <div
                className={cn(
                  "size-full",
                  previewRect.type === "ellipse"
                    ? "rounded-full"
                    : "rounded-md",
                )}
                style={{
                  backgroundColor: previewRect.fill,
                  opacity: 0.6,
                }}
              />
              <div
                className="pointer-events-none absolute inset-0 border-2 border-dashed border-blue-500"
                style={{
                  borderRadius:
                    previewRect.type === "ellipse" ? "9999px" : "6px",
                }}
              />
            </div>
          ) : null}

          {drag?.kind === "draw" && drag.points.length >= 2 ? (
            <svg
              className="pointer-events-none absolute top-0 left-0 overflow-visible"
              width={1}
              height={1}
            >
              <path
                d={drag.points
                  .map(
                    (p, i) =>
                      `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
                  )
                  .join(" ")}
                fill="none"
                stroke={drag.fill}
                strokeWidth={4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : null}
        </CanvasBoard>
      </div>
    </TooltipProvider>
  );
}

function ShapeRender({
  shape,
  isSelected,
  isEditing,
  zoom,
  tool,
  onStartEditText,
  onCommitText,
  onResizeStart,
}: {
  shape: ShapeNode;
  isSelected: boolean;
  isEditing: boolean;
  zoom: number;
  tool: Tool;
  onStartEditText: () => void;
  onCommitText: (value: string) => void;
  onResizeStart: (handle: ResizeHandle, e: React.MouseEvent) => void;
}) {
  const cursor =
    shape.locked || tool !== "move" ? "cursor-default" : "cursor-move";
  return (
    <div
      data-node-id={shape.id}
      data-node-kind="shape"
      onDoubleClick={(e) => {
        if (shape.type === "text" && !shape.locked) {
          e.stopPropagation();
          onStartEditText();
        }
      }}
      className={cn("absolute", cursor)}
      style={{
        left: shape.x,
        top: shape.y,
        width: shape.width,
        height: shape.height,
        opacity: shape.opacity / 100,
      }}
    >
      {shape.type === "ellipse" ? (
        <div
          className="size-full rounded-full"
          style={{ backgroundColor: shape.fill }}
        />
      ) : shape.type === "image" && shape.imageSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={shape.imageSrc}
          alt={shape.name}
          draggable={false}
          className="size-full rounded-control object-contain"
        />
      ) : shape.type === "image" ? (
        <div className="flex size-full flex-col items-center justify-center gap-1 rounded-control border border-dashed border-border bg-muted/50 p-2 text-center text-[11px] text-muted-foreground">
          <ImageIcon className="size-4 opacity-60" />
          <span className="truncate max-w-full">{shape.name}</span>
        </div>
      ) : shape.type === "path" && shape.points ? (
        <svg
          viewBox={`0 0 ${Math.max(shape.width, 1)} ${Math.max(shape.height, 1)}`}
          className="size-full overflow-visible"
        >
          <path
            d={buildSvgPath(shape.points, shape.width, shape.height)}
            fill="none"
            stroke={shape.fill}
            strokeWidth={shape.strokeWidth ?? 4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : shape.type === "text" ? (
        isEditing ? (
          <textarea
            data-inline-editor
            autoFocus
            defaultValue={shape.text ?? "Text"}
            onBlur={(e) => onCommitText(e.target.value || "Text")}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
            className="size-full resize-none bg-transparent font-heading outline-none"
            style={{
              color: shape.fill,
              fontSize: Math.min(24, Math.max(16, shape.height * 0.5)),
              lineHeight: 1,
            }}
          />
        ) : (
          <div
            className="flex size-full items-center justify-start overflow-hidden font-heading whitespace-pre-wrap break-all"
            style={{
              color: shape.fill,
              fontSize: Math.min(24, Math.max(16, shape.height * 0.5)),
              lineHeight: 1,
            }}
          >
            {shape.text ?? "Text"}
          </div>
        )
      ) : (
        <div
          className="size-full rounded-md"
          style={{ backgroundColor: shape.fill }}
        />
      )}
      {isSelected ? (
        <SelectionFrame
          width={shape.width}
          height={shape.height}
          zoom={zoom}
          locked={shape.locked}
          onResizeStart={onResizeStart}
        />
      ) : null}
    </div>
  );
}

function ToolsPalette({
  tool,
  moreOpen,
  canDuplicate,
  hasShapes,
  onChangeTool,
  onDuplicate,
  onFit,
  onZoom100,
  onCopyContext,
  onSaveCopy,
  onOpenFile,
  onRestore,
  onClearShapes,
  onResetLayout,
  onResetWorkspace,
}: {
  tool: Tool;
  moreOpen: boolean;
  canDuplicate: boolean;
  hasShapes: boolean;
  onChangeTool: (t: Tool) => void;
  onDuplicate: () => void;
  onFit: () => void;
  onZoom100: () => void;
  onSaveCopy: () => void;
  onOpenFile: () => void;
  onRestore?: () => void;
  onCopyContext: () => void;
  onClearShapes: () => void;
  onResetLayout: () => void;
  onResetWorkspace: () => void;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="surface-floating absolute top-4 left-4 z-20 flex flex-col gap-0.5 rounded-bar p-1">
      {TOOLS.map((t) => {
        const Icon = t.icon;
        const isActive = t.id === "more" ? moreOpen : tool === t.id;
        return (
          <Tooltip key={t.id}>
            <TooltipTrigger
              aria-label={t.label}
              aria-pressed={isActive}
              onClick={() => onChangeTool(t.id)}
              className={cn(
                "pressable grid size-9 cursor-pointer place-items-center rounded-control transition-colors duration-150 ease-out motion-reduce:transition-none",
                isActive
                  ? "bg-background text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.08)]"
                  : "text-muted-foreground hover:bg-[var(--surface-hover)] hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
            </TooltipTrigger>
            <TooltipContent side="right">
              <span className="flex items-center gap-2">
                {t.label}
                {t.shortcut ? <span className="kbd">{t.shortcut}</span> : null}
              </span>
            </TooltipContent>
          </Tooltip>
        );
      })}

      <AnimatePresence>
        {moreOpen ? (
          <motion.div
            role="menu"
            aria-label="More canvas actions"
            initial={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, transform: "translateX(-4px) scale(0.97)" }
            }
            animate={{
              opacity: 1,
              transform: "translateX(0px) scale(1)",
              transition: { duration: DURATION.fast, ease: EASE_OUT },
            }}
            exit={
              shouldReduceMotion
                ? { opacity: 0, transition: { duration: DURATION.exit } }
                : {
                    opacity: 0,
                    transform: "translateX(-4px) scale(0.97)",
                    transition: { duration: DURATION.exit, ease: EASE_OUT },
                  }
            }
            className="surface-popover absolute bottom-0 left-full ml-2.5 w-56 max-h-[min(318px,90svh)] overflow-y-auto origin-bottom-left"
          >
            <button
              type="button"
              role="menuitem"
              onClick={onOpenFile}
              className="menu-item"
            >
              <span className="flex-1">Open canvas…</span>
              <span className="kbd">Ctrl O</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={onSaveCopy}
              className="menu-item"
            >
              <span className="flex-1">Save a copy</span>
              <span className="kbd">Ctrl S</span>
            </button>
            {onRestore && (
              <button
                type="button"
                role="menuitem"
                onClick={onRestore}
                className="menu-item"
              >
                Restore previous canvas
              </button>
            )}
            <Separator className="my-1 bg-border-subtle" />
            <button
              type="button"
              role="menuitem"
              onClick={onCopyContext}
              className="menu-item"
            >
              <Copy className="size-3.5 shrink-0" />
              <span className="flex-1">Copy agent context</span>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={!canDuplicate}
              onClick={onDuplicate}
              className="menu-item disabled:pointer-events-none disabled:opacity-40"
            >
              <Copy className="size-3.5 shrink-0" />
              <span className="flex-1">Duplicate selection</span>
              <span className="kbd">⌘D</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={onFit}
              className="menu-item"
            >
              <Maximize2 className="size-3.5 shrink-0" />
              <span className="flex-1">Fit all</span>
              <span className="kbd">⇧1</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={onZoom100}
              className="menu-item"
            >
              <Maximize className="size-3.5 shrink-0" />
              <span className="flex-1">Zoom to 100%</span>
              <span className="kbd">0</span>
            </button>
            <Separator className="my-1 bg-border-subtle" />
            <button
              type="button"
              role="menuitem"
              disabled={!hasShapes}
              onClick={onClearShapes}
              className="menu-item disabled:pointer-events-none disabled:opacity-40"
            >
              <X className="size-3.5 shrink-0" />
              Clear unlocked shapes
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={onResetLayout}
              className="menu-item"
            >
              <RotateCcw className="size-3.5 shrink-0" />
              Reset layout
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={onResetWorkspace}
              className="menu-item text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <X className="size-3.5 shrink-0" />
              Reset workspace (clear all)
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function CollabBar({
  workspaceStatus,
  rendererLabel,
  canUndo,
  canRedo,
  showGrid,
  showXray,
  openPinsCount,
  reviewCopied,
  shareCopied,
  onUndo,
  onRedo,
  onToggleGrid,
  onToggleXray,
  onCopyReview,
  onShare,
}: {
  workspaceStatus: React.ReactNode;
  rendererLabel: string;
  canUndo: boolean;
  canRedo: boolean;
  showGrid: boolean;
  showXray: boolean;
  openPinsCount: number;
  reviewCopied: boolean;
  shareCopied: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onToggleGrid: () => void;
  onToggleXray: () => void;
  onCopyReview: () => void;
  onShare: () => void;
}) {
  return (
    <div className="surface-floating absolute top-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-2 py-1">
      <Link
        href="/"
        aria-label="Back to Canvas UI home"
        className="pressable grid size-7 place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-[var(--surface-hover)] hover:text-foreground"
      >
        <Home className="size-3.5" />
      </Link>

      <Separator orientation="vertical" className="h-5 bg-border-subtle" />

      <Tooltip>
        <TooltipTrigger
          aria-label="Undo"
          disabled={!canUndo}
          onClick={onUndo}
          className="pressable grid size-7 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-[var(--surface-hover)] hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
        >
          <Undo className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent>
          <span className="flex items-center gap-2">
            Undo <span className="kbd">⌘Z</span>
          </span>
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          aria-label="Redo"
          disabled={!canRedo}
          onClick={onRedo}
          className="pressable grid size-7 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-[var(--surface-hover)] hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
        >
          <Redo className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent>
          <span className="flex items-center gap-2">
            Redo <span className="kbd">⌘⇧Z</span>
          </span>
        </TooltipContent>
      </Tooltip>

      <Separator orientation="vertical" className="h-5 bg-border-subtle" />

      <Tooltip>
        <TooltipTrigger
          aria-label="Toggle layout grid"
          aria-pressed={showGrid}
          onClick={onToggleGrid}
          className={cn(
            "pressable grid size-7 cursor-pointer place-items-center rounded-full transition-colors",
            showGrid
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:bg-[var(--surface-hover)] hover:text-foreground",
          )}
        >
          <LayoutGrid className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent>
          <span className="flex items-center gap-2">
            Layout grid <span className="kbd">G</span>
          </span>
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          aria-label="Toggle spacing X-Ray"
          aria-pressed={showXray}
          onClick={onToggleXray}
          className={cn(
            "pressable inline-flex h-7 cursor-pointer items-center rounded-full px-2 font-mono text-[10px] font-medium whitespace-nowrap transition-colors",
            showXray
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:bg-[var(--surface-hover)] hover:text-foreground",
          )}
        >
          X-Ray
        </TooltipTrigger>
        <TooltipContent>
          <span className="flex items-center gap-2">
            Spacing outlines <span className="kbd">X</span>
          </span>
        </TooltipContent>
      </Tooltip>

      {openPinsCount > 0 ? (
        <>
          <Separator orientation="vertical" className="h-5 bg-border-subtle" />
          <button
            type="button"
            onClick={onCopyReview}
            className="pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-blue-600 px-2.5 text-[11.5px] font-medium whitespace-nowrap text-white transition-opacity hover:opacity-90"
          >
            {reviewCopied ? (
              <Check className="size-3" />
            ) : (
              <Sparkles className="size-3" />
            )}
            {reviewCopied ? "Copied review" : `Review (${openPinsCount})`}
          </button>
        </>
      ) : null}

      <Separator orientation="vertical" className="h-5 bg-border-subtle" />

      {workspaceStatus}
      <span className="chip hidden h-6 font-mono text-[10px] lg:inline-flex">
        {rendererLabel}
      </span>

      <ThemeToggle />

      <Tooltip>
        <TooltipTrigger
          onClick={onShare}
          className="pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full bg-foreground px-3 text-[12px] font-medium text-background transition-opacity duration-150 hover:opacity-85"
        >
          {shareCopied ? (
            <Check className="size-3" />
          ) : (
            <Share2 className="size-3" />
          )}
          {shareCopied ? "Copied" : "Copy view link"}
        </TooltipTrigger>
        <TooltipContent>
          Copy focus and tab only. Workspace edits and images stay local.
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

function ZoomControls({
  zoom,
  onIn,
  onOut,
  onFit,
  onResetZoom,
  onFullscreen,
}: {
  zoom: number;
  onIn: () => void;
  onOut: () => void;
  onFit: () => void;
  onResetZoom: () => void;
  onFullscreen: () => void;
}) {
  return (
    <div className="surface-floating absolute top-4 right-4 z-20 flex items-center gap-0.5 rounded-full p-1">
      <Tooltip>
        <TooltipTrigger
          aria-label="Zoom out"
          onClick={onOut}
          className="pressable grid size-7 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-[var(--surface-hover)] hover:text-foreground"
        >
          <MinusIcon className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent>Zoom out</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          aria-label="Reset zoom to 100%"
          onClick={onResetZoom}
          className="pressable min-w-[44px] cursor-pointer rounded-full px-2 py-1 text-center font-mono text-[12px] text-foreground/85 tabular-nums transition-colors duration-150 hover:bg-[var(--surface-hover)]"
        >
          {Math.round(zoom * 100)}%
        </TooltipTrigger>
        <TooltipContent>
          <span className="flex items-center gap-2">
            Reset zoom <span className="kbd">0</span>
          </span>
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          aria-label="Zoom in"
          onClick={onIn}
          className="pressable grid size-7 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-[var(--surface-hover)] hover:text-foreground"
        >
          <PlusIcon className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent>Zoom in</TooltipContent>
      </Tooltip>
      <Separator orientation="vertical" className="mx-1 h-5 bg-border-subtle" />
      <Tooltip>
        <TooltipTrigger
          aria-label="Fit to screen"
          onClick={onFit}
          className="pressable grid size-7 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-[var(--surface-hover)] hover:text-foreground"
        >
          <Maximize2 className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent>
          <span className="flex items-center gap-2">
            Fit to screen <span className="kbd">⇧1</span>
          </span>
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          aria-label="Fullscreen"
          onClick={onFullscreen}
          className="pressable grid size-7 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-[var(--surface-hover)] hover:text-foreground"
        >
          <Maximize className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent>Fullscreen</TooltipContent>
      </Tooltip>
    </div>
  );
}

function StatusPill({
  selected,
  interacting,
  tool,
  total,
}: {
  selected: ResolvedCanvasNode<CanvasArtboardDefinition> | null;
  interacting: boolean;
  tool: Tool;
  total: number;
}) {
  return (
    <div className="surface-floating absolute bottom-4 left-1/2 z-20 max-w-[calc(100vw-24rem)] -translate-x-1/2 truncate rounded-full px-3 py-1.5 font-mono text-[10.5px] tracking-[0.14em] whitespace-nowrap text-muted-foreground uppercase">
      {tool === "comment"
        ? "Pin mode · click any artboard to leave a note"
        : interacting && selected
          ? `Live · ${selected.name} · Esc to exit`
          : selected
            ? `${selected.name} · ${Math.round(selected.width)} × ${Math.round(selected.height)}`
            : `${total} layer${total === 1 ? "" : "s"} · dbl-click to interact`}
    </div>
  );
}

export default CanvasToolsClient;
