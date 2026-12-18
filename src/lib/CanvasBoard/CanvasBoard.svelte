<script lang="ts">
  import { onMount } from "svelte";

  import {
    createCanvasBoard,
    type CanvasBoardInstance,
    type CanvasBoardOptions,
  } from "./CanvasBoardVanilla";

  interface Props extends CanvasBoardOptions {
    class?: string;
    children?: import("svelte").Snippet;
    overlay?: import("svelte").Snippet;
    onReady?: (instance: CanvasBoardInstance | null) => void;
  }

  let {
    class: className = "",
    children,
    overlay,
    onReady,
    ...options
  }: Props = $props();

  let viewportEl = $state<HTMLDivElement>()!;
  let worldEl = $state<HTMLDivElement>()!;
  let gridEl = $state<HTMLDivElement>()!;
  let instance = $state.raw<CanvasBoardInstance | null>(null);

  onMount(() => {
    if (!viewportEl || !worldEl) return;
    instance = createCanvasBoard(
      { viewport: viewportEl, world: worldEl, grid: gridEl },
      options,
    );
    onReady?.(instance);
    return () => {
      instance?.destroy();
      instance = null;
      onReady?.(null);
    };
  });

  $effect(() => {
    const next = { ...options };
    instance?.setOptions(next);
  });
</script>

<div
  class={className}
  style="position: relative; overflow: hidden; user-select: none;"
>
  <div
    bind:this={gridEl}
    aria-hidden="true"
    style="position: absolute; inset: 0; pointer-events: none; background-image: radial-gradient(color-mix(in oklab, var(--color-foreground, currentColor) 18%, transparent) 1px, transparent 1px);"
  ></div>
  <div bind:this={viewportEl} style="position: absolute; inset: 0;">
    <div bind:this={worldEl} style="position: absolute; top: 0; left: 0;">
      {@render children?.()}
    </div>
  </div>
  {@render overlay?.()}
</div>
