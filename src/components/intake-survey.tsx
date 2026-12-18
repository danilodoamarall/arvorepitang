// Adapted from https://devl.dev/raw/intake-survey.tsx — Sean Brydon, MIT (vendor/devl/LICENSE).
"use client";

import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, CornerDownLeftIcon, RotateCcwIcon, SparklesIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { PitangTheme } from "@/components/pitang-theme";
import { AssessmentResults } from "@/components/assessment-results";
import { type Answers, answered, questionsFor, resultsFor } from "@/lib/pitang-assessment";
import { cn } from "@/lib/utils";

const draftKey = "pitang.autoavaliacao.v3";

const ease = [0.23, 1, 0.32, 1] as const;
const press = "transition-[box-shadow,scale,background-color] duration-150 active:scale-[0.97]";
const LETTERS = "ABCDEFGHI";

function useMeasuredHeight<T extends HTMLElement>(showingResults: boolean) {
  const ref = useRef<T>(null);
  const [height, setHeight] = useState<number | "auto">("auto");
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [showingResults]);
  return [ref, height] as const;
}

type Draft = { step: number; answers: Answers };

function readDraft(): Draft {
  try {
    const draft: Draft = JSON.parse(sessionStorage.getItem(draftKey) ?? "null");
    if (draft && Number.isInteger(draft.step) && draft.step >= 0 &&
        draft.answers && Object.values(draft.answers).every((v) => typeof v === "string")) {
      const questions = questionsFor(draft.answers);
      const missing = questions.findIndex((q) => !answered(q, draft.answers));
      return {
        answers: draft.answers,
        step: Math.min(draft.step, missing === -1 ? questions.length : missing),
      };
    }
  } catch {
    // The flow also works in memory when site storage is disabled.
  }
  return { answers: {}, step: 0 };
}

