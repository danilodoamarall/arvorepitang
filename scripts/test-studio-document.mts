import assert from "node:assert/strict";
import test from "node:test";

import {
  addShape,
  allocateStudioId,
  collectHistoryIds,
  deserializeDocumentWithStatus,
  reconcileManifestIds,
  resetCanvasLayout,
  serializeDocument,
  updateShape,
  collectReferencedAssets,
  findOrphanedAssets,
  hydrateHistoryAssets,
  projectStudioContext,
  type ShapeNode,
  duplicateStudioNode,
  createEmptyDocument,
  createMirror,
  deleteNode,
  projectArtboardForExport,
  resizeNodeRect,
  resolveStudioNodes,
  updateArtboard,
  addReviewPin,
  buildReviewPrompt,
  computeSnap,
  createStudioHistory,
  commitHistory,
  undoHistory,
  redoHistory,
  type ArtboardSpec,
} from "../src/components/canvas/studio-document.ts";

const HERO_SPEC: ArtboardSpec = {
  id: "hero-studio",
  name: "Hero Studio",
  description: "Desktop landing hero",
  device: "desktop",
  x: 40,
  y: 40,
  width: 1080,
  height: 680,
  usesEffects: ["chrome-object"],
};

const AUTH_SPEC: ArtboardSpec = {
  id: "auth-glass",
  name: "Auth Mobile",
  device: "mobile",
  x: 1220,
  y: 40,
  width: 390,
  height: 780,
  effect: { slug: "glass", props: { ior: 1.5 } },
  usesEffects: ["glass"],
};

test("HMR manifest additions appear automatically without losing user overrides", () => {
  let doc = createEmptyDocument([
    { id: "f1", fromId: "hero-studio", toId: "auth-glass", label: "Start" },
  ]);
  doc = updateArtboard(doc, "hero-studio", {
    x: 200,
    width: 960,
    effectSlug: "liquid",
  });

  const NEW_SPEC: ArtboardSpec = {
    id: "pricing",
    name: "Pricing",
    device: "desktop",
    x: 1700,
    y: 40,
    width: 1080,
    height: 680,
  };

  const nodes = resolveStudioNodes([HERO_SPEC, AUTH_SPEC, NEW_SPEC], doc);
  assert.equal(nodes.length, 3);
  const hero = nodes.find((n) => n.id === "hero-studio");
  const pricing = nodes.find((n) => n.id === "pricing");
  assert.equal(hero?.kind, "artboard");
  assert.equal(hero?.x, 200);
  assert.equal(hero?.width, 960);
  assert.equal(
    hero?.kind === "artboard" ? hero.effectSlug : undefined,
    "liquid",
  );
  assert.equal(pricing?.name, "Pricing");
});

test("export projection reflects live resized dimensions, device preset, and tuned effect props", () => {
  let doc = createEmptyDocument([]);
  doc = updateArtboard(doc, "hero-studio", {
    device: "mobile",
    width: 390,
    height: 780,
    effectSlug: "glass",
    effectProps: { ior: 1.8, blur: 1.2 },
  });
  const [hero] = resolveStudioNodes([HERO_SPEC], doc);
  assert.equal(hero?.kind, "artboard");
  if (hero?.kind === "artboard") {
    const projected = projectArtboardForExport(hero);
    assert.equal(projected.width, 390);
    assert.equal(projected.height, 780);
    assert.equal(projected.device, "mobile");
    assert.equal(projected.effectSlug, "glass");
    assert.deepEqual(projected.effectProps, { ior: 1.8, blur: 1.2 });
    assert.equal(projected.sourceId, "hero-studio");
  }
});

test("8-handle resize enforces canonical min-size and anchors opposite edges on nw drag", () => {
  const artboardClamped = resizeNodeRect(
    { x: 100, y: 100, width: 400, height: 300 },
    "nw",
    300,
    250,
    "artboard",
  );
  assert.deepEqual(artboardClamped, {
    x: 260,
    y: 220,
    width: 240,
    height: 180,
  });

  const shapeClamped = resizeNodeRect(
    { x: 50, y: 50, width: 40, height: 40 },
    "se",
    -35,
    -35,
    "shape",
  );
  assert.deepEqual(shapeClamped, {
    x: 50,
    y: 50,
    width: 12,
    height: 12,
  });
});

