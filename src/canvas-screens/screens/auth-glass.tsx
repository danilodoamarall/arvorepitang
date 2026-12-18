"use client";

import { useState } from "react";

import { ArrowRight, Check, Lock } from "@/components/icons";

export function AuthGlassScreen() {
  const [email, setEmail] = useState("alex@studio.dev");
  const [submitted, setSubmitted] = useState(false);

  return (
    <div
      data-canvas-screen
      className="flex size-full flex-col justify-between bg-background p-7 text-foreground"
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] font-medium text-muted-foreground">
          9:41
        </span>
        <span className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          Mobile · 390×780
        </span>
      </div>

      <div className="my-auto space-y-6">
        <div className="space-y-2">
          <div className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-muted/50">
            <Lock className="size-4 text-foreground" />
          </div>
          <h2 className="text-2xl font-medium tracking-tight">
            Sign in to workspace
          </h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Double-click this artboard to test live typing and form states
            inside the canvas.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSubmitted(true);
          }}
          className="space-y-3"
        >
          <label className="block space-y-1.5">
            <span className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
              Work email
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setSubmitted(false);
              }}
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-xs text-foreground outline-none focus:border-foreground/50"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
              Password
            </span>
            <input
              type="password"
              defaultValue="••••••••••••"
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-xs text-foreground outline-none focus:border-foreground/50"
            />
          </label>

          <button
            type="submit"
            className="mt-2 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-foreground text-xs font-medium text-background transition-opacity hover:opacity-85"
          >
            {submitted ? (
              <>
                <Check className="size-3.5" />
                Signed in
              </>
            ) : (
              <>
                Continue
                <ArrowRight className="size-3.5" />
              </>
            )}
          </button>
        </form>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="h-9 cursor-pointer rounded-lg border border-border bg-card text-xs font-medium text-foreground hover:bg-muted/60"
          >
            GitHub
          </button>
          <button
            type="button"
            className="h-9 cursor-pointer rounded-lg border border-border bg-card text-xs font-medium text-foreground hover:bg-muted/60"
          >
            Google
          </button>
        </div>
      </div>

      <p className="text-center text-[11px] text-muted-foreground">
        Protected by passkeys · SSO enabled
      </p>
    </div>
  );
}
