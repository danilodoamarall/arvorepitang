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
  CalendarIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  LifeBuoyIcon,
  MenuIcon,
  PanelLeftIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  Share2Icon,
  UserRoundIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  Menu,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import {
  Tooltip,
  TooltipPopup,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
const dot = {
  orange: "bg-orange-500",
  teal: "bg-teal-500",
  cyan: "bg-cyan-500",
  violet: "bg-violet-500",
  rose: "bg-rose-500",
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
};
const tile = {
  orange: "bg-orange-700",
  teal: "bg-teal-700",
  cyan: "bg-cyan-700",
  violet: "bg-violet-600",
  rose: "bg-rose-700",
  info: "bg-blue-600",
  success: "bg-emerald-700",
  warning: "bg-amber-700",
};
const soft = {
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
const widthSpring = { type: "spring", stiffness: 380, damping: 38 };
import { DownloadIcon } from "lucide-react";
import { links, Portrait, Pager, useSize } from "./navigation";
import { stages, levels } from "../../../../src/app/painel/workspace";
function SidebarRow({ collapsed, label, tip, children }) {
  return (
    <Tooltip disabled={!collapsed}>
      <TooltipTrigger
        render={children({ "aria-label": collapsed ? label : undefined })}
      />
      <TooltipPopup side="right" sideOffset={10}>
        {tip ?? label}
      </TooltipPopup>
    </Tooltip>
  );
}
function Label({ collapsed, children, className }) {
  return (
    <span
      aria-hidden={collapsed || undefined}
      className={cn(
        "min-w-0 truncate transition-[opacity,translate] duration-200",
        collapsed && "pointer-events-none -translate-x-1 opacity-0",
        className,
      )}
    >
      {children}
    </span>
  );
}
function SidebarBody({
  collapsed,
  workspaces,
  workspace,
  onWorkspace,
  nav,
  active,
  onNavigate,
  projects,
  user,
  onClose,
}) {
  const [projectsOpen, setProjectsOpen] = useState(true);
  const ws = workspaces.find((w) => w.id === workspace) ?? workspaces[0];
  const pill = useId();
  const row =
    "journey-nav-item group/row relative flex h-8 w-full cursor-pointer items-center gap-2.5 overflow-hidden rounded-lg px-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <LayoutGroup id={pill}>
      <div className="flex h-full min-h-0 flex-col whitespace-nowrap">
        <div className="flex items-center gap-1 p-2">
          <Menu>
            <MenuTrigger
              aria-label={`Workspace: ${ws.name}`}
              className="flex h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 overflow-hidden rounded-xl px-1.5 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-accent"
            >
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-lg font-semibold text-[11px] text-white",
                  tile[ws.tone],
                )}
              >
                {ws.initials}
              </span>
              <span
                className={cn(
                  "flex min-w-0 flex-1 flex-col transition-opacity duration-200",
                  collapsed && "opacity-0",
                )}
              >
                <span className="truncate font-medium leading-tight">
                  {ws.name}
                </span>
                <span className="truncate text-muted-foreground text-xs leading-tight">
                  {ws.plan}
                </span>
              </span>
              <ChevronsUpDownIcon
                className={cn(
                  "size-4 shrink-0 text-muted-foreground",
                  collapsed && "opacity-0",
                )}
              />
            </MenuTrigger>
            <MenuPopup align="start" className="w-60">
              <MenuGroup>
                <MenuGroupLabel>Perfis</MenuGroupLabel>
                <MenuRadioGroup
                  onValueChange={(v) => onWorkspace(v)}
                  value={workspace}
                >
                  {workspaces.map((w) => (
                    <MenuRadioItem key={w.id} value={w.id}>
                      <span className="flex items-center gap-2">
                        <span
                          className={cn("size-2 rounded-full", tile[w.tone])}
                        />
                        {w.name}
                        <span className="text-muted-foreground text-xs">
                          {w.plan}
                        </span>
                      </span>
                    </MenuRadioItem>
                  ))}
                </MenuRadioGroup>
              </MenuGroup>
              <MenuSeparator />
              <MenuItem onClick={() => onNavigate("criar")}>
                <PlusIcon />
                Criar perfil
              </MenuItem>
              <MenuItem onClick={() => onNavigate("perfil")}>
                <SettingsIcon />
                Meu perfil
              </MenuItem>
            </MenuPopup>
          </Menu>
          {onClose && (
            <Button
              aria-label="Fechar menu"
              onClick={onClose}
              size="icon-sm"
              variant="ghost"
            >
              <XIcon />
            </Button>
          )}
        </div>

        <div className="px-2 pb-2">
          <SidebarRow
            collapsed={collapsed}
            label="Buscar"
            tip={
              <span>
                Buscar <Kbd className="ms-1">⌘K</Kbd>
              </span>
            }
          >
            {(a) => (
              <button
                {...a}
                className={cn(
                  row,
                  "border bg-background text-muted-foreground shadow-xs/5 hover:text-foreground dark:bg-input/32",
                  collapsed &&
                    "border-transparent bg-transparent shadow-none dark:bg-transparent",
                )}
                type="button"
                onClick={() => onNavigate("buscar")}
              >
                <SearchIcon className="size-4 shrink-0" />
                <Label collapsed={collapsed}>Buscar</Label>
                <Kbd
                  className={cn(
                    "ms-auto transition-opacity",
                    collapsed && "opacity-0",
                  )}
                >
                  ⌘K
                </Kbd>
              </button>
            )}
          </SidebarRow>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 [scrollbar-width:thin]">
          <nav aria-label="Primary" className="flex flex-col gap-0.5">
            {nav.map((n) => {
              const on = active === n.id;
              return (
                <SidebarRow collapsed={collapsed} key={n.id} label={n.label}>
                  {(a) => (
                    <button
                      {...a}
                      aria-current={on ? "page" : undefined}
                      className={cn(
                        row,
                        on
                          ? "text-foreground"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                      onClick={() => onNavigate(n.id, n.label)}
                      type="button"
                    >
                      {on && (
                        <motion.span
                          className="absolute inset-0 rounded-lg bg-background shadow-xs/5 ring-1 ring-border dark:bg-accent dark:ring-0"
                          layoutId="shell-nav-pill"
                          transition={spring}
                        />
                      )}
                      {!on && (
                        <span className="absolute inset-0 rounded-lg transition-colors group-hover/row:bg-accent" />
                      )}
                      <n.icon className="relative size-4 shrink-0" />
                      <Label
                        className="relative font-medium"
                        collapsed={collapsed}
                      >
                        {n.label}
                      </Label>
                      {n.count !== undefined && (
                        <span
                          className={cn(
                            "relative ms-auto rounded-full px-1.5 text-xs tabular-nums transition-opacity",
                            n.id === "inbox"
                              ? "bg-info/12 font-medium text-info-foreground"
                              : "text-muted-foreground",
                            collapsed && "opacity-0",
                          )}
                        >
                          {n.count}
                        </span>
                      )}
                      {collapsed && n.id === "inbox" && (
                        <span className="absolute top-1.5 left-7 size-1.5 rounded-full bg-info ring-2 ring-sidebar" />
                      )}
                    </button>
                  )}
                </SidebarRow>
              );
            })}
          </nav>

          <div className="mt-5">
            <div className="relative flex h-7 items-center px-3">
              <button
                aria-expanded={projectsOpen}
                className={cn(
                  "flex cursor-pointer items-center gap-1 rounded font-medium text-muted-foreground text-xs outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                  collapsed && "pointer-events-none opacity-0",
                )}
                onClick={() => setProjectsOpen((o) => !o)}
                tabIndex={collapsed ? -1 : 0}
                type="button"
              >
                Jornada
                <ChevronDownIcon
                  className={cn(
                    "size-3 transition-transform duration-200",
                    !projectsOpen && "-rotate-90",
                  )}
                />
              </button>
              {collapsed && (
                <span className="absolute left-4 h-px w-6 bg-border" />
              )}
              <Button
                aria-label="Ver competências"
                onClick={() => onNavigate("competencias")}
                className={cn(
                  "ms-auto",
                  collapsed && "pointer-events-none opacity-0",
                )}
                size="icon-xs"
                tabIndex={collapsed ? -1 : 0}
                variant="ghost"
              >
                <PlusIcon />
              </Button>
            </div>
            <AnimatePresence initial={false}>
              {(projectsOpen || collapsed) && (
                <motion.ul
                  animate={{ height: "auto", opacity: 1 }}
                  className="flex flex-col gap-0.5 overflow-hidden"
                  exit={{ height: 0, opacity: 0 }}
                  initial={{ height: 0, opacity: 0 }}
                  transition={spring}
                >
                  {projects.map((p) => {
                    const on = active === `project-${p.id}`;
                    return (
                      <li key={p.id}>
                        <SidebarRow collapsed={collapsed} label={p.name}>
                          {(a) => (
                            <button
                              {...a}
                              aria-current={on ? "page" : undefined}
                              className={cn(
                                row,
                                on
                                  ? "text-foreground"
                                  : "text-muted-foreground hover:text-foreground",
                              )}
                              onClick={() =>
                                onNavigate(`project-${p.id}`, p.name)
                              }
                              type="button"
                            >
                              {on && (
                                <motion.span
                                  className="absolute inset-0 rounded-lg bg-background shadow-xs/5 ring-1 ring-border dark:bg-accent dark:ring-0"
                                  layoutId="shell-nav-pill"
                                  transition={spring}
                                />
                              )}
                              {!on && (
                                <span className="absolute inset-0 rounded-lg transition-colors group-hover/row:bg-accent" />
                              )}
                              <span className="relative flex size-4 shrink-0 items-center justify-center">
                                <span
                                  className={cn(
                                    "size-2 rounded-full ring-3 ring-current/0",
                                    dot[p.tone],
                                  )}
                                />
                              </span>
                              <Label className="relative" collapsed={collapsed}>
                                {p.name}
                              </Label>
                              {p.open !== undefined && (
                                <span
                                  className={cn(
                                    "relative ms-auto text-muted-foreground text-xs tabular-nums opacity-0 transition-opacity group-hover/row:opacity-100",
                                    on && "opacity-100",
                                    collapsed && "opacity-0!",
                                  )}
                                >
                                  {p.open}
                                </span>
                              )}
                            </button>
                          )}
                        </SidebarRow>
                      </li>
                    );
                  })}
                </motion.ul>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="flex flex-col gap-0.5 p-2">
          <SidebarRow collapsed={collapsed} label="Como funciona">
            {(a) => (
              <button
                {...a}
                className={cn(
                  row,
                  "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
                onClick={() => onNavigate("ajuda")}
                type="button"
              >
                <LifeBuoyIcon className="size-4 shrink-0" />
                <Label collapsed={collapsed}>Como funciona</Label>
              </button>
            )}
          </SidebarRow>
          <Menu>
            <MenuTrigger
              aria-label={`Account: ${user.name}`}
              className="mt-1 flex h-12 w-full cursor-pointer items-center gap-2.5 overflow-hidden rounded-xl px-1.5 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-accent"
            >
              <Avatar className="size-7 shrink-0">
                <AvatarFallback className="bg-teal-500/16 text-[11px] text-teal-800 dark:text-teal-400">
                  {user.initials}
                </AvatarFallback>
              </Avatar>
              <span
                className={cn(
                  "flex min-w-0 flex-1 flex-col transition-opacity duration-200",
                  collapsed && "opacity-0",
                )}
              >
                <span className="truncate font-medium leading-tight">
                  {user.name}
                </span>
                <span className="truncate text-muted-foreground text-xs leading-tight">
                  {user.email}
                </span>
              </span>
              <ChevronsUpDownIcon
                className={cn(
                  "size-4 shrink-0 text-muted-foreground",
                  collapsed && "opacity-0",
                )}
              />
            </MenuTrigger>
            <MenuPopup align="start" className="w-56" side="top">
              <div className="flex items-center gap-2.5 px-2 py-1.5">
                <Avatar className="size-8">
                  <AvatarFallback className="bg-teal-500/16 text-teal-800 dark:text-teal-400 text-xs">
                    {user.initials}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <div className="truncate font-medium text-sm">
                    {user.name}
                  </div>
                  <div className="truncate text-muted-foreground text-xs">
                    {user.email}
                  </div>
                </div>
              </div>
              <MenuSeparator />

              <MenuItem onClick={() => onNavigate("perfil")}>
                <UserRoundIcon />
                Meu perfil
              </MenuItem>
              <MenuItem onClick={() => onNavigate("perfis")}>
                <SettingsIcon />
                Perfis
              </MenuItem>
            </MenuPopup>
          </Menu>
        </div>
      </div>
    </LayoutGroup>
  );
}
const ease = [0.23, 1, 0.32, 1];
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
      <dt className={cn(row, "text-muted-foreground text-xs")}>Etapas</dt>
      <dd className={cn(row, "tabular-nums")}>
        <CalendarIcon className="size-3.5 text-muted-foreground" />
        {o.start}
        <ChevronRightIcon className="size-3 text-muted-foreground" />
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
  const pages = height < 540 ? 4 : height < 752 || width < 1184 ? 2 : 1;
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
            className="flex gap-1 overflow-x-auto border-b [scrollbar-width:none]"
            role="tablist"
          >
            {tabs.map((t) => (
              <button
                aria-selected={tab === t.id}
                className={cn(
                  "relative flex h-9 shrink-0 cursor-pointer items-center gap-1.5 px-2.5 font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  tab === t.id
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
                key={t.id}
                onClick={() => go(t.id)}
                role="tab"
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
            <h2 className="font-medium">Progresso</h2>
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
              onClick={() => go("competencias")}
              className="-me-2"
              size="xs"
              variant="ghost"
            >
              <PlusIcon />
              Avaliar
            </Button>
          </div>
          <ul className="divide-y rounded-xl border bg-card">
            {d.milestones.map((m) => {
              const done = m.done === 100;
              return (
                <li
                  role="button"
                  tabIndex={0}
                  onClick={() => go("competencias", m.stage)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") go("competencias", m.stage);
                  }}
                  className="cursor-pointer flex h-11 items-center gap-3 px-3.5"
                  key={m.name}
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
                </li>
              );
            })}
          </ul>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-medium">Competências a desenvolver</h2>
          <ul className="relative flex flex-col gap-4 before:absolute before:top-3 before:bottom-3 before:left-[9.5px] before:w-px before:bg-border">
            {d.updates.map((u) => (
              <li className="relative flex gap-3" key={u.target}>
                <PersonDot
                  className="bg-background ring-4 ring-background"
                  name={u.who}
                />
                <p className="min-w-0 flex-1 text-pretty text-muted-foreground leading-5">
                  <span className="font-medium text-foreground">{u.who}</span>{" "}
                  {u.what} <span className="text-foreground">{u.target}</span>
                  {u.to && (
                    <>
                      {" "}
                      para <span className="text-foreground">{u.to}</span>
                    </>
                  )}
                </p>
                <span className="text-muted-foreground text-xs tabular-nums leading-5">
                  {u.time}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <Pager index={page} total={pages} set={turn} />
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
export function InsetShell({ p, s, db, go, choose, open }) {
  const workspaces = db.people.map((a) => ({
    id: a.id,
    initials: "PT",
    name: a.project || "Pitang",
    tone: "info",
    plan: a.name,
  }));
  const nav = links.filter((n) => !["ajuda", "jornada"].includes(n.id)),
    projects = stages.map((name, i) => ({
      id: name,
      name,
      tone: ["orange", "teal", "cyan", "violet"][i],
    }));
  const user = {
    name: p.name,
    email: p.demo ? "Demonstração" : p.project || "Pitang",
    initials: p.name.slice(0, 2).toUpperCase(),
  };
  const className = "journey-block",
    breadcrumbs = ["Pitang", "Competências", "Minha jornada"],
    workspace = p.id,
    defaultCollapsed = false;
  const project = { name: "Minha jornada", tone: "orange", id: p.id };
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
    o: { lead: p.name, start: "Base", team: p.project || "Pitang" },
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
        name: stage,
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
        time: c.v + " / " + c.target,
      })),
  };
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [drawer, setDrawer] = useState(false);
  const active = "jornada",
    pageTitle = "Minha jornada";
  const drawerRef = useRef(null);
  const ws = workspaces.find((w) => w.id === workspace) ?? workspaces[0];
  useEffect(() => {
    if (drawer) drawerRef.current?.focus();
  }, [drawer]);
  const trail =
    breadcrumbs ??
    [
      ws?.name ?? "Orbit",
      active.startsWith("project-") ? "Projects" : null,
      pageTitle,
    ].filter((x) => Boolean(x));
  const navigate = (id) => {
    setDrawer(false);
    if (id.startsWith("project-")) go("competencias", id.slice(8));
    else go(id);
  };
  const sidebarProps = {
    workspaces,
    workspace,
    onWorkspace: choose,
    nav,
    active,
    onNavigate: navigate,
    projects,
    user,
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
          onKeyDown={(e) => {
            if (e.key === "Escape" && drawer) setDrawer(false);
          }}
        >
          <motion.aside
            animate={{ width: collapsed ? 56 : 248 }}
            aria-label="Barra lateral"
            className="hidden shrink-0 overflow-hidden @3xl:block"
            initial={false}
            transition={widthSpring}
          >
            <div className="h-full w-full">
              <SidebarBody {...sidebarProps} collapsed={collapsed} />
            </div>
          </motion.aside>

          <AnimatePresence>
            {drawer && (
              <>
                <motion.div
                  animate={{ opacity: 1 }}
                  aria-hidden
                  className="absolute inset-0 z-40 bg-black/32 backdrop-blur-[1px] @3xl:hidden"
                  exit={{ opacity: 0 }}
                  initial={{ opacity: 0 }}
                  onClick={() => setDrawer(false)}
                />
                <motion.div
                  animate={{ x: 0 }}
                  aria-label="Navegação"
                  aria-modal="true"
                  className="absolute inset-y-2 left-2 z-50 w-[272px] max-w-[calc(100%-3rem)] overflow-hidden rounded-2xl border bg-sidebar shadow-lg/10 outline-none @3xl:hidden"
                  exit={{ x: "-110%" }}
                  initial={{ x: "-110%" }}
                  ref={drawerRef}
                  role="dialog"
                  tabIndex={-1}
                  transition={spring}
                >
                  <SidebarBody
                    {...sidebarProps}
                    collapsed={false}
                    onClose={() => setDrawer(false)}
                  />
                </motion.div>
              </>
            )}
          </AnimatePresence>

          <div className="flex min-w-0 flex-1 flex-col @3xl:py-2 @3xl:pe-2">
            <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background @3xl:rounded-2xl @3xl:border @3xl:shadow-xs/5">
              <header className="flex h-13 shrink-0 items-center gap-2 border-b px-3 @3xl:px-4">
                <Button
                  aria-label="Abrir menu"
                  className="@3xl:hidden"
                  onClick={() =>
                    innerHeight < 600 ? go("buscar") : setDrawer(true)
                  }
                  size="icon-sm"
                  variant="ghost"
                >
                  <MenuIcon />
                </Button>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        aria-expanded={!collapsed}
                        aria-label={
                          collapsed
                            ? "Expandir barra lateral"
                            : "Recolher barra lateral"
                        }
                        className="hidden @3xl:inline-flex"
                        onClick={() => setCollapsed((c) => !c)}
                        size="icon-sm"
                        variant="ghost"
                      />
                    }
                  >
                    <PanelLeftIcon />
                  </TooltipTrigger>
                  <TooltipPopup>
                    {collapsed
                      ? "Expandir barra lateral"
                      : "Recolher barra lateral"}
                  </TooltipPopup>
                </Tooltip>
                <span className="h-4 w-px bg-border" />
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
                                href="#"
                                onClick={(e) => e.preventDefault()}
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
              <div
                className="min-h-0 flex-1 overflow-y-auto"
                key={children ? undefined : active}
              >
                {children}
              </div>
            </main>
          </div>
        </div>
      </TooltipProvider>
    </MotionConfig>
  );
}
