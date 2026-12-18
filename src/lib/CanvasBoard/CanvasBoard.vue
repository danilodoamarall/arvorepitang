<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";

import {
  createCanvasBoard,
  type CanvasBoardInstance,
  type CanvasBoardOptions,
} from "./CanvasBoardVanilla";

const props = withDefaults(defineProps<CanvasBoardOptions>(), {
  panMode: undefined,
});

const emit = defineEmits<{
  ready: [instance: CanvasBoardInstance | null];
}>();

const viewportEl = ref<HTMLDivElement | null>(null);
const worldEl = ref<HTMLDivElement | null>(null);
const gridEl = ref<HTMLDivElement | null>(null);

let instance: CanvasBoardInstance | null = null;

onMounted(() => {
  if (!viewportEl.value || !worldEl.value) return;
  instance = createCanvasBoard(
    {
      viewport: viewportEl.value,
      world: worldEl.value,
      grid: gridEl.value,
    },
    props,
  );
  emit("ready", instance);
});

onBeforeUnmount(() => {
  instance?.destroy();
  instance = null;
  emit("ready", null);
});

watch(
  () => ({ ...props }),
  (next) => instance?.setOptions(next),
  { deep: true },
);
</script>

<template>
  <div style="position: relative; overflow: hidden; user-select: none">
    <div
      ref="gridEl"
      aria-hidden="true"
      style="
        position: absolute;
        inset: 0;
        pointer-events: none;
        background-image: radial-gradient(
          color-mix(in oklab, var(--color-foreground, currentColor) 18%, transparent) 1px,
          transparent 1px
        );
      "
    />
    <div ref="viewportEl" style="position: absolute; inset: 0">
      <div ref="worldEl" style="position: absolute; top: 0; left: 0">
        <slot />
      </div>
    </div>
    <slot name="overlay" />
  </div>
</template>
