// Adapted from devl.dev/blocks/inset-shell by Sean Brydon, MIT. See vendor/devl/LICENSE.
"use client";
import { ThemeSlot } from "./navigation";
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
} from "motion/react";
import {
  ChevronRightIcon,
  Share2Icon,
} from "lucide-react";
import { useId, useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";

import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
const dot = {
  brand: "bg-(--primary-ink)",
  orange: "bg-orange-500",
  teal: "bg-teal-500",
  cyan: "bg-cyan-500",
  violet: "bg-violet-500",
  rose: "bg-rose-500",
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
};
const ease = [0.23, 1, 0.32, 1];
const soft = {
  brand: "bg-(--primary-soft)",
  orange: "bg-orange-500/14",
  teal: "bg-teal-500/14",
  cyan: "bg-cyan-500/14",
  violet: "bg-violet-500/14",
  rose: "bg-rose-500/14",
  info: "bg-info/14",
  success: "bg-success/14",
  warning: "bg-warning/14",
};
const spring = { type: "spring", stiffness: 420, damping: 36 };
import { DownloadIcon } from "lucide-react";
import { links, Portrait, Pager, useSize } from "./navigation";
import { stages, levels, stageTopic } from "../../../../src/app/painel/workspace";
function PersonDot({ name, className }) {
  return (
    <Avatar className={cn("size-5", className)}>
      <AvatarFallback
        className={cn(
          "font-medium text-[9px]",
          "bg-info/16 text-info-foreground",
        )}
      >
        {name.slice(0, 2).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}
function ProgressRing({ value, tone }) {
  const r = 6;
  const c = 2 * Math.PI * r;
  return (
    <svg aria-hidden className="size-4 -rotate-90" viewBox="0 0 16 16">
      <circle
        className="stroke-muted"
        cx="8"
        cy="8"
        fill="none"
        r={r}
        strokeWidth="2.5"
      />
      <motion.circle
        animate={{ strokeDashoffset: c * (1 - value / 100) }}
        className={ringTone[tone]}
        cx="8"
        cy="8"
        fill="none"
        initial={{ strokeDashoffset: c }}
        r={r}
        strokeDasharray={c}
        strokeLinecap="round"
        strokeWidth="2.5"
        transition={{ duration: 0.6, ease, delay: 0.1 }}
      />
    </svg>
  );
}
const ringTone = {
  brand: "stroke-(--primary-ink)",
  orange: "stroke-orange-500",
  teal: "stroke-teal-500",
  cyan: "stroke-cyan-500",
  violet: "stroke-violet-500",
  rose: "stroke-rose-500",
  info: "stroke-info",
  success: "stroke-success",
  warning: "stroke-warning",
};
function Properties({ project, d, className }) {
  const { o, badge, members } = d;
  const row = "flex min-h-8 items-center gap-2";
  return (
    <dl
      className={cn(
        "grid grid-cols-[88px_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm",
        className,
      )}
    >
      <dt className={cn(row, "text-muted-foreground text-xs")}>Status</dt>
      <dd className={row}>
        <Badge variant={badge.variant}>{badge.label}</Badge>
      </dd>
      <dt className={cn(row, "text-muted-foreground text-xs")}>Perfil</dt>
      <dd className={cn(row, "min-w-0")}>
        <PersonDot name={o.lead} />
        <span className="truncate">{o.lead}</span>
      </dd>
      <dt className={cn(row, "text-muted-foreground text-xs")}>Pessoas</dt>
      <dd className={row}>
        <span className="flex -space-x-1">
          {members.map((m) => (
            <PersonDot
              className="bg-background ring-2 ring-background"
              key={m}
              name={m}
            />
          ))}
        </span>
        <span className="text-muted-foreground text-xs tabular-nums">
          {members.length}
        </span>
      </dd>
      <dt className={cn(row, "text-muted-foreground text-xs")}>Nível</dt>
      <dd className={cn(row, "tabular-nums")}>
        {d.target}
      </dd>
      <dt className={cn(row, "text-muted-foreground text-xs")}>Projeto</dt>
      <dd className={row}>
        <span className="inline-flex h-6 items-center gap-1.5 rounded-md border px-2 text-xs">
          <span className={cn("size-1.5 rounded-full", dot[project.tone])} />
          {o.team}
        </span>
      </dd>
    </dl>
  );
}
function ProjectOverview({ project, d, go }) {
  const tab = "jornada",
    tabId = useId(),
    tabs = links.filter((l) =>
      ["jornada", "competencias", "stack", "plano"].includes(l.id),
    );
  const closed = d.total - d.open;
  const [width, height] = useSize();
  const [requested, turn] = useState(0);
  const pages = height < 620 ? 4 : height < 680 || width < 1184 ? 2 : 1;
  const page = Math.min(requested, pages - 1);
  return (
    <div
      data-parts={pages}
      data-part={page}
      className="journey-page mx-auto flex w-full max-w-5xl gap-10 px-4 py-6 @3xl:px-8 @3xl:py-8"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <div className="flex flex-col gap-2">
          <span
            className={cn(
              "flex size-8 items-center justify-center rounded-lg",
              soft[project.tone],
            )}
          >
            <span className={cn("size-2.5 rounded-full", dot[project.tone])} />
          </span>
          <h1 className="mt-2 text-balance font-heading font-semibold text-2xl tracking-tight">
            {project.name}
          </h1>
          <p className="max-w-xl text-pretty text-muted-foreground">
            {d.summary}
          </p>
        </div>

        <Properties
          className="rounded-xl border bg-card px-4 py-3 @4xl:hidden"
          d={d}
          project={project}
        />

        <LayoutGroup id={tabId}>
          <div
            className="journey-links flex gap-1 border-b"
            aria-label="Seções da avaliação"
          >
            {tabs.map((t) => (
              <button
                aria-current={tab === t.id ? "page" : undefined}
                className={cn(
                  "relative flex h-9 shrink-0 cursor-pointer items-center gap-1.5 px-2.5 font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  tab === t.id
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
                key={t.id}
                onClick={() => go(t.id)}
                type="button"
              >
                {t.label}
                {t.count !== undefined && (
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {t.count}
                  </span>
                )}
                {tab === t.id && (
                  <motion.span
                    className="absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-(--primary-ink)"
                    layoutId="tab"
                    transition={spring}
                  />
                )}
              </button>
            ))}
          </div>
        </LayoutGroup>

        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-medium">Respostas</h2>
            <span className="text-muted-foreground text-xs tabular-nums">
              <span className="text-success-foreground">{d.week}</span> no alvo
              ou acima
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <motion.div
                animate={{ scaleX: d.progress / 100 }}
                className={cn(
                  "h-full origin-left rounded-full",
                  dot[project.tone],
                )}
                initial={{ scaleX: 0 }}
                key={project.id}
                transition={{ duration: 0.6, ease, delay: 0.1 }}
              />
            </div>
            <span className="w-10 text-right font-medium tabular-nums">
              {d.progress}%
            </span>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-muted-foreground text-xs tabular-nums">
            <span>
              <span className="font-medium text-foreground">{closed}</span>{" "}
              respondidas
            </span>
            <span>
              <span className="font-medium text-foreground">{d.open}</span>{" "}
              pendentes
            </span>
            <span>
              Nível{" "}
              <span className="font-medium text-foreground">{d.target}</span> ·{" "}
              {d.targetIn}
            </span>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Etapas</h2>
            <Button
              onClick={() => go("competencias", d.open ? "Pendentes" : "")}
              className="-me-2"
              size="xs"
              variant="ghost"
            >
              {d.open ? "Ver pendentes" : "Revisar respostas"}
              <ChevronRightIcon />
            </Button>
          </div>
          <ul className="divide-y rounded-xl border bg-card">
            {d.milestones.map((m) => {
              const done = m.done === 100;
              return (
                <li key={m.stage} className="h-11">
                  <button
                    className="flex h-full w-full cursor-pointer items-center gap-3 px-3.5 text-left hover:bg-accent/60"
                    onClick={() => go("competencias", m.stage)}
                    title={m.name}
                  >
                  <span
                    aria-label={done ? "Concluída" : `${m.done}% concluído`}
                    className={cn(
                      "size-2.5 shrink-0 rotate-45 rounded-[calc(var(--radius)*0.2)] border",
                      done
                        ? "border-success bg-success"
                        : m.done > 0
                          ? cn("border-transparent", dot[project.tone])
                          : "border-muted-foreground/50",
                    )}
                    role="img"
                  />
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate",
                      done && "text-muted-foreground",
                    )}
                  >
                    {m.name}
                  </span>
                  <span className="w-10 text-right text-muted-foreground text-xs tabular-nums">
                    {m.done}%
                  </span>
                  <span className="w-14 text-right text-muted-foreground text-xs tabular-nums">
                    {m.date}
                  </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-medium">A desenvolver</h2>
            {d.updates.length > 0 && <Button variant="ghost" size="xs" onClick={() => go("plano")}>Ver plano <ChevronRightIcon /></Button>}
          </div>
          {!d.updates.length && <p className="text-muted-foreground">{d.open ? "Continue a avaliação para identificar o que praticar." : "Nenhuma nota abaixo do esperado."}</p>}
          <ul className="relative flex flex-col gap-4 before:absolute before:top-3 before:bottom-3 before:left-[9.5px] before:w-px before:bg-border">
            {d.updates.map((u) => (
              <li className="relative flex gap-3" key={u.target}>
                <PersonDot
                  className="bg-background ring-4 ring-background"
                  name={u.who}
                />
                <p className="min-w-0 flex-1 text-pretty text-muted-foreground leading-5">
                  <span className="text-foreground">{u.target}</span>
                  {u.to && (
                    <>
                      {" "}
                      para <span className="text-foreground">{u.to}</span>
                    </>
                  )}
                </p>
                <span className="shrink-0 text-muted-foreground text-xs tabular-nums leading-5">
                  {u.time}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <Pager index={page} total={pages} set={turn} labels={pages === 4 ? ["Perfil", "Respostas", "Etapas", "A desenvolver"] : ["Resumo", "Etapas e plano"]} />
      </div>

      <aside
        aria-label="Perfil"
        className="hidden w-64 shrink-0 flex-col gap-4 @4xl:flex"
      >
        <div className="flex items-center gap-2 font-medium text-muted-foreground text-xs">
          <ProgressRing tone={project.tone} value={d.progress} />
          <span className="tabular-nums">{d.progress}% concluído</span>
        </div>
        <Properties d={d} project={project} />
        <div className="border-t pt-4 text-muted-foreground text-xs leading-5">
          <div className="font-medium text-foreground">Ponte</div>
          {d.targetNote}
        </div>
      </aside>
    </div>
  );
}
export function InsetShell({ p, s, db, go, open }) {
  const className = "journey-block";
  const trail = ["Pitang", "Competências", "Minha jornada"];
  const project = { name: "Minha jornada", tone: "brand", id: p.id };
  const members = db.people
    .filter((a) => a.id === p.id || (a.project && a.project === p.project))
    .slice(0, 4);
  const d = {
    total: s.required.length,
    open: s.required.length - s.done,
    progress: Math.round((s.done * 100) / s.required.length),
    summary: s.p.nome + " · " + s.bridge.nome,
    week: s.count("forte") + s.count("esperado"),
    target: levels[p.nivel],
    targetIn: s.bridge.nome,
    targetNote: s.bridge.porque,
    o: { lead: p.name, team: p.project || "Pitang" },
    members: members.map((a) => a.name),
    badge: {
      variant: "success",
      label: s.done === s.required.length ? "Concluída" : "Em andamento",
    },
    milestones: stages.map((stage) => {
      const rows = s.required.filter((c) => c.relation === stage),
        n = rows.filter((c) => c.me != null).length;
      return {
        stage,
        name: stage + " · " + stageTopic(stage, s),
        done: Math.round((100 * n) / rows.length),
        date: n + " / " + rows.length,
      };
    }),
    updates: s.required
      .filter((c) => c.status === "desenvolver")
      .slice(0, 2)
      .map((c) => ({
        who: c.relation,
        target: c.nome,
        time: "Nota " + c.v + " · Alvo " + c.target,
      })),
  };
  const children = <ProjectOverview project={project} d={d} go={go} />;
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delay={400}>
        <div
          className={cn(
            "@container relative isolate flex h-[760px] w-full overflow-hidden bg-sidebar text-foreground text-sm",
            className,
          )}
        >
          <div className="flex min-w-0 flex-1 flex-col @3xl:py-2 @3xl:pe-2">
            <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background @3xl:rounded-2xl @3xl:border @3xl:shadow-xs/5">
              <header className="flex h-13 shrink-0 items-center gap-2 border-b px-3 @3xl:px-4">
                <Breadcrumb className="min-w-0 flex-1">
                  <BreadcrumbList className="flex-nowrap gap-1.5 sm:gap-1.5">
                    {trail.map((crumb, i) => {
                      const last = i === trail.length - 1;
                      return (
                        <motion.li
                          className={cn(
                            "flex min-w-0 items-center gap-1.5",
                            !last && "hidden @md:flex",
                          )}
                          key={`${i}-${crumb}`}
                          layout="position"
                        >
                          {last ? (
                            <AnimatePresence initial={false} mode="popLayout">
                              <motion.span
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -6 }}
                                initial={{ opacity: 0, y: 6 }}
                                key={crumb}
                                transition={spring}
                              >
                                <BreadcrumbPage className="truncate font-medium">
                                  {crumb}
                                </BreadcrumbPage>
                              </motion.span>
                            </AnimatePresence>
                          ) : (
                            <>
                              <BreadcrumbLink
                                className="truncate"
                                href={i === 0 ? "#visao" : "#competencias"}
                              >
                                {crumb}
                              </BreadcrumbLink>
                              <ChevronRightIcon
                                aria-hidden
                                className="size-3.5 shrink-0 text-muted-foreground/60"
                              />
                            </>
                          )}
                        </motion.li>
                      );
                    })}
                  </BreadcrumbList>
                </Breadcrumb>
                <ThemeSlot />
                <div className="flex items-center gap-1.5">
                  <div className="me-1 hidden -space-x-1 @lg:flex">
                    {members.map((m) => (
                      <Portrait
                        key={m.id}
                        p={m}
                        className="size-6 ring-2 ring-background"
                      />
                    ))}
                  </div>
                  <Button
                    onClick={() => go("lideranca")}
                    className="hidden @md:inline-flex"
                    size="sm"
                    variant="outline"
                  >
                    <Share2Icon />
                    Convidar líder
                  </Button>
                  <Button
                    aria-label="Exportar"
                    onClick={() => open({ kind: "export" })}
                    className="relative"
                    size="icon-sm"
                    variant="ghost"
                  >
                    <DownloadIcon />
                    <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-info" />
                  </Button>
                </div>
              </header>
              <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
            </main>
          </div>
        </div>
      </TooltipProvider>
    </MotionConfig>
  );
}
