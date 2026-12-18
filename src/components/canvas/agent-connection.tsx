"use client";

import { useEffect, useMemo, useState } from "react";
import { CANVAS_ARTBOARDS } from "@/canvas-screens/manifest";
import {
  projectStudioContext,
  resolveStudioNodes,
  type InspectorTab,
  type StudioDocument,
} from "./studio-document";

async function send(
  session: string,
  snapshot: ReturnType<typeof projectStudioContext> | null,
) {
  const response = await fetch("/api/canvas-session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session, snapshot }),
    keepalive: snapshot === null,
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok)
    throw new Error("Could not update the local Canvas session.");
}

// Serialize writes so a slow request can never replace a newer selection.
// Only committed documents are sent. An unmounted editor ends the lease.
export function AgentConnection({
  doc,
  manifest = CANVAS_ARTBOARDS,
  selectedId,
  tab,
}: {
  doc: StudioDocument;
  manifest?: typeof CANVAS_ARTBOARDS;
  selectedId: string | null;
  tab: InspectorTab;
}) {
  const [connection, setConnection] = useState<ReturnType<
    typeof makeConnection
  > | null>(null);
  const [state, setState] = useState<"connecting" | "connected" | "offline">(
    "connecting",
  );
  const snapshot = useMemo(
    () =>
      connection
        ? projectStudioContext(
            resolveStudioNodes(manifest, doc),
            doc,
            selectedId,
            tab,
          )
        : null,
    [connection, doc, selectedId, tab, manifest],
  );

  useEffect(() => {
    if (!connection) return;
    const close = () => {
      void connection.publish(null);
    };
    window.addEventListener("pagehide", close);
    return () => {
      window.removeEventListener("pagehide", close);
      close();
    };
  }, [connection]);
  useEffect(() => {
    if (!connection || !snapshot) return;
    let active = true;
    const update = async () => {
      const result = await connection.publish(snapshot);
      if (active && result !== null) setState(result ? "connected" : "offline");
    };
    const timer = setTimeout(update, 100);
    const pulse = setInterval(update, 5000);
    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(pulse);
    };
  }, [connection, snapshot]);
  return (
    <button
      type="button"
      aria-pressed={!!connection}
      aria-label={connection ? "Disconnect MCP" : "Connect MCP"}
      title={
        connection
          ? "Stop sharing this tab with local MCP clients"
          : "Share selection, layers, text and review notes with local MCP clients. Images and source files are excluded."
      }
      onClick={() => {
        setState("connecting");
        setConnection(connection ? null : makeConnection());
      }}
      className="pressable inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-medium hover:bg-[var(--surface-hover)]"
    >
      <span
        aria-hidden="true"
        className={
          "size-1.5 rounded-full " +
          (!connection
            ? "bg-muted-foreground"
            : state === "connected"
              ? "bg-emerald-500"
              : "bg-amber-500")
        }
      />
      {!connection
        ? "Connect MCP"
        : state === "connected"
          ? "MCP connected"
          : state === "offline"
            ? "MCP retrying"
            : "Connecting…"}
    </button>
  );
}

function makeConnection() {
  const session = crypto.randomUUID();
  let queue = Promise.resolve<boolean | null>(null);
  let revision = 0;
  return {
    publish(snapshot: Parameters<typeof send>[1]) {
      const pending = ++revision;
      queue = queue.then(async () => {
        if (pending !== revision) return null;
        try {
          await send(session, snapshot);
          return true;
        } catch {
          return false;
        }
      });
      return queue;
    },
  };
}
