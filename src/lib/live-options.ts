/**
 * A React render describes an entire option set. The public engine API
 * accepts patches and uses an explicit undefined to restore a default.
 */
export function liveOptionsPatch<T extends object>(previous: T, next: T): T {
  const removed: Partial<T> = {};
  for (const key of Object.keys(previous) as (keyof T)[]) {
    if (!Object.hasOwn(next, key)) removed[key] = undefined;
  }
  return { ...removed, ...next };
}
