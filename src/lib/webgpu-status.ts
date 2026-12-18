// All preview surfaces in one page use the same renderer. Once device or
// pipeline initialization fails, keep the live view on WebGL until reload.
// This does not write the user's export preference.
const gpuSubscribers = new Set<() => void>();
let gpuFailed = false;

export function reportWebGPUFailure() {
  if (gpuFailed) return;
  gpuFailed = true;
  for (const notify of gpuSubscribers) notify();
}

export function subscribeWebGPU(notify: () => void) {
  gpuSubscribers.add(notify);
  return () => gpuSubscribers.delete(notify);
}

export function webGPUAvailable() {
  return !gpuFailed && typeof navigator !== "undefined" && !!navigator.gpu;
}