test("deleting a node prunes dangling prototype flows and returns blob URLs to revoke", () => {
  const initial = {
    ...createEmptyDocument([
      { id: "f1", fromId: "hero-studio", toId: "mirror-1", label: "Open" },
      { id: "f2", fromId: "mirror-1", toId: "auth-glass", label: "Next" },
      { id: "f3", fromId: "hero-studio", toId: "auth-glass", label: "Direct" },
    ]),
    mirrors: [
      {
        id: "mirror-1",
        sourceId: "hero-studio",
        name: "Hero Studio · Mobile",
        device: "mobile" as const,
        x: 1680,
        y: 40,
        width: 390,
        height: 780,
        themeOverride: "inherit" as const,
      },
    ],
    shapes: [
      {
        kind: "shape" as const,
        id: "img-1",
        type: "image" as const,
        x: 10,
        y: 10,
        width: 100,
        height: 100,
        fill: "#fff",
        opacity: 100,
        visible: true,
        locked: false,
        imageSrc: "blob:http://localhost:3000/abc",
        name: "Logo",
      },
    ],
  };

  const afterMirror = deleteNode(initial, "mirror-1");
  assert.equal(afterMirror.doc.mirrors.length, 0);
  assert.deepEqual(
    afterMirror.doc.flows.map((f) => f.id),
    ["f3"],
  );

  const afterImage = deleteNode(afterMirror.doc, "img-1");
  assert.equal(afterImage.doc.shapes.length, 0);
  assert.deepEqual(afterImage.revokedUrls, ["blob:http://localhost:3000/abc"]);
});

test("undo and redo restore previous document states and clear redo on new commit", () => {
  const base = createEmptyDocument([]);
  let history = createStudioHistory(base);
  const step1 = updateArtboard(base, "hero-studio", { x: 120 });
  history = commitHistory(history, step1);
  const step2 = updateArtboard(step1, "hero-studio", { x: 240 });
  history = commitHistory(history, step2);

  history = undoHistory(history);
  assert.equal(history.present.artboardOverrides["hero-studio"]?.x, 120);

  history = redoHistory(history);
  assert.equal(history.present.artboardOverrides["hero-studio"]?.x, 240);

  history = undoHistory(history);
  history = commitHistory(
    history,
    updateArtboard(history.present, "hero-studio", { x: 500 }),
  );
  assert.equal(history.future.length, 0);
  assert.equal(history.present.artboardOverrides["hero-studio"]?.x, 500);
});

test("snap aligns moving node to peer edges and emits distance guide", () => {
  const peer = { id: "a", x: 40, y: 40, width: 400, height: 300 };
  const moving = { x: 520, y: 44, width: 200, height: 300 };
  const result = computeSnap(moving, [peer], 1);
  assert.equal(result.y, 40);
  assert.equal(
    result.guides.some((g) => g.axis === "y" && g.position === 40),
    true,
  );
  assert.equal(
    result.distances.some((d) => d.pixels === 80),
    true,
  );
});

test("mirrors and review pins produce a structured agent review prompt", () => {
  let doc = createEmptyDocument([]);
  const nodesBefore = resolveStudioNodes([HERO_SPEC], doc);
  const created = createMirror(doc, HERO_SPEC, "dark", nodesBefore);
  doc = created.doc;
  assert.equal(created.mirror.themeOverride, "dark");
  assert.equal(created.mirror.x, 1220);

  doc = addReviewPin(doc, {
    id: "pin-1",
    artboardId: "hero-studio",
    rx: 0.25,
    ry: 0.4,
    note: "Increase CTA contrast in dark mode",
  });
  const nodesAfter = resolveStudioNodes([HERO_SPEC], doc);
  const prompt = buildReviewPrompt(nodesAfter, doc.pins);
  assert.match(prompt, /src\/canvas-screens\/screens\/hero-studio\.tsx/);
  assert.match(prompt, /Increase CTA contrast in dark mode/);
  assert.match(prompt, /25%, 40%/);
});

