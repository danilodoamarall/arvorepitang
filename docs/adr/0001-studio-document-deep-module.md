# ADR-0001: Deep `studio-document` Module & Container-Query Artboards

- **Status**: Accepted
- **Date**: 2026-12-15

## Context

In the initial `/canvas` implementation, Studio state transitions, 8-handle resize geometry, flow pruning, and export projection leaked across `canvas-tools-client.tsx`, `inspector-panel.tsx`, `prototype-layer.tsx`, and `studio-types.ts`. This caused conflicting resize minimums (`12px` vs `8px`), stale dimensions in `Inspect` codegen, dangling Prototype flows on delete, and Fast Refresh failing to surface newly added manifest artboards because `useState(createInitialNodes)` froze initial state. Meanwhile, artboards used viewport media queries instead of CSS Container Queries, so resizing an artboard did not trigger responsive layouts.

## Decision

1. Consolidate all Canvas Studio state, discriminated node/flow/pin/mirror commands, geometry/resize/snap math, Undo/Redo history, HMR-safe manifest merging, and live artboard export projection into one pure, dependency-free `src/components/canvas/studio-document.ts` module tested directly at its public interface using Node's built-in `node:test`.
2. Isolate manifest definitions from persisted user overrides (`artboardOverrides`, `mirrors`, `shapes`, `flows`, `pins`) so adding or editing screens in `src/canvas-screens/manifest.ts` reflects immediately via Fast Refresh without losing layout or tuned Effect props.
3. Mark every Artboard surface with CSS Container Queries (`@container`) and per-artboard theme scoping (`light` / `dark`) so responsive mirrors and side-by-side Light/Dark comparisons work without iframes.

## Consequences

- Every Studio invariant has a single locality and an in-process test surface.
- UI modules (`canvas-tools-client.tsx`, `inspector-panel.tsx`, `artboard-frame.tsx`, `prototype-layer.tsx`) become thin adapters over `studio-document.ts`.
- Screens authored under `src/canvas-screens/screens/` should prefer `@sm:`/`@md:`/`@lg:` container breakpoints over viewport `sm:`/`md:`/`lg:` breakpoints.