export function IntakeSurvey() {
  const reduce = useReducedMotion();
  const uid = useId();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [review, setReview] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const restart = useRef<HTMLDialogElement>(null);
  const advanceTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const { answers, step } = draft ?? { answers: {}, step: 0 };
  const questions = questionsFor(answers);
  const done = step >= questions.length;
  const q = questions[step];
  // The path length is known only after the person chooses a role.
  const inProfile = step < 3;
  const total = inProfile ? 3 : questions.length - 3;
  const position = done ? total : inProfile ? step + 1 : step - 2;
  const progress = position / total;
  const canContinue = q && answered(q, answers);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setDraft(readDraft()));
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(advanceTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!draft) return;
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      // A private tab may disallow storage.
    }
  }, [draft]);

  const showingResults = done && !review;
  const [contentRef, height] = useMeasuredHeight<HTMLDivElement>(showingResults);
  useEffect(() => {
    if (!draft) return;
    const hash = showingResults ? "#resultado" : "";
    if (location.hash !== hash) history.replaceState(history.state, "", location.pathname + hash);
  }, [draft, showingResults]);

  const go = (next: number, values = answers) => {
    clearTimeout(advanceTimer.current);
    advanceTimer.current = undefined;
    const updated = questionsFor(values);
    const returnToReview = editingProfile && next > step && updated.every((item) => answered(item, values));
    setReview(returnToReview);
    setEditingProfile(done && next < 3 && next >= 0 && Boolean(values.role));
    setDraft({
      step: returnToReview ? updated.length : Math.max(0, Math.min(updated.length, next)),
      answers: values,
    });
  };

  const pick = (option: string) => {
    if (!q || advanceTimer.current !== undefined || !draft) return;
    const values = { ...answers, [q.id]: option };
    if (q.id === "role" && answers.role !== option) {
      delete values.bridge;
      delete values.project;
      delete values.lead;
    }
    setDraft({ step, answers: values });
    advanceTimer.current = setTimeout(() => go(step + 1, values), 150);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (done || !q || e.repeat || e.nativeEvent.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Enter" && (e.target as HTMLElement).tagName !== "BUTTON") {
      e.preventDefault();
      if (canContinue && advanceTimer.current === undefined) go(step + 1);
      return;
    }
    if (q.kind === "text") return;
    const i = LETTERS.indexOf(e.key.toUpperCase());
    if (e.key.length === 1 && i >= 0 && i < q.options.length) {
      e.preventDefault();
      pick(q.options[i]);
    }
  };

  function focusStage(node: HTMLDivElement | null) {
    if (!draft || !node || node.contains(document.activeElement)) return;
    (node.querySelector("textarea") ?? node).focus({ preventScroll: true });
  }

  if (showingResults) {
    return <AssessmentResults result={resultsFor(answers)} onReview={() => setReview(true)} />;
  }

  const summary = [
    { label: "Nome", value: answers.name, index: 2 },
    { label: "Papel", value: answers.role, index: 0 },
    { label: "Nível atual", value: answers.level, index: 1 },
    { label: "Respostas", value: "Revisar avaliação", index: 3 },
  ];

  return (
    <section
      aria-label="Autoavaliação da Pitang"
      inert={!draft}
      className="mx-auto w-full max-w-[640px] overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-xs/5"
      onKeyDown={onKeyDown}
    >
      <motion.div
        animate={{ height }}
        initial={false}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 40 }}
      >
        <div ref={contentRef}>
          <div data-survey-header className="flex items-center gap-3 px-5 pt-5 sm:px-8 sm:pt-6">
            <Button
              aria-label="Pergunta anterior"
              className={cn("-ms-2 text-muted-foreground", press, (step === 0 || done) && "invisible")}
              onClick={() => go(step - 1)}
              size="icon-sm"
              variant="ghost"
            >
              <ArrowLeftIcon />
            </Button>
            <div
              aria-label={inProfile ? "Progresso do perfil" : "Progresso da avaliação"}
              aria-valuemax={total}
              aria-valuemin={0}
              aria-valuenow={position}
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
              role="progressbar"
            >
              <motion.div
                animate={{ scaleX: progress }}
                className="h-full origin-left rounded-full bg-primary"
                initial={false}
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 160, damping: 26 }}
              />
            </div>
            <span className="w-10 text-end text-muted-foreground text-xs tabular-nums">
              {done ? "Fim" : `${position}/${total}`}
            </span>
            <PitangTheme />
          </div>

          <div data-survey-content className="relative min-h-[400px] sm:min-h-[380px]">
              {!done && q ? (
                <div
                  aria-labelledby={`${uid}-q`}
                  className="px-5 pt-8 pb-6 outline-none sm:px-8"
                  data-survey-stage
                  ref={focusStage}
                  key={q.id}
                  data-question={q.id}
                  role="group"
                  tabIndex={-1}
                >
                  <p className="flex items-center gap-1.5 font-medium text-muted-foreground text-xs">
                    <span className="tabular-nums">{position}</span>
                    <ArrowRightIcon className="size-3" />
                    {q.stage}
                  </p>
                  <h2 className="mt-2 text-balance font-semibold text-xl tracking-tight sm:text-2xl" id={`${uid}-q`}>
                    {q.title}
                  </h2>
                  {q.hint && (
                    <p
                      className="mt-1.5 text-pretty text-sm text-muted-foreground"
                    >
                      {q.hint}
                    </p>
                  )}

                  {q.kind === "text" ? (
                    <div className="mt-6">
                      <label className="sr-only" htmlFor={`${uid}-text`}>
                        {q.title}
                      </label>
                      <textarea
                        className="block min-h-28 w-full resize-none rounded-xl border bg-background px-3.5 py-3 text-base shadow-xs/5 outline-none transition-shadow placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/24 sm:text-sm dark:bg-input/32"
                        id={`${uid}-text`}
                        onChange={(e) => setDraft({ step, answers: { ...answers, [q.id]: e.target.value.replace(/[\r\n]+/g, " ") } })}
                        placeholder={q.placeholder}
                        rows={2}
                        maxLength={100}
                        autoComplete={q.id === "name" ? "name" : "off"}
                        value={answers[q.id] ?? ""}
                      />
                      <p className="mt-2 flex items-center gap-1.5 text-muted-foreground text-xs">
                        {q.optional ? "Resposta opcional" : "Use seu nome ou apelido."}
                      </p>
                    </div>
                  ) : (
                    <ul className="mt-6 grid gap-2">
                      {q.options.map((option, i) => {
                        const selected = answers[q.id] === option;
                        return (
                          <li key={option}>
                            <button
                              aria-pressed={selected}
                              className={cn(
                                "group flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm outline-none transition-[background-color,border-color,scale] duration-150 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99]",
                                selected ? "border-ring bg-(--primary-soft)" : "hover:border-foreground/20 hover:bg-accent/40",
                              )}
                              onClick={() => pick(option)}
                              type="button"
                            >
                              <span
                                className={cn(
                                  "flex size-6 shrink-0 items-center justify-center rounded-md border font-medium font-mono text-xs transition-colors duration-150",
                                  selected ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground dark:bg-input/32",
                                )}
                              >
                                {LETTERS[i]}
                              </span>
                              <span className="min-w-0 flex-1">
                                {q.compact && q.compact[i] !== option ? (
                                  <>
                                    <span data-compact-option>{q.compact[i]} </span>
                                    <span data-full-option>{option}</span>
                                  </>
                                ) : option}
                              </span>
                              <span className={cn("flex transition-opacity duration-150", !selected && "opacity-0")}>
                                <CheckIcon className="size-4" strokeWidth={2.5} />
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {q.kind === "text" && (
                    <div className="mt-5 flex items-center gap-3">
                      <Button className={press} disabled={!canContinue} onClick={() => go(step + 1)}>
                        Continuar
                        <ArrowRightIcon />
                      </Button>
                      <span className="hidden items-center gap-1.5 text-muted-foreground text-xs sm:flex">
                        ou pressione <Kbd>Enter</Kbd>
                        <CornerDownLeftIcon className="size-3" />
                      </span>
                      {q.optional && (
                        <Button className={cn("ms-auto text-muted-foreground", press)} onClick={() => go(step + 1)} variant="ghost">
                          Pular
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <motion.div
                  animate={{ opacity: 1, y: 0 }}
                  className="px-5 pt-10 pb-8 outline-none sm:px-8"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
                  key="done"
                  data-survey-stage
                  ref={focusStage}
                  tabIndex={-1}
                  aria-labelledby={`${uid}-done`}
                  transition={{ duration: 0.28, ease }}
                >
                  <motion.span
                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    className="flex size-12 items-center justify-center rounded-2xl bg-(--primary-soft) text-(--primary-ink)"
                    initial={reduce ? false : { scale: 0.8, opacity: 0, rotate: -8 }}
                    transition={{ type: "spring", stiffness: 380, damping: 20, delay: 0.08 }}
                  >
                    <SparklesIcon className="size-6" />
                  </motion.span>
                  <h2 id={`${uid}-done`} className="mt-5 text-balance font-semibold text-2xl tracking-tight">
                    Revise sua avaliação
                  </h2>
                  <p className="mt-1.5 max-w-[48ch] text-pretty text-muted-foreground text-sm">Escolha uma resposta para editar ou volte ao resultado.</p>
                  <dl className="mt-6 divide-y rounded-xl border">
                    {summary.map((item, i) => (
                        <motion.div
                          animate={{ opacity: 1 }}
                          className="flex items-start justify-between gap-4 px-3.5 py-2.5 text-sm"
                          initial={reduce ? false : { opacity: 0 }}
                          key={item.label}
                          transition={{ duration: 0.2, delay: 0.15 + i * 0.04 }}
                        >
                          <dt className="min-w-0 truncate text-muted-foreground">{item.label}</dt>
                          <dd className="max-w-[55%] shrink-0 text-end">
                            <button
                              className="cursor-pointer rounded text-end outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                              onClick={() => go(item.index)}
                              type="button"
                            >
                              {item.value}
                            </button>
                          </dd>
                        </motion.div>
                    ))}
                  </dl>
                  <div className="mt-6 flex items-center justify-between gap-2">
                    <Button
                      className={cn("text-muted-foreground", press)}
                      onClick={() => restart.current?.showModal()}
                      variant="ghost"
                    >
                      <RotateCcwIcon />
                      Recomeçar
                    </Button>
                    <Button className={press} onClick={() => setReview(false)}>Ver resultado</Button>
                  </div>
                </motion.div>
              )}
          </div>

          {!done && q && q.kind !== "text" && (
            <div data-survey-footer className="flex items-center gap-1.5 border-t bg-muted/40 px-5 py-3 text-muted-foreground text-xs sm:px-8">
              <span className="hidden sm:inline">Pressione</span>
              <span className="hidden items-center gap-1 sm:flex">
                {q.options.map((_, i) => (
                  <Kbd key={i}>{LETTERS[i]}</Kbd>
                ))}
              </span>
              <span className="hidden sm:inline">para responder</span>
              <span className="sm:hidden">Toque em uma opção para continuar</span>
            </div>
          )}
        </div>
      </motion.div>
      <dialog
        ref={restart}
        aria-labelledby={`${uid}-restart`}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border bg-card p-5 text-card-foreground shadow-lg backdrop:bg-black/50"
      >
        <h2 id={`${uid}-restart`} className="text-balance text-xl font-semibold">Recomeçar a avaliação?</h2>
        <p className="mt-2 text-pretty text-sm text-muted-foreground">
          Você vai apagar as respostas desta avaliação e voltar à primeira pergunta.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => restart.current?.close()}>Cancelar</Button>
          <Button onClick={() => {
            restart.current?.close();
            go(0, {});
          }}>Apagar respostas</Button>
        </div>
      </dialog>
    </section>
  );
}