test("dark-first artboard honors defaultTheme and spawns same-row Light and Mobile mirrors", () => {
  const DARK_SHELL: ArtboardSpec = {
    id: "app-shell",
    name: "Casca de aplicação",
    device: "desktop",
    x: 40,
    y: 920,
    width: 1280,
    height: 800,
    defaultTheme: "dark",
  };
  let doc = createEmptyDocument([]);
  const initialNodes = resolveStudioNodes([HERO_SPEC, DARK_SHELL], doc);
  const shellNode = initialNodes.find((n) => n.id === "app-shell");
  assert.equal(
    shellNode?.kind === "artboard" ? shellNode.themeOverride : undefined,
    "dark",
  );

  const light = createMirror(doc, DARK_SHELL, "light", initialNodes);
  doc = light.doc;
  assert.equal(light.mirror.themeOverride, "light");
  assert.equal(light.mirror.x, 1420);
  assert.equal(light.mirror.y, 920);

  const withLight = resolveStudioNodes([HERO_SPEC, DARK_SHELL], doc);
  const mobile = createMirror(doc, DARK_SHELL, "mobile", withLight);
  assert.equal(mobile.mirror.themeOverride, "dark");
  assert.equal(mobile.mirror.width, 390);
  assert.equal(mobile.mirror.x, 2800);
});

const frame: ShapeNode = {
  kind: "shape",
  id: "rectangle-1",
  name: "Frame",
  type: "rectangle",
  x: 12,
  y: 33,
  width: 50,
  height: 50,
  locked: false,
  visible: true,
  fill: "#111",
  opacity: 100,
};

test("F01 HMR reserves manifest IDs and remaps collisions without losing Mirror relationships", () => {
  const manifest = [HERO_SPEC, { ...AUTH_SPEC, id: frame.id }];
  const base = addShape(createEmptyDocument(), frame);
  const { doc, mirror } = createMirror(base, HERO_SPEC, "dark", []);
  const pinned = addReviewPin(doc, {
    id: "note",
    artboardId: mirror.id,
    rx: 0.1,
    ry: 0.2,
    note: "Test",
  });
  const next = [...manifest, { ...AUTH_SPEC, id: mirror.id }];
  const history = reconcileManifestIds(
    commitHistory(createStudioHistory(base), pinned),
    next,
  );
  const nodes = resolveStudioNodes(next, history.present);
  assert.equal(new Set(nodes.map((n) => n.id)).size, nodes.length);
  assert.equal(
    history.present.pins[0].artboardId,
    history.present.mirrors[0].id,
  );
  assert.equal(history.present.shapes[0].id, history.past[0].shapes[0].id);
  assert.equal(history.present.shapes[0].x, 12);
  const empty = createEmptyDocument();
  assert.notEqual(
    allocateStudioId(
      empty,
      "rectangle",
      collectHistoryIds(createStudioHistory(empty), manifest),
    ).id,
    frame.id,
  );
  assert.equal(reconcileManifestIds(history, next), history);
});

test("F15 future documents are not downgraded and corrupt input is isolated", () => {
  assert.equal(
    deserializeDocumentWithStatus('{"version":3,"newField":true}', []).status,
    "incompatible",
  );
  assert.equal(deserializeDocumentWithStatus("{", []).status, "corrupted");
  const parsed = deserializeDocumentWithStatus(
    JSON.stringify({
      shapes: [null, frame],
      mirrors: [null],
      pins: [null],
      flows: [null],
    }),
    [],
  );
  assert.equal(parsed.status, "recovered");
  assert.equal(parsed.doc.shapes[0].id, frame.id);
});

