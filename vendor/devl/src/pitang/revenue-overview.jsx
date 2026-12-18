// Adapted from devl.dev/blocks/revenue-overview by Sean Brydon, MIT. See vendor/devl/LICENSE.
"use client";
import { ThemeSlot } from "./navigation";
import { ArrowRightIcon, CheckIcon, TrendingUpIcon, TargetIcon, ChevronDownIcon, ChevronRightIcon, ClipboardIcon, DownloadIcon, CircleHelpIcon } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control";

import { cn } from "@/lib/utils";
import {
  data,
  levels,
  stages,
  stageTopic,
  status as labels,
  numeric,
} from "../../../../src/app/painel/workspace";
import { Pager, useSize } from "./navigation";
const RANGES = stages.map((value) => ({ value, label: value, long: value }));
const compact = (n) => String(Math.round(n));
const money = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 }),
  axisMoney = money;
const bucketLabel = (model, t) => model.buckets[t].label,
  momentDates = (m) => m.date;
const KINDS = {
  promo: {
    label: "A desenvolver",
    icon: TargetIcon,
    dot: "fill-violet-500 dark:fill-violet-400",
    band: "fill-violet-500/8 dark:fill-violet-400/7",
    stem: "stroke-violet-500/50 dark:stroke-violet-400/50",
    soft: "bg-violet-500/12 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300",
  },
  pricing: {
    label: "No esperado",
    icon: CheckIcon,
    dot: "fill-sky-500 dark:fill-sky-400",
    band: "fill-sky-500/8 dark:fill-sky-400/7",
    stem: "stroke-sky-500/50 dark:stroke-sky-400/50",
    soft: "bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300",
  },
  partner: {
    label: "Ponto forte",
    icon: TrendingUpIcon,
    dot: "fill-teal-500 dark:fill-teal-400",
    band: "fill-teal-500/8 dark:fill-teal-400/7",
    stem: "stroke-teal-500/50 dark:stroke-teal-400/50",
    soft: "bg-teal-500/12 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300",
  },
  incident: {
    label: "Sem vivência",
    icon: CircleHelpIcon,
    dot: "fill-amber-500 dark:fill-amber-400",
    band: "fill-amber-500/10 dark:fill-amber-400/7",
    stem: "stroke-amber-500/60 dark:stroke-amber-400/60",
    soft: "bg-amber-500/14 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300",
  },
};
const SHADES = [
  "bg-(--primary-ink)",
  "bg-(--primary-ink)/55",
  "bg-(--primary-ink)/32",
  "bg-(--primary-ink)/16",
];
const difference = (n) => n === 0 ? "No alvo" : (n > 0 ? "+" : "−") + Math.abs(n) + (Math.abs(n) === 1 ? " pt" : " pts");
const tone = (n) => n < 0 ? "text-destructive-foreground" : n > 0 ? "text-success-foreground" : "text-muted-foreground";
const ease = [0.23, 1, 0.32, 1];
const pressable =
  "transition-[color,background-color,scale] duration-150 ease-out active:scale-[0.97]";
