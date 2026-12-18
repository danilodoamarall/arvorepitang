<script lang="ts">
  import { onMount } from "svelte";

  import {
    createTopographicObject,
    type TopographicObjectInstance,
    type TopographicObjectOptions,
  } from "./TopographicObjectVanilla";

  interface Props extends TopographicObjectOptions {
    class?: string;
  }

  let { class: className = "", ...options }: Props = $props();

  let canvasEl = $state<HTMLCanvasElement>()!;
  let instance = $state.raw<TopographicObjectInstance | null>(null);

  onMount(() => {
    instance = createTopographicObject({ canvas: canvasEl }, options);
    return () => {
      instance?.destroy();
      instance = null;
    };
  });

  $effect(() => {
    const next = { ...options };
    instance?.setOptions(next);
  });
</script>

<div class={className} style="position: relative;">
  <canvas
    bind:this={canvasEl}
    style="position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none;"
  ></canvas>
</div>