test("F04 normalize inherited props with manifest context, never inherit a different effect's props", () => {
  const raw = JSON.stringify({
    artboardOverrides: { "auth-glass": { effectProps: { old: true } } },
  });
  const { doc } = deserializeDocumentWithStatus(
    raw,
    [],
    (slug) => (slug === "glass" ? { blur: 1 } : {}),
    [AUTH_SPEC],
  );
  assert.deepEqual(doc.artboardOverrides["auth-glass"].effectProps, {
    blur: 1,
  });
  const changed = updateArtboard(doc, AUTH_SPEC.id, {
    effectSlug: "ripple",
    effectProps: {},
  });
  const restored = deserializeDocumentWithStatus(
    serializeDocument(changed),
    [],
    () => undefined,
    [AUTH_SPEC],
  );
  assert.deepEqual(
    restored.doc.artboardOverrides[AUTH_SPEC.id].effectProps,
    {},
  );
  const [node] = resolveStudioNodes(
    [AUTH_SPEC],
    updateArtboard(createEmptyDocument(), AUTH_SPEC.id, {
      effectSlug: "ripple",
    }),
  );
  assert.equal(node.kind === "artboard" && node.effectProps, undefined);
});

test("W08 Lock guards geometry, reset and deletion until explicitly unlocked", () => {
  const doc = updateArtboard(
    addShape(createEmptyDocument(), { ...frame, locked: true }),
    HERO_SPEC.id,
    { locked: true, width: 570 },
  );
  assert.equal(
    updateArtboard(doc, HERO_SPEC.id, { width: 380, device: "mobile" }),
    doc,
  );
  assert.equal(updateShape(doc, frame.id, { x: 123 }), doc);
  assert.equal(deleteNode(doc, frame.id).doc, doc);
  assert.equal(
    resetCanvasLayout(doc, [HERO_SPEC]).artboardOverrides[HERO_SPEC.id].width,
    570,
  );
  const unlocked = updateArtboard(doc, HERO_SPEC.id, { locked: false });
  assert.equal(
    updateArtboard(unlocked, HERO_SPEC.id, { width: 500 }).artboardOverrides[
      HERO_SPEC.id
    ].width,
    500,
  );
});

test("Missing Artboards keep review notes without inventing a source file", () => {
  const prompt = buildReviewPrompt(
    [],
    [
      {
        id: "a",
        artboardId: "missing",
        rx: 0,
        ry: 0,
        note: "Keep me",
        resolved: false,
      },
    ],
  );
  assert.match(prompt, /Keep me/);
  assert.doesNotMatch(prompt, /missing\.tsx/);
});

test("F01 allocation keeps the middle deletion, reload, and Redo branches distinct", () => {
  const one = createMirror(createEmptyDocument(), HERO_SPEC, "dark", []);
  const two = createMirror(one.doc, HERO_SPEC, "dark", []);
  const three = createMirror(two.doc, HERO_SPEC, "dark", []);
  const restored = deserializeDocumentWithStatus(
    serializeDocument(deleteNode(three.doc, two.mirror.id).doc),
    [],
    undefined,
    [HERO_SPEC],
  );
  const fourth = createMirror(restored.doc, HERO_SPEC, "dark", []);
  const ids = [one, two, three, fourth].map((r) => r.mirror.id);
  assert.equal(new Set(ids).size, 4);
  const undo = undoHistory(
    commitHistory(createStudioHistory(restored.doc), fourth.doc),
  );
  const fork = createMirror(
    undo.present,
    HERO_SPEC,
    "dark",
    [],
    100,
    collectHistoryIds(undo),
  );
  assert.ok(!ids.includes(fork.mirror.id));
  assert.equal(redoHistory(undo).present, fourth.doc);
});

