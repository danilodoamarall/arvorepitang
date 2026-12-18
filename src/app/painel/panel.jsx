"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { PitangTheme } from "@/components/pitang-theme";
import { createPortal, preinit } from "react-dom";

export default function Panel() {
  preinit("/devl/screen.css", { as: "style", precedence: "devl" });
  const [themeSlot, setThemeSlot] = useState(null);
  const host = useRef(null);
  const [status, setStatus] = useState("loading");
  useEffect(() => {
    if (status === "ready" && host.current) {
      return window.mountPitang(host.current, setThemeSlot);
    }
  }, [status]);

  return (
    <>
      <div ref={host} />
      {themeSlot && createPortal(<PitangTheme />, themeSlot)}
      {status === "loading" && (
        <p className="grid h-full place-items-center text-sm" role="status">
          Abrindo painel…
        </p>
      )}
      {status === "error" && (
        <p role="alert">
          Não foi possível abrir o painel.{" "}
          <a href="/painel">Tentar novamente</a>
        </p>
      )}
      <Script
        src="/devl/pitang.js"
        onReady={() => setStatus("ready")}
        onError={() => setStatus("error")}
      />
    </>
  );
}
