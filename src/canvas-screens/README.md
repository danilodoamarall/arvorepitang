# Canvas Screens Registry (`src/canvas-screens/`)

Every screen rendered as a live Artboard on `/canvas` lives here.

1. Create `src/canvas-screens/screens/<slug>.tsx` (`"use client"` when interactive).
   - Use Tailwind CSS v4 tokens (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`) so Light & Dark themes stay cohesive.
   - Use any Canvas UI live effect from `@/components/docs/live/<Base>` (automatically switches WebGL / WebGPU via `useLiveRenderer()`).
2. Register the artboard in `src/canvas-screens/manifest.ts` inside `CANVAS_ARTBOARDS` (and optionally connect screens in `CANVAS_FLOWS`).
   - Use `placeNextArtboard()` to place new screens cleanly to the right without overlapping existing artboards.
   - Set `usesEffects` for any Canvas UI components embedded inside the screen so the **Inspect** tab generates `shadcn` install commands across all 6 frameworks.
3. Save the screen and check it in `/canvas`. Fast Refresh may reload the page when the module's exports change.

## Dialogs and overlays

Screens share the Studio document. In design mode the screen contents are inert. Double-click the Artboard or use **Interact** to enable pointer and keyboard input. Review Pins and the Artboard header stay available in both modes.

Use `ArtboardDialog` for a modal. It renders only in Live, scales with its Artboard, inherits the local theme and keeps background controls in that screen inert. Tab cycles inside the dialog. Escape closes it and returns focus to its opener. A second Escape exits Live. Studio controls remain accessible.

```tsx
"use client";

import { useState } from "react";
import { ArtboardDialog } from "@/components/canvas/artboard-portal";

export function DetailsScreen() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Details</button>
      <ArtboardDialog open={open} title="Details" onClose={() => setOpen(false)}>
        <p>Only this Artboard is covered.</p>
      </ArtboardDialog>
    </>
  );
}
```

For non-modal content, import `ArtboardPortal` from the same module and position the children relative to the Artboard. A standalone exported screen uses the page body when there is no `ArtboardSurface` provider.

Avoid `Dialog.Portal`, direct `createPortal`, native `showModal()` and controls that open a global portal or lock the document. A custom container alone cannot prevent a modal manager from hiding the Studio. Replace the entire modal with `ArtboardDialog`. Use an inline native select or a local overlay for menus.

MCP and the development and build commands check common direct uses. When editing a screen in a running dev server, an incompatible screen displays the file, line and suggested replacement. Fix the source and save again. Run `node --experimental-strip-types scripts/canvas-portal-policy.mts` to check screens and kits directly. The check cannot inspect arbitrary third-party behavior or dynamic code. Only load trusted screens and review any indirect overlay dependencies.