test("F02 F03 asset lifetime follows every reference in past, present and future", () => {
  const image = {
    ...frame,
    type: "image" as const,
    assetId: "asset-1",
    imageSrc: "blob:temporary",
  };
  const original = addShape(createEmptyDocument(), image);
  const duplicate = addShape(original, { ...image, id: "" });
  const next = deleteNode(duplicate, image.id).doc;
  const history = undoHistory(
    commitHistory(createStudioHistory(createEmptyDocument()), next),
  );
  const loaded = hydrateHistoryAssets(
    history,
    new Map([["asset-1", "blob:hydrated"]]),
  );
  assert.equal(redoHistory(loaded).present.shapes[0].imageSrc, "blob:hydrated");
  assert.deepEqual([...collectReferencedAssets(loaded).assetIds], ["asset-1"]);
  assert.deepEqual(
    findOrphanedAssets(loaded, redoHistory(loaded)).assetIds,
    [],
  );
  const branched = commitHistory(loaded, addShape(loaded.present, frame));
  assert.deepEqual(findOrphanedAssets(loaded, branched), {
    assetIds: ["asset-1"],
    blobUrls: ["blob:hydrated"],
  });
  assert.doesNotMatch(serializeDocument(duplicate), /blob:/);
});

test("F12 F13 reversible layout reset preserves the resolved Mirror, tuning, theme and review", () => {
  const manifest = [HERO_SPEC, AUTH_SPEC];
  const doc = updateArtboard(
    addShape(
      createEmptyDocument([
        { id: "route", fromId: HERO_SPEC.id, toId: AUTH_SPEC.id },
      ]),
      frame,
    ),
    HERO_SPEC.id,
    {
      x: 200,
      y: 330,
      width: 998,
      height: 700,
      device: "tablet",
      themeOverride: "light",
      effectSlug: "glass",
      effectProps: { ior: 1.7 },
    },
  );
  const nodes = resolveStudioNodes(manifest, doc);
  const hero = nodes[0];
  assert.ok(hero.kind === "artboard");
  const { mirror, doc: pair } = createMirror(doc, hero, "dark", nodes);
  assert.deepEqual(
    [
      mirror.width,
      mirror.height,
      mirror.device,
      mirror.effectSlug,
      mirror.effectProps,
      mirror.themeOverride,
    ],
    [998, 700, "tablet", "glass", { ior: 1.7 }, "dark"],
  );
  const before = addReviewPin(pair, {
    artboardId: mirror.id,
    rx: 0.4,
    ry: 0.75,
    note: "Contrast",
  });
  const reset = resetCanvasLayout(before, manifest);
  for (const key of ["pins", "flows", "shapes"])
    assert.deepEqual(Reflect.get(reset, key), Reflect.get(before, key));
  assert.equal(reset.mirrors[0].id, mirror.id);
  assert.equal(reset.mirrors[0].y, HERO_SPEC.y);
  assert.deepEqual(reset.artboardOverrides[HERO_SPEC.id], {
    themeOverride: "light",
    effectSlug: "glass",
    effectProps: { ior: 1.7 },
  });
  assert.equal(
    undoHistory(commitHistory(createStudioHistory(before), reset)).present,
    before,
  );
});

test("F14 equal-size adjacency respects the pixel threshold in all four directions", () => {
  const peer = { ...frame, x: 100, y: 100, width: 80, height: 60 };
  for (const zoom of [0.4, 1, 2, 3]) {
    for (const [x, y] of [
      [20, 100],
      [180, 100],
      [100, 40],
      [100, 160],
    ]) {
      const snap = computeSnap({ ...peer, x: x + 1, y: y + 1 }, [peer], zoom);
      assert.deepEqual([snap.x, snap.y], [x, y]);
    }
    const x = 180 + 7.2 / zoom;
    assert.equal(computeSnap({ ...peer, x }, [peer], zoom).x, x);
  }
});

