import {
  Dialog as Root,
  DialogTitle,
  DialogPopup,
  DialogHeader,
  DialogPanel,
} from "@/components/ui/dialog";
import { data, order, compact } from "../../../../src/app/painel/workspace";
import { motion, useReducedMotion } from "motion/react";
export function Icon({ name, size = 18 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <use href={"/icons.svg#" + name} />
    </svg>
  );
}

export function Dialog({ title, children, close }) {
  return (
    <Root
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogPopup
        className="review-dialog"
        closeProps={{ "aria-label": "Fechar" }}
      >
        <DialogHeader>
          <DialogTitle className="pe-6">{title}</DialogTitle>
        </DialogHeader>
        <DialogPanel>
          <div className="dialog-body">{children}</div>
        </DialogPanel>
      </DialogPopup>
    </Root>
  );
}
export const tones = [
  "#10966d",
  "#8d6ce5",
  "#e28930",
  "#3693da",
  "#c14d8a",
  "#7b8636",
];
const point = (i, factor) => [
  218 + Math.sin(i * Math.PI * 0.4) * 106 * factor,
  147 - Math.cos(i * Math.PI * 0.4) * 106 * factor,
];
const polygon = (values) =>
  values.map((v, i) => point(i, v / 4).join(",")).join(" ");
export function Radar({ lines }) {
  const reduce = useReducedMotion();
  return (
    <svg
      className="radar"
      viewBox="0 0 436 274"
      role="img"
      aria-label={lines
        .map(
          (l) =>
            l.name +
            " — " +
            order
              .map(
                (d, i) =>
                  data.disc[d].curto +
                  " " +
                  (l.v[i] ? compact(l.v[i]) : "sem nota"),
              )
              .join(", "),
        )
        .join(". ")}
    >
      <defs>
        {lines.map((l) => (
          <linearGradient
            key={l.color}
            id={"g" + l.color.slice(1)}
            x2="0"
            y2="1"
          >
            <stop stopColor={l.color} stopOpacity=".32" />
            <stop offset="1" stopColor={l.color} stopOpacity=".055" />
          </linearGradient>
        ))}
      </defs>
      {[4, 3, 2, 1].map((k) => (
        <polygon
          key={k}
          points={polygon(order.map(() => k))}
          stroke="var(--grid)"
          strokeDasharray={k === 4 ? "" : "3 3"}
          fill="var(--wash)"
        />
      ))}
      {order.map((d, i) => {
        const [x, y] = point(i, 1);
        return (
          <g key={d}>
            <line x1="218" y1="147" x2={x} y2={y} stroke="var(--grid)" />
            <text
              x={x + (i === 1 || i === 2 ? 10 : i ? -10 : 0)}
              y={y + (i === 0 ? -17 : i === 2 || i === 3 ? 18 : 4)}
              textAnchor={i === 0 ? "middle" : i < 3 ? "start" : "end"}
              fill="var(--ink)"
              fontSize="16"
              fontWeight="500"
            >
              {data.disc[d].curto}
            </text>
          </g>
        );
      })}
      {lines.map(({ name, v, color, dash }) => (
        <motion.g
          key={name + color}
          initial={reduce ? false : { opacity: 0, scale: 0.93 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.22 }}
          style={{ transformOrigin: "center" }}
        >
          <polygon
            points={polygon(v)}
            stroke={color}
            strokeWidth="2.4"
            strokeLinejoin="round"
            strokeDasharray={dash ? "5 5" : undefined}
            fill={dash ? "none" : "url(#g" + color.slice(1) + ")"}
          />
          {v.map((value, i) => {
            const [x, y] = point(i, value / 4);
            return (
              value > 0 && (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r="4"
                  fill={color}
                  stroke="var(--paper)"
                  strokeWidth="1.6"
                >
                  <title>
                    {name +
                      " · " +
                      data.disc[order[i]].curto +
                      " · " +
                      compact(value)}
                  </title>
                </circle>
              )
            );
          })}
        </motion.g>
      ))}
    </svg>
  );
}
