# Canvas UI Domain Glossary

Canonical terms used across `src/lib/`, `src/canvas-screens/`, `src/components/canvas/`, and tests.

- **Effect**: One of the 40 GPU/canvas visual treatments in Canvas UI (e.g., `Liquid`, `Glass`, `ChromeObject`), identified by its kebab-case `slug` and PascalCase `base`.
- **Renderer**: The active GPU backend (`webgl` for raw WebGL2/GLSL, or `webgpu` for WGSL via `vgpu`).
- **Artboard**: A positioned viewport frame on the infinite Canvas Studio rendering a live screen from `src/canvas-screens/manifest.ts`, optionally wrapped in an Effect and optionally overriding theme (`inherit` | `light` | `dark`).
- **Mirror**: A linked Artboard instance referencing an existing manifest screen (`sourceArtboardId`) at an independent viewport preset or theme (e.g., Mobile Mirror, Dark Mirror).
- **Shape**: A user-drawn geometric, text, image, or freehand vector stroke node on the Canvas Studio.
- **Studio Document**: The pure state, transition, geometry, snap, flow-routing, and export-projection module (`src/components/canvas/studio-document.ts`) owning all Canvas Studio invariants.
- **Flow**: A directed Prototype transition connecting one Artboard to another with an optional trigger label.
- **Review Pin**: A numbered annotation anchored in normalized `(rx, ry)` coordinates relative to a target Artboard, exportable as a structured agent review prompt.
- **Camera**: The viewport transform (`x`, `y`, `zoom`) owned by `CanvasBoardVanilla`.
