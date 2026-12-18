"use client";

import { animate, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import type { AssessmentResult } from "@/lib/pitang-assessment";
import { PitangTheme } from "@/components/pitang-theme";
import styles from "./assessment-results.module.css";

// Independent rendering based on the public React Bits Stats 15 preview.
// All numbers describe this person's answers, without example benchmarks.
function NumberLabel({ value }: { value: number | null }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const node = ref.current;
    if (!node || value === null || reduce) return;
    const controls = animate(0, value, {
      duration: 1.15, ease: [0.22, 1, 0.36, 1],
      onUpdate: (current) => { node.textContent = String(Math.round(current)); },
    });
    return () => controls.stop();
  }, [reduce, value]);

  return (
    <div className={styles.value}>
      <span ref={ref}>{value ?? "—"}</span>
      {value !== null && <span>%</span>}
    </div>
  );
}

function Ring({ value, variant }: { value: number | null; variant: "small" | "outer" | "inner" }) {
  const reduce = useReducedMotion();
  const radius = { small: 44, outer: 45.5, inner: 46.8 }[variant];
  const thickness = { small: 9, outer: 5, inner: 2.4 }[variant];
  return (
    <svg className={styles[variant]} viewBox="0 0 100 100" fill="none" strokeWidth={thickness} aria-hidden="true">
      {variant !== "inner" && <circle cx="50" cy="50" r={radius} stroke="var(--ring-track)" />}
      {!!value && (
        <motion.circle
          cx="50" cy="50" r={radius} stroke="currentColor" strokeLinecap="round"
          transform="rotate(-90 50 50)"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: value / 100 }}
          transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
        />
      )}
    </svg>
  );
}

export function AssessmentResults({ result, onReview }: {
  result: AssessmentResult;
  onReview: () => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  const { categories, total, met, percentage, excluded, name, level, role, technicalLevel } = result;
  const remaining = total ? 100 - (percentage ?? 0) : null;
  const subject = total === 1 ? "competência avaliada" : "competências avaliadas";

  return (
    <section className={styles.results} aria-labelledby="resultado-titulo" data-results="">
      <div className={styles.layout}>
        <div className={styles.content}>
          <div>
            <PitangTheme />
            <h1 id="resultado-titulo" ref={title} tabIndex={-1}>
              <span>{name},</span> seu resultado na Pitang
            </h1>
            <p className={styles.intro}>
              {role} · {level}{technicalLevel && <> · Nível técnico: {technicalLevel}</>}
              <br />
              {total
                ? <>Você alcançou ou superou o esperado em {met} de {total} {subject}.</>
                : "Não há competências com vivência suficiente para comparar com o seu nível."}
            </p>
          </div>
          <ul>
            {categories.map(({ title, detail, items, percentage: value }) => (
              <li key={title}>
                <Ring variant="small" value={value} />
                <div>
                  <h2>{title}</h2>
                  <p>{items.length} {items.length === 1 ? "competência" : "competências"} {detail}</p>
                </div>
                <NumberLabel value={value} />
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.chart}>
          <div className={styles.dial}>
            <Ring variant="outer" value={percentage} />
            <Ring variant="inner" value={remaining} />
            <div className={styles.center}>
              <NumberLabel value={percentage} />
              <p>{total ? "no esperado ou acima" : "sem comparação"}</p>
            </div>
          </div>
          <div className={styles.legend}>
            <span>No alvo ou acima{total > 0 && ` · ${percentage}%`}</span>
            <span>A desenvolver{total > 0 && ` · ${remaining}%`}</span>
          </div>
          <p className={styles.caption}>
            {excluded > 0 ? `${excluded} sem vivência` : `${total} ${subject}`} ·{" "}
            <span className="whitespace-nowrap">
              <button type="button" onClick={onReview}>Revisar respostas</button>{" · "}
              <a className="font-medium text-(--primary-ink) underline underline-offset-3" href="/painel?origem=avaliacao">Abrir painel</a>
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