test("Handoff projects resolved local state without source code, images or ephemeral URLs", () => {
  const doc = addShape(createEmptyDocument(), {
    ...frame,
    type: "image",
    imageSrc: "blob:private",
    assetId: "asset-private",
  });
  const nodes = resolveStudioNodes(
    [{ ...AUTH_SPEC, snippets: { react: "secret-source" } }],
    doc,
  );
  const info = projectStudioContext(nodes, doc, frame.id, "inspect");
  assert.equal(info.selectedId, frame.id);
  assert.doesNotMatch(
    JSON.stringify(info),
    /private|secret-source|imageSrc|assetId/,
  );
  assert.equal(
    projectStudioContext(nodes, doc, "removed", "design").selectedId,
    null,
  );
});

test("A linked duplicate keeps edited dimensions and appearance with independent undoable geometry", () => {
  const original = updateArtboard(createEmptyDocument(), HERO_SPEC.id, {
    width: 620,
    height: 812,
    locked: true,
    opacity: 65,
    themeOverride: "dark",
  });
  const nodes = resolveStudioNodes([HERO_SPEC], original);
  const first = duplicateStudioNode(
    original,
    nodes[0],
    nodes,
    collectHistoryIds(createStudioHistory(original), [HERO_SPEC]),
  );
  const source = resolveStudioNodes([HERO_SPEC], first.doc)[1];
  assert.ok(source.kind === "artboard");
  assert.equal(source.id, first.id);
  assert.deepEqual(
    [
      source.sourceId,
      source.width,
      source.height,
      source.locked,
      source.opacity,
      source.themeOverride,
    ],
    [HERO_SPEC.id, 620, 812, false, 65, "dark"],
  );
  assert.ok(source.x >= nodes[0].x + 620);
  const edited = updateArtboard(first.doc, source.id, { width: 800 });
  assert.equal(resolveStudioNodes([HERO_SPEC], edited)[0].width, 620);
  assert.equal(
    undoHistory(commitHistory(createStudioHistory(original), first.doc))
      .present,
    original,
  );
  const shape = duplicateStudioNode(
    addShape(original, frame),
    frame,
    nodes,
    new Set(),
  );
  assert.notEqual(shape.id, frame.id);
  assert.equal(shape.doc.shapes.length, 2);
});

test("Element overrides survive layout reset and file round trips, remain independent and respect locks", () => {
  const manifest = [HERO_SPEC];
  const elements = [
    {
      path: "0.1",
      fingerprint: "abc",
      text: "Revised",
      x: -10,
      color: "#ff12bc",
    },
  ];
  const doc = updateArtboard(createEmptyDocument(), HERO_SPEC.id, { elements });
  const nodes = resolveStudioNodes(manifest, doc);
  const copy = duplicateStudioNode(doc, nodes[0], nodes, new Set());
  const restored = deserializeDocumentWithStatus(
    serializeDocument(resetCanvasLayout(copy.doc, manifest)),
    [],
  ).doc;
  assert.deepEqual(restored.mirrors[0].elements, elements);
  const changed = updateArtboard(restored, copy.id, { elements: [] });
  assert.deepEqual(changed.artboardOverrides[HERO_SPEC.id].elements, elements);
  assert.deepEqual(changed.mirrors[0].elements, []);
  const locked = updateArtboard(changed, HERO_SPEC.id, { locked: true });
  assert.equal(updateArtboard(locked, HERO_SPEC.id, { elements: [] }), locked);
});

test("Element imports accept only bounded values, numeric paths and plain colors", () => {
  const doc = createEmptyDocument();
  const good = { path: "0.2", fingerprint: "b4", text: "plain" };
  const raw = {
    ...doc,
    artboardOverrides: {
      [HERO_SPEC.id]: {
        elements: [
          {
            ...good,
            width: 1e15,
            background: "url(external)",
            style: "position:fixed",
            color: "#123123",
            align: "invalid",
          },
          { ...good, text: "duplicate" },
          { ...good, path: "body" },
          { ...good, path: "0.1", fingerprint: [] },
        ],
      },
    },
  };
  const { doc: restored } = deserializeDocumentWithStatus(
    JSON.stringify(raw),
    [],
  );
  assert.deepEqual(restored.artboardOverrides[HERO_SPEC.id].elements, [
    { ...good, color: "#123123" },
  ]);
});
