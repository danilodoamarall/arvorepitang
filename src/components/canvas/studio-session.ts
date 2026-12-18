// Node only. The dev server publishes snapshots and independent stdio
// processes read them. No workspace source file participates in this exchange.
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { projectStudioContext } from "./studio-document";

type Snapshot = ReturnType<typeof projectStudioContext>;
const idPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const lifetime = 20_000;
const directory = (root: string) =>
  path.join(root, ".next", "dev", "canvas-sessions");

function isSnapshot(data: unknown): data is Snapshot {
  if (!data || typeof data !== "object") return false;
  const value = data as Partial<Snapshot>;
  return (
    value.schema === "canvasui.studio.context.v1" &&
    Array.isArray(value.nodes) &&
    Array.isArray(value.flows) &&
    Array.isArray(value.pins) &&
    (value.selectedId === null || typeof value.selectedId === "string")
  );
}

export function publishSession(root: string, id: string, snapshot: unknown) {
  if (!idPattern.test(id)) throw new TypeError("Invalid session.");
  const base = directory(root);
  const file = path.join(base, id + ".json");
  if (snapshot === null) {
    fs.rmSync(file, { force: true });
    return;
  }
  if (!isSnapshot(snapshot)) throw new TypeError("Invalid snapshot.");
  fs.mkdirSync(base, { recursive: true });
  const tmp = path.join(base, randomUUID() + ".tmp");
  try {
    fs.writeFileSync(tmp, JSON.stringify(snapshot), {
      mode: 0o600,
      flag: "wx",
    });
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  // A killed tab cannot send a disconnect. Expiry also applies on read.
  for (const entry of fs.readdirSync(base)) {
    if (
      entry === id + ".json" ||
      !entry.endsWith(".json") ||
      !idPattern.test(entry.slice(0, -5))
    )
      continue;
    const candidate = path.join(base, entry);
    const info = fs.statSync(candidate, { throwIfNoEntry: false });
    if (info && Date.now() - info.mtimeMs > lifetime)
      fs.rmSync(candidate, { force: true });
  }
}

export function readSession(root: string, selectionOnly: boolean) {
  const base = directory(root);
  const entries = fs.existsSync(base) ? fs.readdirSync(base) : [];
  const live = entries.filter((name) => {
    if (!name.endsWith(".json") || !idPattern.test(name.slice(0, -5)))
      return false;
    const info = fs.lstatSync(path.join(base, name), { throwIfNoEntry: false });
    return info?.isFile() && Date.now() - info.mtimeMs < lifetime;
  });
  if (!live.length)
    throw new Error(
      "Open /canvas in local development and click Connect MCP. No live session is available.",
    );
  if (live.length > 1)
    throw new Error(
      "Multiple tabs are connected. Disconnect the other tabs to choose one Canvas.",
    );
  const snapshot: unknown = JSON.parse(
    fs.readFileSync(path.join(base, live[0]), "utf8"),
  );
  if (!isSnapshot(snapshot))
    throw new Error("Invalid Canvas snapshot. Reconnect MCP.");
  if (!selectionOnly) return snapshot;
  const node =
    snapshot.nodes.find((item) => item.id === snapshot.selectedId) ?? null;
  return {
    tab: snapshot.tab,
    node,
    pins: snapshot.pins.filter((pin) => pin.artboardId === node?.id),
    flows: snapshot.flows.filter(
      (flow) => flow.fromId === node?.id || flow.toId === node?.id,
    ),
  };
}