function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
function useReducedMotionAfterMount() {
  const prefers = useReducedMotion();
  return useMounted() && Boolean(prefers);
}
function useElementSize() {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setSize({ width: el.clientWidth, height: el.clientHeight });
    const ro = new ResizeObserver(([entry]) =>
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size];
}
function useTextWidth(ref, ready) {
  const [measure, setMeasure] = useState(null);
  useEffect(() => {
    if (!ready || !ref.current) return;
    const ctx = document.createElement("canvas").getContext("2d");
    const family = getComputedStyle(ref.current).fontFamily;
    if (!ctx) return;
    setMeasure(() => (text, weight) => {
      ctx.font = `${weight} 12px ${family}`;
      return ctx.measureText(text).width;
    });
  }, [ready, ref]);
  return measure;
}
function tangents(ys) {
  const n = ys.length;
  const m = new Array(n).fill(0);
  if (n < 2) return m;
  const d = ys.slice(1).map((y, i) => y - ys[i]);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++)
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const k = 3 / Math.sqrt(s);
      m[i] = k * a * d[i];
      m[i + 1] = k * b * d[i];
    }
  }
  return m;
}
const SAMPLES = 271;
function resample(values) {
  const n = values.length;
  if (n < 2)
    return Array.from({ length: SAMPLES }, () => ({
      at: 0,
      v: values[0] ?? 0,
    }));
  const m = tangents(values);
  const total = SAMPLES - 1;
  const out = [];
  for (let j = 0; j < n - 1; j++) {
    const sub =
      Math.floor(((j + 1) * total) / (n - 1)) -
      Math.floor((j * total) / (n - 1));
    for (let k = 0; k < sub; k++) {
      const u = k / sub;
      const u2 = u * u;
      const u3 = u2 * u;
      out.push({
        at: j + u,
        v:
          (2 * u3 - 3 * u2 + 1) * values[j] +
          (u3 - 2 * u2 + u) * m[j] +
          (-2 * u3 + 3 * u2) * values[j + 1] +
          (u3 - u2) * m[j + 1],
      });
    }
  }
  out.push({ at: n - 1, v: values[n - 1] });
  return out;
}
// A missing response breaks the curve. Zero is a real technical level.
function scoreSegments(buckets) {
  const groups = [];
  buckets.forEach((bucket, i) => {
    if (!bucket.rated) return;
    if (!buckets[i - 1]?.rated) groups.push({ start: i, values: [] });
    groups.at(-1).values.push(bucket.value);
  });
  return groups.filter((g) => g.values.length > 1);
}
function axisTicks(model, plotW) {
  const n = model.buckets.length;
  const room = Math.max(3, Math.floor(plotW / 72));
  const every = Math.max(1, Math.ceil((n - 1) / (room - 1)));
  const out = [];
  for (let i = n - 1; i >= 0; i -= every) out.unshift(i);
  return out;
}
function placeChips(items, left, right, rows, labels) {
  const taken = Array.from({ length: rows }, () => []);
  const out = new Map();
  const order = [...items].sort((a, b) => b.weight - a.weight || a.x - b.x);
  for (const item of order) {
    const widths = labels ? [item.full, 24] : [24];
    let done = false;
    for (const w of widths) {
      for (let row = 0; row < rows && !done; row++) {
        const l = Math.min(Math.max(item.x - w / 2, left), right - w);
        if (taken[row].every(([a, b]) => l + w + 6 <= a || l >= b + 6)) {
          taken[row].push([l, l + w]);
          out.set(item.id, { left: l, row, compact: w === 24 });
          done = true;
        }
      }
      if (done) break;
    }
  }
  return out;
}
function Rolling({ value, format, className }) {
  const reduce = useReducedMotionAfterMount();
  const spring = useSpring(value, { stiffness: 240, damping: 34 });
  const text = useTransform(spring, (v) => format(v));
  useEffect(() => {
    if (reduce) spring.jump(value);
    else spring.set(value);
  }, [value, reduce, spring]);
  return (
    <motion.span className={cn("tabular-nums", className)}>{text}</motion.span>
  );
}
function RangeSwitch({ value, onChange }) {
  const refs = useRef([]);
  const index = Math.max(
    0,
    RANGES.findIndex((r) => r.value === value),
  );
  const onKeyDown = (e) => {
    const moves = {
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      Home: 0,
      End: RANGES.length - 1,
    };
    if (!(e.key in moves)) return;
    e.preventDefault();
    const next = (moves[e.key] + RANGES.length) % RANGES.length;
    onChange(RANGES[next].value);
    refs.current[next]?.focus();
  };
  return (
    <SegmentedControl
      aria-label="Etapa"
      onKeyDown={onKeyDown}
      role="radiogroup"
      size="sm"
    >
      {RANGES.map((r, i) => {
        const checked = r.value === value;
        return (
          <SegmentedControlItem
            aria-checked={checked}
            aria-label={r.long}
            className="min-w-11 px-2.5 text-muted-foreground text-xs tabular-nums focus-visible:ring-2 focus-visible:ring-ring"
            data-checked={checked ? "" : undefined}
            key={r.value}
            onClick={() => onChange(r.value)}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="radio"
            tabIndex={checked ? 0 : -1}
          >
            {r.label}
          </SegmentedControlItem>
        );
      })}
    </SegmentedControl>
  );
}
function Summary({ model }) {
  const { met, total, stage, topic, buckets } = model;
  const omitted = buckets.length - total;
  return (
    <div className="stage-summary" aria-live="polite">
      <h2 className="font-heading font-semibold tracking-tight">{stage} · {topic}</h2>
      <p className="text-muted-foreground">
        {total > 0 ? (
          <>
            <strong className="text-foreground">{met} de {total}</strong>{" "}
            {total === 1 ? "nota atingiu o alvo." : "notas atingiram o alvo."}
            {omitted > 0 && ` Sem nota: ${omitted}.`}
          </>
        ) : "Esta etapa ainda não tem notas para comparar."}
      </p>
    </div>
  );
}
function KindIcon({ kind, className }) {
  const k = KINDS[kind];
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full",
        k.soft,
        className,
      )}
    >
      <k.icon className="size-[0.7rem]" strokeWidth={2.25} />
    </span>
  );
}
function StoryChart({ model, handlers, cardId }) {
  const mounted = useMounted();
  const reduce = useReducedMotionAfterMount();
  const clipId = `reveal-${useId().replace(/:/g, "")}`;
  const fadeId = `fade-${useId().replace(/:/g, "")}`;
  const [surfaceRef, size] = useElementSize();
  const ready = mounted && size.width > 0 && size.height > 0;
  const measure = useTextWidth(surfaceRef, ready);
  const [scrub, setScrub] = useState(null);

  const { buckets } = model;
  const n = buckets.length;
  const width = size.width;
  const height = size.height;
  const wide = width >= 560;
  const rows = wide && height > 260 ? 2 : 1;
  const pad = { l: 44, r: 12, t: rows === 2 ? 74 : 44, b: 28 };
  const plotW = Math.max(1, width - pad.l - pad.r);
  const base = Math.max(pad.t + 1, height - pad.b);
  const plotH = base - pad.t;
  const values = useMemo(() => buckets.map((b) => b.value), [buckets]);
  const prevValues = useMemo(
    () =>
      buckets.every((b) => b.prev !== null)
        ? buckets.map((b) => b.prev ?? 0)
        : null,
    [buckets],
  );
  const ticks = model.technical ? [0, 1, 2, 3] : [1, 2, 3, 4];
  const top = ticks[ticks.length - 1] || 1;
  const x = (i) => pad.l + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v) => base - ((v - ticks[0]) / (top - ticks[0])) * plotH;
  const morph = reduce
    ? { duration: 0 }
    : { type: "spring", visualDuration: 0.38, bounce: 0 };
  const segments = useMemo(() => scoreSegments(buckets), [buckets]);
  const prevSamples = useMemo(
    () => (prevValues ? resample(prevValues) : null),
    [prevValues],
  );
  const toPath = (pts) =>
    pts
      .map(
        (p, k) => `${k ? "L" : "M"}${x(p.at).toFixed(1)},${y(p.v).toFixed(1)}`,
      )
      .join("");
  const paths = segments.map(({ start, values }) => {
    const end = start + values.length - 1;
    const line = toPath(resample(values).map((p) => ({ ...p, at: p.at + start })));
    return { id: start + "-" + end, line, area: line + "L" + x(end) + "," + base + "L" + x(start) + "," + base + "Z" };
  });
  const prevLine = prevSamples ? toPath(prevSamples) : null;
  const open = model.moments.find((m) => m.id === handlers.openId) ?? null;
  const scrubIndex =
    scrub && scrub.range === model.range ? Math.min(scrub.i, n - 1) : null;
  const active = scrubIndex ?? open?.i0 ?? model.priority.i0;
  const showCrosshair = scrubIndex !== null || open !== null;
  const bucket = buckets[active];
  const delta = bucket.value - bucket.prev;
  const label = bucketLabel(model, bucket.t);
  const chipText = (m) => ({
    label: m.short ?? m.title,
    delta: m.impact?.change ? difference(m.impact.change) : "",
  });
  const placement = useMemo(() => {
    if (!ready) return new Map();
    const items = model.moments.map((m) => {
      const t = chipText(m);
      const textW = measure
        ? measure(t.label, 500) + measure(t.delta, 400)
        : (t.label.length + t.delta.length) * 6.6;
      return {
        id: m.id,
        x: x(m.i0),
        weight: m.weight ?? 1,
        full: Math.ceil(textW + 46),
      };
    });
    return placeChips(items, pad.l - 10, width - 2, rows, wide);
  }, [ready, model, measure, width, rows, wide]);
  const xTicks = ready ? axisTicks(model, plotW) : [];
  const valueText =
    label +
    ", " +
    (bucket.rated ? money(bucket.value) : bucket.absent) +
    ", alvo " +
    bucket.prev;
  const indexAt = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scale = rect.width / (width || 1);
    const px = (e.clientX - rect.left) / (scale || 1);
    return Math.min(
      n - 1,
      Math.max(0, Math.round(((px - pad.l) / plotW) * (n - 1))),
    );
  };
  const onKeyDown = (e) => {
    const jump = e.shiftKey ? 7 : 1;
    const moves = {
      ArrowRight: active + jump,
      ArrowUp: active + jump,
      ArrowLeft: active - jump,
      ArrowDown: active - jump,
      PageUp: active + 7,
      PageDown: active - 7,
      Home: 0,
      End: n - 1,
    };
    if (e.key === "Escape") {
      setScrub(null);
      return;
    }
    if (!(e.key in moves)) return;
    e.preventDefault();
    setScrub({
      range: model.range,
      i: Math.min(n - 1, Math.max(0, moves[e.key])),
    });
  };
  const cardW = wide ? 248 : Math.max(0, width - 8);
  const cardX = open ? x(open.i0) : 0;
  const cardRight = cardX + 14 + cardW <= width - 4;
  const cardLeft = wide
    ? cardRight
      ? cardX + 14
      : Math.max(4, cardX - 14 - cardW)
    : 4;
  const cardTop = pad.t + 2;
  return (
    <section
      aria-label="Competências"
      className="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <div className="score-heading">
        <div className="min-w-0">
          <h3 className="font-medium">{bucket.id} · {label}</h3>
          <div className="flex items-baseline gap-2 text-xs tabular-nums">
            <strong className="font-heading text-xl">{bucket.rated ? bucket.value : "—"}</strong>
            <span className="text-muted-foreground">de {top} · Alvo {bucket.prev}</span>
            <span className={cn("font-medium", bucket.rated && tone(delta))}>
              {bucket.rated ? difference(delta) : bucket.absent}
            </span>
          </div>
        </div>
        <div
          aria-hidden
          className="flex items-center gap-4 pb-0.5 text-muted-foreground text-xs"
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full bg-(--primary-ink)" />
            {bucket.reviewed ? "Nota revisada" : "Nota"}
          </span>
          {prevValues && (
            <span className="inline-flex items-center gap-1.5">
              <svg className="h-0.5 w-4 overflow-visible" viewBox="0 0 16 2">
                <line
                  className="stroke-muted-foreground/70"
                  strokeDasharray="3 3"
                  strokeWidth={1.5}
                  x1={0}
                  x2={16}
                  y1={1}
                  y2={1}
                />
              </svg>
              Alvo
            </span>
          )}
        </div>
      </div>

      <div
        className="relative mt-3 h-[300px] min-h-0 w-full @4xl:h-auto @4xl:min-h-[260px] @4xl:flex-1"
        onKeyDown={(e) => {
          if (e.key === "Escape" && handlers.pinnedId)
            handlers.onToggle(handlers.pinnedId);
        }}
      >
        <div
          aria-label="Comparar notas"
          aria-valuemax={n - 1}
          aria-valuemin={0}
          aria-valuenow={active}
          aria-valuetext={valueText}
          className="absolute inset-0 cursor-crosshair touch-pan-y rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onBlur={() => {

            setScrub(null);
          }}

          onKeyDown={onKeyDown}
          onPointerDown={(e) => {
            if (handlers.pinnedId) handlers.onToggle(handlers.pinnedId);
            setScrub({ range: model.range, i: indexAt(e) });
          }}
          onPointerLeave={() => setScrub(null)}
          onPointerMove={(e) => setScrub({ range: model.range, i: indexAt(e) })}
          ref={surfaceRef}
          role="slider"
          tabIndex={0}
        >
          {ready && (
            <svg
              aria-hidden
              className="absolute inset-0 overflow-visible"
              height={height}
              width={width}
            >
              <defs>
                <clipPath id={clipId}>
                  <motion.rect
                    animate={{ width: width + 8 }}
                    height={height + 8}
                    initial={{ width: reduce ? width + 8 : 0 }}
                    transition={
                      reduce ? { duration: 0 } : { duration: 0.7, ease }
                    }
                    x={-4}
                    y={-4}
                  />
                </clipPath>
                <linearGradient id={fadeId} x1="0" x2="0" y1="0" y2="1">
                  <stop
                    className="[stop-color:var(--primary-ink)]"
                    offset="0%"
                    stopOpacity={0.09}
                  />
                  <stop
                    className="[stop-color:var(--primary-ink)]"
                    offset="100%"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>

              {model.moments
                .filter((m) => m.endDate && m.endDate !== m.date)
                .map((m) => {
                  const half = n > 1 ? plotW / (n - 1) / 2 : plotW / 2;
                  const left = Math.max(pad.l, x(m.i0) - half);
                  const right = Math.min(pad.l + plotW, x(m.i1) + half);
                  return (
                    <motion.rect
                      animate={{
                        x: left,
                        width: Math.max(2, right - left),
                        opacity: 1,
                      }}
                      className={KINDS[m.kind].band}
                      height={plotH}
                      initial={{
                        x: left,
                        width: Math.max(2, right - left),
                        opacity: 0,
                      }}
                      key={`band-${m.id}`}
                      rx={4}
                      transition={{
                        x: morph,
                        width: morph,
                        opacity: { duration: 0.2 },
                      }}
                      y={pad.t}
                    />
                  );
                })}

              {ticks.map((v, k) => (
                <motion.g
                  animate={{ y: y(v) }}
                  initial={false}
                  key={`tick-${k}`}
                  transition={morph}
                >
                  <line
                    className={k === 0 ? "stroke-border" : "stroke-border/70"}
                    strokeDasharray={k === 0 ? undefined : "2 4"}
                    x1={pad.l}
                    x2={width - pad.r}
                    y1={0}
                    y2={0}
                  />
                  <text
                    className="fill-muted-foreground text-[10px] tabular-nums"
                    dominantBaseline="middle"
                    textAnchor="end"
                    x={pad.l - 10}
                    y={0}
                  >
                    {axisMoney(v)}
                  </text>
                </motion.g>
              ))}

              {xTicks.map((i) => {
                const px = x(i);
                const anchor =
                  i === n - 1 && n > 1
                    ? "end"
                    : px - 24 < pad.l
                      ? "start"
                      : "middle";
                const t = buckets[i].t;
                return (
                  <motion.text
                    animate={{ opacity: 1 }}
                    className="fill-muted-foreground text-[10px] tabular-nums"
                    initial={{ opacity: 0 }}
                    key={`${model.range}-${i}`}
                    textAnchor={anchor}
                    transition={{ duration: reduce ? 0 : 0.18 }}
                    x={px}
                    y={height - 8}
                  >
                    {model.buckets[t].id}
                  </motion.text>
                );
              })}

              <g clipPath={`url(#${clipId})`}>
                {prevLine && (
                  <motion.path
                    animate={{ d: prevLine }}
                    className="fill-none stroke-muted-foreground/55"
                    initial={false}
                    strokeDasharray="3 4"
                    strokeLinecap="round"
                    strokeWidth={1.5}
                    transition={morph}
                  />
                )}
                {paths.map(({id, line, area}) => (
                  <g key={id}>
                    <motion.path animate={{d: area}} fill={`url(#${fadeId})`} initial={false} transition={morph} />
                    <motion.path animate={{d: line}} className="fill-none stroke-(--primary-ink)" initial={false} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} transition={morph} />
                  </g>
                ))}
              </g>

              {model.moments.map((m) => {
                const spot = placement.get(m.id);
                const cx = x(m.i0);
                const cy = y(values[m.i0]);
                const settle = {
                  duration: reduce ? 0 : 0.2,
                  delay: reduce ? 0 : 0.36,
                };
                return (
                  <motion.g
                    animate={{ opacity: 1 }}
                    initial={{ opacity: 0 }}
                    key={`mark-${model.range}-${m.id}`} data-score={m.id}
                    transition={settle}
                  >
                    {spot && (
                      <line
                        className={KINDS[m.kind].stem}
                        strokeDasharray="2 3"
                        x1={cx}
                        x2={cx}
                        y1={spot.row * 30 + 28}
                        y2={cy - 7}
                      />
                    )}
                    <circle
                      className={cn("stroke-background", KINDS[m.kind].dot)}
                      cx={cx}
                      cy={cy}
                      r={spot ? 4.5 : 3.5}
                      strokeWidth={2}
                    />
                  </motion.g>
                );
              })}

              {showCrosshair ? (
                <g>
                  <line
                    className="stroke-(--primary-ink)/25"
                    x1={x(active)}
                    x2={x(active)}
                    y1={pad.t - 4}
                    y2={base}
                  />
                  {prevValues && (
                    <circle
                      className="fill-background stroke-muted-foreground"
                      cx={x(active)}
                      cy={y(prevValues[active])}
                      r={3}
                      strokeWidth={1.5}
                    />
                  )}
                  {bucket.rated && (
                    <circle className="fill-(--primary-ink) stroke-background" cx={x(active)} cy={y(values[active])} r={4.5} strokeWidth={2} />
                  )}
                </g>
              ) : null}
            </svg>
          )}
        </div>

        <AnimatePresence initial={!reduce}>
          {ready &&
            model.moments.map((m) => {
              const spot = placement.get(m.id);
              if (!spot) return null;
              const text = chipText(m);
              const isOpen = handlers.openId === m.id;
              return (
                <motion.button
                  animate={{
                    x: spot.left,
                    y: spot.row * 30 + 4,
                    opacity: 1,
                    scale: 1,
                  }}
                  aria-controls={isOpen && height > 275 ? cardId : undefined}
                  aria-pressed={handlers.pinnedId === m.id}
                  aria-label={`Competência ${m.title}, ${momentDates(m)}`}
                  className={cn(
                    "absolute top-0 left-0 z-10 inline-flex h-6 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border bg-background text-xs shadow-xs/5 outline-none before:absolute before:-inset-x-1 before:-inset-y-1 focus-visible:ring-2 focus-visible:ring-ring",
                    "transition-[background-color,border-color,scale] duration-150 ease-out active:scale-[0.97] [@media(hover:hover)]:hover:bg-accent",
                    spot.compact ? "w-6 justify-center" : "ps-[3px] pe-2",
                    isOpen && "border-foreground/25 bg-accent",
                  )}
                  exit={{
                    opacity: 0,
                    scale: 0.95,
                    transition: { duration: 0.12 },
                  }}
                  initial={{
                    x: spot.left,
                    y: spot.row * 30 + 4,
                    opacity: 0,
                    scale: 0.95,
                  }}
                  key={m.id}
                  onBlur={() => handlers.onFocus(null)}
                  onClick={() => handlers.onToggle(m.id)}
                  onFocus={() => handlers.onFocus(m.id)}
                  onPointerEnter={(e) =>
                    e.pointerType === "mouse" && handlers.onHover(m.id)
                  }
                  onPointerLeave={() => handlers.onHover(null)}
                  transition={{
                    x: morph,
                    y: morph,
                    opacity: { duration: 0.18, delay: reduce ? 0 : 0.45 },
                    scale: { duration: 0.18, ease, delay: reduce ? 0 : 0.45 },
                  }}
                  type="button"
                >
                  {spot.compact ? <span className="text-[10px] font-medium">{text.label}</span> : <KindIcon className="size-4" kind={m.kind} />}
                  {!spot.compact && (
                    <>
                      <span className="font-medium">{text.label}</span>
                      {text.delta && (
                        <span className="text-muted-foreground tabular-nums">
                          {text.delta}
                        </span>
                      )}
                    </>
                  )}
                </motion.button>
              );
            })}
        </AnimatePresence>

        <AnimatePresence>
          {ready && open && height > 275 && (
            <motion.div
              animate={{ opacity: 1, scale: 1, x: cardLeft, y: cardTop }}
              className="pointer-events-none absolute top-0 left-0 z-20 rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg/5"
              exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
              id={cardId}
              initial={{ opacity: 0, scale: 0.97, x: cardLeft, y: cardTop }}
              key="note"
              role="note"
              style={{
                width: cardW,
                originX: wide ? (cardRight ? 0 : 1) : 0.5,
                originY: 0,
              }}
              transition={
                reduce
                  ? { duration: 0 }
                  : {
                      duration: 0.16,
                      ease,
                      x: { type: "spring", visualDuration: 0.2, bounce: 0 },
                    }
              }
            >
              <div className="flex items-center gap-2 text-muted-foreground text-xs">
                <KindIcon className="size-5" kind={open.kind} />
                <span>{KINDS[open.kind].label}</span>
                <span aria-hidden>·</span>
                <span className="tabular-nums">{momentDates(open)}</span>
              </div>
              <p className="mt-2 font-medium text-sm">{open.title}</p>
              <p className="mt-1 text-pretty text-muted-foreground text-xs leading-relaxed">
                {open.note}
              </p>
              {open.impact && (
                <div className="mt-2.5 flex items-start justify-between gap-3 border-t pt-2.5 text-xs">
                  <span className="text-pretty text-muted-foreground">
                    {open.impact.text}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 font-medium tabular-nums",
                      tone(open.impact.change),
                    )}
                  >
                    {difference(open.impact.change)}
                  </span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
function Breakdown({ model }) {
  const titleId = useId();
  const reduce = useReducedMotionAfterMount();
  const [hover, setHover] = useState(null);
  const ranked = [...model.channels].sort((a, b) => b.total - a.total);
  const total = ranked.reduce((s, c) => s + c.total, 0) || 1;

  return (
    <section aria-labelledby={titleId} className="min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-medium text-sm" id={titleId}>
          Notas da etapa
        </h2>
      </div>
      <div
        aria-label={`Distribuição: ${ranked.map((c) => `${c.label} ${Math.round((c.total / total) * 100)}%`).join(", ")}`}
        className="mt-3 flex h-2.5 gap-[3px]"
        role="img"
      >
        {ranked.filter((c) => c.total > 0).map((c, i) => (
          <div
            className={cn(
              "h-full min-w-1 basis-0 rounded-full transition-[flex-grow,opacity] duration-300 ease-out motion-reduce:transition-none",
              SHADES[i % SHADES.length],
              hover && hover !== c.key && "opacity-30",
            )}
            key={c.key}
            style={{ flexGrow: c.total }}
          />
        ))}
      </div>
      <ol className="-mx-2 mt-2 flex flex-col">
        {ranked.map((c, i) => {

          return (
            <motion.li
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-2 py-1 transition-colors duration-150 [@media(hover:hover)]:hover:bg-accent/60"
              key={c.key}
              layout={reduce ? false : "position"}
              onPointerEnter={(e) =>
                e.pointerType === "mouse" && setHover(c.key)
              }
              onPointerLeave={() => setHover(null)}
              transition={{ type: "spring", visualDuration: 0.3, bounce: 0 }}
            >
              <span
                aria-hidden
                className={cn(
                  "size-2.5 rounded-full transition-colors duration-300",
                  SHADES[i % SHADES.length],
                )}
              />
              <div className="min-w-0">
                <div className="truncate">{c.label}</div>
                <div className="text-muted-foreground text-xs tabular-nums">
                  {Math.round((c.total / total) * 100)}% das notas
                </div>
              </div>
              <div className="text-right">
                <Rolling
                  className="font-medium"
                  format={compact}
                  value={c.total}
                />
              </div>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}
function MomentList({ model, handlers, go, open }) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex min-h-0 min-w-0 flex-col"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-medium text-sm" id={titleId}>
          Competências
        </h2>
        <button className="story-link" onClick={() => go("competencias", model.stage)}>
          Ver todas ({model.buckets.length}) <ChevronRightIcon size={14} />
        </button>
      </div>
      {model.moments.length ? (
        <ul className="-mx-2.5 mt-1.5 flex min-h-0 flex-col p-0.5">
          {model.highlights.map((m) => {
            const isOpen = handlers.openId === m.id;
            return (
              <li key={m.id}>
                <button
                  title={m.title}
                  className={cn(
                    "grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-2 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)]:hover:bg-accent/60",
                    pressable,
                    isOpen && "bg-accent [@media(hover:hover)]:hover:bg-accent",
                  )}
                  onBlur={() => handlers.onFocus(null)}
                  onClick={() => open({ kind: model.technical ? "task" : "rate", id: m.id })}
                  onFocus={() => handlers.onFocus(m.id)}
                  onPointerEnter={(e) =>
                    e.pointerType === "mouse" && handlers.onHover(m.id)
                  }
                  onPointerLeave={() => handlers.onHover(null)}
                  type="button"
                >
                  <KindIcon className="size-6 [&_svg]:size-3" kind={m.kind} />
                  <span className="min-w-0">
                    <span className="block truncate">{m.title}</span>
                    <span className="block text-muted-foreground text-xs tabular-nums">
                      {momentDates(m)}
                    </span>
                  </span>
                  {m.impact && (
                    <span
                      className={cn(
                        "text-xs tabular-nums",
                        tone(m.impact.change),
                      )}
                    >
                      {difference(m.impact.change)}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-2 text-pretty text-muted-foreground text-xs">
          Responda às competências desta etapa para ver a comparação.
        </p>
      )}
    </section>
  );
}
export function RevenueStory({ s, p, go, open, copy, db }) {
  const section = { label: "Visão geral" },
    store = { name: "Pitang" },
    className = "story";
  const [width, height] = useSize();
  const [panel, changePanel] = useState(0);
  const pages = height < 560 ? 3 : width < 1008 ? 2 : 1;

  const defaultRange =
    stages.find((k) =>
      s.required.some((c) => c.relation === k && numeric(c.v)),
    ) || "Base";
  const pending = s.required.length - s.done;
  const survey = db.people.find((person) => person.survey);
  const gaps = s.count("desenvolver");
  const next = p.demo
    ? { label: survey ? "Minha avaliação" : "Iniciar autoavaliação", run: () => go("avaliacao") }
    : pending
      ? { label: s.done ? "Continuar avaliação" : "Iniciar avaliação", run: () => go("competencias", "Pendentes") }
      : gaps
        ? { label: "Ver plano de evolução", run: () => go("plano") }
        : { label: "Revisar respostas", run: () => go("competencias") };
  const cardId = useId();
  const [range, setRange] = useState(defaultRange);
  const [hoverId, setHoverId] = useState(null);
  const [focusId, setFocusId] = useState(null);
  const [pinnedId, setPinnedId] = useState(null);

  const items = s.required.filter((c) => c.relation === range);
  const buckets = items.map((c, i) => ({
    id: c.id,
    label: c.nome,
    reviewed: c.group ? c.group.rows.some(t => numeric(p.review[t.id])) : numeric(c.leader),
    t: i,
    value: numeric(c.v) ? c.v : null,
    prev: c.target,
    rated: numeric(c.v),
    absent: c.unavailable ? "Sem vivência" : "Pendente",
  }));
  const total = buckets.filter((b) => b.rated).length;
  const activePanel = total ? Math.min(panel, pages - 1) : 0;
  const channels = Object.entries(labels).map(([key, label]) => {
    const count = items.filter((c) => c.status === key).length;
    return { key, label, total: count };
  });
  const moments = items
    .flatMap((c, i) =>
      c.status
        ? [
            {
              id: c.id,
              kind: {
                forte: "partner",
                esperado: "pricing",
                desenvolver: "promo",
              }[c.status],
              i0: i,
              i1: i,
              title: c.nome,
              short: c.id,
              date: "Nota " + c.v + " · Alvo " + c.target,
              note: c.frase,
              impact: {
                text: "Em relação ao alvo",
                change: c.v - c.target,
              },
            },
          ]
        : [],
    )
    .sort((a,b) => a.impact.change - b.impact.change);
  // Reserve space for the profile, stage controls and score distribution.
  const reserved = pages === 1 ? 480 : pages === 2 ? 530 : 184;
  const limit = Math.min(5, Math.max(1, Math.floor((height - reserved) / 52)));
  const model = {
    range,
    stage: range,

    topic: stageTopic(range, s),
    technical: Boolean(items[0]?.group),
    priority: moments[0],
    highlights: moments.slice(0, limit),

    buckets,
    channels,
    moments,
    total,
    met: items.filter((c) => numeric(c.v) && c.v >= c.target).length,

  };
  const openId = hoverId ?? focusId ?? pinnedId;
  const handlers = {
    openId: model.moments.some((m) => m.id === openId) ? openId : null,
    pinnedId,
    onHover: setHoverId,
    onFocus: setFocusId,
    onToggle: (id) => setPinnedId((p) => (p === id ? null : id)),
  };
  const changeRange = (next) => {
    setRange(next);
    if (!s.required.some((c) => c.relation === next && numeric(c.v))) changePanel(0);
    setPinnedId(null);
    setHoverId(null);
    setFocusId(null);
  };
  const copySummary = () => copy();
  const downloadCsv = () => open({ kind: "export" });
  return (

      <div
        className={cn(
          "@container relative isolate flex h-[760px] w-full overflow-hidden bg-background text-foreground text-sm",
          className,
        )}
      >

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-12 shrink-0 items-center gap-3 border-b px-4 @3xl:px-7">

            <nav
              aria-label="Caminho"
              className="flex min-w-0 flex-1 items-center gap-1.5 text-sm"
            >
              <span className="hidden truncate text-muted-foreground @md:inline">
                {store.name}
              </span>
              <ChevronRightIcon
                aria-hidden
                className="hidden size-3.5 shrink-0 text-muted-foreground/70 @md:block"
              />
              <span aria-current="page" className="truncate font-medium">
                <h1>{section.label}</h1>
              </span>
            </nav>
            <span
              aria-live="polite"
              className="hidden text-muted-foreground text-xs @2xl:inline"
            >
              {p.demo ? "Painel de competências" : "Olá, " + p.name.split(/\s+/)[0]}
            </span>
            <button type="button" aria-label="Entender o painel" title="Como funciona" className="story-link justify-center size-8 shrink-0 rounded-full hover:bg-accent" onClick={() => go("ajuda")}>
              <CircleHelpIcon size={16} />
            </button>
            <ThemeSlot />
            <Menu>
              <MenuTrigger
                render={
                  <Button aria-label="Exportar" className={pressable} size="sm" variant="outline" />
                }
              >
                <DownloadIcon />
                <span className="export-label">Exportar</span>
                <ChevronDownIcon className="-me-0.5 opacity-60" />
              </MenuTrigger>
              <MenuPopup align="end" className="min-w-48">
                <MenuItem onClick={copySummary}>
                  <ClipboardIcon />
                  Copiar resumo
                </MenuItem>
                <MenuItem onClick={downloadCsv}>
                  <DownloadIcon />
                  Imprimir / PDF
                </MenuItem>
              </MenuPopup>
            </Menu>
          </header>
          <main className="min-h-0 flex-1">
            <div
              data-count={pages} data-empty={!total}
              data-page={activePanel}
              className="story-content @container mx-auto flex h-full min-h-0 max-w-[1280px] flex-col gap-5 px-4 pt-5 pb-6 @3xl:px-7 @3xl:pt-6"
            >
              <div className="overview-intro">
                <div className="overview-progress">
                  <div className="journey">
                    <div className="profile-context">
                      <strong>{p.demo ? "Demonstração" : p.name}</strong>
                      <span>{s.p.curto} · {levels[p.nivel]}{p.project && " · " + p.project}</span>
                    </div>
                    <div className="progress-line">
                      <progress value={s.done} max={s.required.length} aria-label="Progresso da avaliação" />
                      <span>{s.done} de {s.required.length} respondidas</span>
                      <button className="story-link" onClick={() => go("jornada")}>Minha jornada <ChevronRightIcon size={14} /></button>
                    </div>
                  </div>
                  <Button size="sm" onClick={next.run}>{next.label}<ArrowRightIcon /></Button>
                </div>
                <div className="stage-line">
                  <Summary model={model} />
                  <RangeSwitch onChange={changeRange} value={range} />
                </div>
              </div>
              {!total ? (
                <div className="empty-stage">
                  <h3 className="font-medium">{items.some(c => c.me == null) ? "Avalie as competências desta etapa" : "Sem notas nesta etapa"}</h3>
                  <p>{items.some(c => c.me == null) ? "Escolha o nível que descreve sua prática para comparar com o esperado." : "Respostas sem vivência contam no progresso e ficam fora do gráfico."}</p>
                  <Button variant="outline" onClick={() => go("competencias", range)}>
                    {items.some(c => c.me == null) ? "Avaliar esta etapa" : "Revisar esta etapa"}
                  </Button>
                </div>
              ) : (
              <div className="grid min-h-0 flex-1 grid-cols-1 gap-x-7 gap-y-8 @4xl:grid-cols-[minmax(0,1fr)_20rem] @4xl:grid-rows-[minmax(0,1fr)]">
                {(pages === 1 ||
                  (pages === 2 && !activePanel) ||
                  (pages === 3 && activePanel === 1)) && (
                  <StoryChart
                    key={range}
                    cardId={cardId}
                    handlers={handlers}
                    model={model}
                  />
                )}
                {(pages === 1 ||
                  activePanel === pages - 1 ||
                  (pages === 3 && !activePanel)) && (
                  <div className="story-detail flex min-h-0 min-w-0 flex-col gap-5 border-t pt-6 @4xl:border-t-0 @4xl:border-l @4xl:pt-0 @4xl:ps-7">
                    {(pages !== 3 || activePanel === 0) && (
                      <Breakdown model={model} />
                    )}
                    {(pages !== 3 || activePanel > 0) && (
                      <MomentList
                        go={go}
                        open={open}
                        handlers={handlers}
                        model={model}
                      />
                    )}
                  </div>
                )}
              </div>
              )}
            </div>
          </main>
          {total > 0 && <Pager index={activePanel} total={pages} set={changePanel} labels={pages === 3 ? ["Resumo", "Gráfico", "Competências"] : ["Gráfico", "Detalhes da etapa"]} />}
        </div>
      </div>

  );
}
