import { createRoot } from "react-dom/client";
import { useRef, useEffect } from "react";
import { MotionConfig } from "motion/react";
import { EvilRadarChart as Radar } from "@/components/evilcharts/charts/recharts-radar-chart";
import { EvilAreaChart as Trend } from "@/components/evilcharts/charts/recharts-area-chart";
import { GlowCard, GlowCardGrid } from "@/components/glow-card-grid";
import { PlayerHub } from "./player-hub";
import { glyphs } from "./icons";

// Match the native controls' hover area, even when the glyph itself is small.
function Glyph({ host }) {
  const control = useRef(null);
  const Icon = glyphs[host.dataset.icon];
  useEffect(() => {
    const target = host.closest("button,a,label");
    if (!target) return;
    const start = () => {
      if (
        !matchMedia(
          "(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)",
        ).matches ||
        document.documentElement.classList.contains("still")
      )
        return;
      control.current?.startAnimation();
    };
    const end = () => control.current?.stopAnimation();
    target.addEventListener("pointerenter", start);
    target.addEventListener("pointerleave", end);
    return () => {
      target.removeEventListener("pointerenter", start);
      target.removeEventListener("pointerleave", end);
    };
  }, [host]);
  return Icon ? <Icon ref={control} size={24} /> : null;
}
// Team 01, with the profile switcher providing the data and active state.
function Team01({ people }) {
  return (
    <GlowCardGrid
      className="team-grid"
      cardRadius={16}
      borderWidth={1}
      iconOpacity={0.22}
    >
      {people.map((p) => (
        <button
          key={p.id}
          className="profile"
          data-a={"select:" + p.id}
          aria-pressed={p.active}
          title={p.name + " · " + p.caption}
        >
          <GlowCard
            avatar={p.art}
            name={p.name}
            handle={p.caption}
            className={"team-card " + p.mode}
          />
          {p.active && <span className="active-tag">Atual</span>}
        </button>
      ))}
    </GlowCardGrid>
  );
}
const configEntry = (label, color) => ({ label, colors: { light: [color] } });
const number = (n) => Number(n.toFixed(2));
const zeroMargin = { top: 0, right: 0, left: 0, bottom: 0 };
function Chart({ model, width, height }) {
  const { kind, labels, lines } = model;
  const config = {},
    rows = labels.map((label, i) => {
      const row = { label };
      lines.forEach(({ name, v, c }, j) => {
        const key = "s" + j;
        config[key] = configEntry(name, c);
        row[key] = kind === "trend" && !v[i] ? null : number(v[i] ?? 0);
      });
      return row;
    });
  if (kind === "trend") {
    return (
      <Trend
        config={config}
        data={rows}
        curveType="linear"
        animationType="none"
        chartProps={{ margin: { top: 10, bottom: 8, left: 0, right: 20 } }}
      >
        <Trend.Grid stroke="#90a9c52f" vertical strokeDasharray="4 5" />
        <Trend.XAxis
          dataKey="label"
          height={24}
          tickMargin={8}
          interval={0}
          tick={{ fontSize: 12, fill: "#a3b7ca" }}
        />
        <Trend.YAxis
          domain={[0, 4]}
          ticks={height < 110 ? [0, 2, 4] : [0, 1, 2, 3, 4]}
          width={24}
          tickMargin={10}
          interval={0}
          tick={{ fill: "#a3b7ca" }}
        />
        {lines.map((line, j) => (
          <Trend.Area
            key={j}
            dataKey={"s" + j}
            strokeWidth={2.4}
            strokeVariant="solid"
            variant="gradient"
            areaProps={{
              fillOpacity: j === 0 ? 0.22 : 0.09,
              dot: {
                r: 3.5,
                fill: line.c,
                stroke: "#191919",
                strokeWidth: 1.6,
              },
              activeDot: { r: 5, fill: line.c, stroke: "#fff" },
            }}
          />
        ))}
        <Trend.Tooltip />
      </Trend>
    );
  }
  const technical = kind === "technical";
  const small = kind === "attributes";
  const compact = technical && (width < 500 || height < 310);
  const shortNames = [
    "Ling.",
    "Trans.",
    "Stack",
    "SQL",
    "NoSQL",
    "Mensag.",
    "Cache",
    "DDD",
    "Arq.",
    "Agentes",
    "SDD",
    "Rev. IA",
    "Obs.",
    "Testes",
  ];
  const radius = Math.floor(
    Math.min(
      height / 2 - (small ? 8 : 24),
      width / 2 - (small ? 8 : compact ? 53 : technical ? 110 : 80),
    ),
  );
  const angleLabel = ({ x, y, index, textAnchor, payload }) => {
    const offset = technical ? (index === 0 ? -6 : index === 7 ? 6 : 0) : 0;
    return (
      <text
        x={x}
        y={y + offset}
        fontSize={compact || width < 420 ? 11 : 13}
        fill="#e6eef7"
        fontWeight={500}
        textAnchor={textAnchor}
        dominantBaseline="central"
      >
        {compact ? shortNames[index] : payload.value}
        <title>{payload.value}</title>
      </text>
    );
  };
  return (
    <Radar
      config={config}
      data={rows}
      chartProps={{ margin: zeroMargin, outerRadius: Math.max(28, radius) }}
    >
      <Radar.PolarGrid
        gridType="polygon"
        stroke="#68829b"
        strokeOpacity={0.55}
        radialLines
      />
      <Radar.PolarAngleAxis dataKey="label" tick={small ? false : angleLabel} />
      <Radar.PolarRadiusAxis
        domain={[0, technical ? 3 : 4]}
        tick={false}
        axisLine={false}
        tickCount={technical ? 4 : 5}
      />
      {lines.map(({ dash, c }, j) => (
        <Radar.Radar
          key={j}
          dataKey={"s" + j}
          variant={dash ? "lines" : "filled"}
          fillOpacity={small ? 0.4 : 0.21}
          radarProps={{
            isAnimationActive: false,
            strokeWidth: 2,
            strokeDasharray: dash ? "5 4" : undefined,
            dot: dash ? false : { r: 3, fill: c, stroke: "#161616" },
          }}
        />
      ))}
      <Radar.Tooltip />
    </Radar>
  );
}

// React islands keep the form, storage and workbook code independent from the design system.
class Island extends HTMLElement {
  connectedCallback() {
    this.root = createRoot(this);
    if (this.tagName === "UI-GLYPH") {
      this.root.render(
        <MotionConfig reducedMotion="user">
          <Glyph host={this} />
        </MotionConfig>,
      );
      return;
    }
    const model = JSON.parse(this.dataset.model);
    this.removeAttribute("data-model");
    if (this.tagName === "PLAYER-HUB") {
      this.root.render(<PlayerHub profile={model} host={this} />);
      return;
    }
    if (this.tagName === "TEAM-GRID") {
      this.root.render(<Team01 people={model} />);
      return;
    }
    this.observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 36 && height > 36)
        this.root?.render(
          <Chart model={model} width={width} height={height} host={this} />,
        );
    });
    this.observer.observe(this);
  }
  disconnectedCallback() {
    this.observer?.disconnect();
    const root = this.root;
    this.root = null;
    queueMicrotask(() => root?.unmount());
  }
}
for (const tag of ["ui-glyph", "ui-chart", "team-grid", "player-hub"])
  customElements.define(tag, class extends Island {});
