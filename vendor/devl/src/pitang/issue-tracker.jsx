// Adapted from devl.dev/blocks/issue-tracker by Sean Brydon, MIT. See vendor/devl/LICENSE.
"use client";
import { ThemeSlot } from "./navigation";
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
} from "motion/react";
import {
  ChevronDownIcon,
  ListFilterIcon,
  PlusIcon,
  SearchIcon,
  UserRoundIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
const avatarTone = {
  blue: "bg-blue-500/14 text-blue-700 dark:text-blue-300",
  orange: "bg-orange-500/14 text-orange-700 dark:text-orange-300",
  teal: "bg-teal-500/16 text-teal-700 dark:text-teal-300",
  violet: "bg-violet-500/16 text-violet-700 dark:text-violet-300",
  rose: "bg-rose-500/14 text-rose-700 dark:text-rose-300",
  amber: "bg-amber-500/18 text-amber-800 dark:text-amber-300",
  emerald: "bg-emerald-500/16 text-emerald-700 dark:text-emerald-300",
  sky: "bg-sky-500/16 text-sky-700 dark:text-sky-300",
};
const dotTone = {
  blue: "bg-blue-500",
  orange: "bg-orange-500",
  teal: "bg-teal-500",
  violet: "bg-violet-500",
  rose: "bg-rose-500",
  amber: "bg-amber-500",
  emerald: "bg-emerald-500",
  sky: "bg-sky-500",
};
const glide = { type: "spring", stiffness: 500, damping: 44 };
const groupTone = {
  backlog: "from-muted/80 to-muted/80 dark:from-muted/60 dark:to-muted/60",
  todo: "from-muted/80 to-muted/80 dark:from-muted/60 dark:to-muted/60",
  in_progress:
    "from-amber-500/6 to-amber-500/6 dark:from-amber-400/7 dark:to-amber-400/7",
  in_review:
    "from-emerald-500/6 to-emerald-500/6 dark:from-emerald-400/7 dark:to-emerald-400/7",
  done: "from-blue-500/6 to-blue-500/6 dark:from-blue-400/7 dark:to-blue-400/7",
};
import {
  data,
  plan,
  stages,
  normalize,
  status as labels,
  numeric,
  levels,
} from "../../../../src/app/painel/workspace";
import { links, Picker, Pager } from "./navigation";
const STATUSES = [
  ["in_progress", "A desenvolver"],
  ["in_review", "No esperado"],
  ["todo", "Pendentes"],
  ["backlog", "Sem vivência"],
  ["done", "Pontos fortes"],
].map(([id, label]) => ({ id, label }));
const priorityLabel = (v) => "Alvo " + v;
const statusLabel = (s) => STATUSES.find((x) => x.id === s)?.label ?? s;
const initials = (name) =>
  name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
function StatusIcon({ status, className }) {
  const c = cn("size-3.5 shrink-0", className);
  if (status === "backlog")
    return (
      <svg
        aria-hidden
        className={cn(c, "text-muted-foreground")}
        viewBox="0 0 14 14"
      >
        <circle
          cx="7"
          cy="7"
          fill="none"
          r="5.5"
          stroke="currentColor"
          strokeDasharray="2.2 1.8"
          strokeWidth="1.5"
        />
      </svg>
    );
  if (status === "todo")
    return (
      <svg
        aria-hidden
        className={cn(c, "text-muted-foreground")}
        viewBox="0 0 14 14"
      >
        <circle
          cx="7"
          cy="7"
          fill="none"
          r="5.5"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
    );
  if (status === "in_progress")
    return (
      <svg aria-hidden className={cn(c, "text-amber-500")} viewBox="0 0 14 14">
        <circle
          cx="7"
          cy="7"
          fill="none"
          r="5.5"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path d="M7 3.5 A3.5 3.5 0 0 1 7 10.5 Z" fill="currentColor" />
      </svg>
    );
  if (status === "in_review")
    return (
      <svg
        aria-hidden
        className={cn(c, "text-emerald-500")}
        viewBox="0 0 14 14"
      >
        <circle
          cx="7"
          cy="7"
          fill="none"
          r="5.5"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path d="M7 3.5 A3.5 3.5 0 1 1 3.5 7 L7 7 Z" fill="currentColor" />
      </svg>
    );
  return (
    <svg aria-hidden className={cn(c, "text-blue-500")} viewBox="0 0 14 14">
      <circle cx="7" cy="7" fill="currentColor" r="6.25" />
      <path
        d="M4.4 7.2 6.2 9 9.7 5.3"
        fill="none"
        stroke="white"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}
function PriorityIcon({ priority, className }) {
  if (priority === 1)
    return (
      <span
        aria-hidden
        className={cn(
          "flex size-3.5 shrink-0 items-center justify-center rounded-[calc(var(--radius)*0.3)] bg-orange-500 font-bold text-[10px] text-white leading-none",
          className,
        )}
      >
        !
      </span>
    );
  if (priority === 0)
    return (
      <svg
        aria-hidden
        className={cn("size-3.5 shrink-0 text-muted-foreground", className)}
        viewBox="0 0 14 14"
      >
        {[2.5, 6, 9.5].map((x) => (
          <rect
            fill="currentColor"
            height="1.5"
            key={x}
            opacity="0.7"
            rx="0.75"
            width="2"
            x={x}
            y="6.25"
          />
        ))}
      </svg>
    );
  const filled = 5 - priority;
  return (
    <svg
      aria-hidden
      className={cn("size-3.5 shrink-0 text-foreground/80", className)}
      viewBox="0 0 14 14"
    >
      {[0, 1, 2].map((i) => (
        <rect
          fill="currentColor"
          height={4 + i * 3}
          key={i}
          opacity={i < filled ? 1 : 0.22}
          rx="1"
          width="3"
          x={1.5 + i * 4}
          y={11.5 - (4 + i * 3)}
        />
      ))}
    </svg>
  );
}
function PersonAvatar({ person, size = "size-5" }) {
  if (!person)
    return (
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full border border-muted-foreground/50 border-dashed text-muted-foreground",
          size,
        )}
      >
        <UserRoundIcon className="size-2.5" />
      </span>
    );
  return (
    <Avatar className={size}>
      <AvatarFallback
        className={cn("font-medium text-[9px]", avatarTone[person.tone])}
      >
        {initials(person.name)}
      </AvatarFallback>
    </Avatar>
  );
}
export function IssueTracker({
  route,
  open,
  go,
  p,
  s,
  filter,
  setFilter,
  upload,
  invite,
}) {
  const stack = route === "stack",
    pdi = route === "plano";
  const [query, change] = useState(""),
    [collapsed, setCollapsed] = useState(new Set()),
    [searchOpen, setSearchOpen] = useState(false),
    [cursor, setCursor] = useState(""),
    [page, toPage] = useState(0),
    [height, measure] = useState(0),
    [palette, show] = useState(false);
  const rootRef = useRef(null),
    searchRef = useRef(null),
    mobileSearchRef = useRef(null),
    listRef = useRef(null),
    rowRefs = useRef(new Map());
  useEffect(() => {
    const ob = new ResizeObserver(([box]) => measure(box.contentRect.height));
    ob.observe(listRef.current);
    return () => ob.disconnect();
  }, []);
  const setQuery = (q) => {
    change(q);
    toPage(0);
  };
  const focusSearch = () =>
    requestAnimationFrame(() =>
      [searchRef.current, mobileSearchRef.current]
        .find((el) => el?.offsetWidth)
        ?.focus(),
    );
  const focusRow = (id) => rowRefs.current.get(id)?.focus();
  const title = links.find((l) => l.id === route).label;
  const lists = pdi ? plan(s) : {};
  const opts = pdi
    ? Object.keys(lists)
    : stack
      ? ["Todos os grupos", "Pendentes", "Concluídos", "Sem vivência"]
      : [
          "Minha jornada",
          "Pendentes",
          "Explorar",
          "Todas",
          ...stages,
          ...Object.values(labels),
          "Sem vivência",
        ];
  const view = filter || opts[0];
  const waiting = s.done < s.required.length;
  const emptyPlan = pdi && view === "A desenvolver";
  const emptyPending = view === "Pendentes";
  const source = stack ? s.tech.groups : s.items;
  const byView = (key) =>
    pdi
      ? lists[key] || []
      : source.filter((c) => {
          if (stack)
            return (
              key === opts[0] ||
              (key === "Pendentes"
                ? c.missing
                : key === "Concluídos"
                  ? c.valid
                  : !c.missing && !c.valid)
            );
          if (key === "Minha jornada") return c.target;
          if (key === "Todas") return true;
          if (key === "Pendentes")
            return (
              c.target &&
              (invite
                ? c.group
                  ? c.group.missing
                  : c.leader == null
                : c.me == null)
            );
          if (key === "Sem vivência") return c.unavailable;
          return c.relation === key || (c.target && labels[c.status] === key);
        });
  const goView = (k) => {
    setFilter(k);
    setQuery("");
  };
  const issues = byView(view).map((c) => {
    const group = stack ? c : c.group;
    const status = group
      ? group.missing
        ? "todo"
        : !group.valid
          ? "backlog"
          : group.rank > p.nivel + 1
            ? "done"
            : group.rank === p.nivel + 1
              ? "in_review"
              : "in_progress"
      : { forte: "done", esperado: "in_review", desenvolver: "in_progress" }[
          c.status
        ] || (c.unavailable ? "backlog" : numeric(c.v) ? "done" : "todo");
    const initial = group?.rows.findIndex((t) =>
      normalize(t.nome).includes(normalize(query)),
    );
    const info = group
      ? group.label
      : c.target
        ? "Alvo " + c.target
        : "Opcional";
    return {
      id: c.id,
      title: c.nome,
      status,
      priority: group ? p.nivel + 1 : c.target || 0,
      labels: group
        ? ["Stack técnica", info]
        : [c.relation, data.disc[c.disc].curto],
      due: group
        ? group.rows.length - group.missing + " / " + group.rows.length
        : info,
      created: group
        ? group.valid
          ? group.label
          : "—"
        : numeric(c.v)
          ? String(c.v) + " / 4"
          : "—",
      group,
      initial,
      description: c.frase,
      assignee: c.me != null || group?.valid ? p : null,
    };
  });
  const filtered = issues.filter(
    (i) =>
      normalize([i.title, i.id, i.description, ...i.labels].join(" ")).includes(
        normalize(query),
      ) || i.initial >= 0,
  );
  const all = STATUSES.map((g) => ({
    ...g,
    items: filtered.filter((i) => i.status === g.id),
  })).filter((g) => g.items.length);
  const pages = [[]];
  let room = height - 42;
  for (const g of all) {
    let start = 0;
    do {
      if (room < 76 && pages.at(-1).length) {
        pages.push([]);
        room = height - 42;
      }
      const chunk = collapsed.has(g.id)
        ? g.items
        : g.items.slice(
            start,
            start + Math.max(1, Math.floor((room - 36) / 40)),
          );
      pages.at(-1).push({ ...g, items: chunk, count: g.items.length });
      room -= 36 + (collapsed.has(g.id) ? 0 : chunk.length * 40);
      start += chunk.length;
    } while (start < g.items.length);
  }
  const index = Math.min(pages.length - 1, page);
  const groups = pages[index],
    flat = groups.flatMap((g) => (collapsed.has(g.id) ? [] : g.items));
  const setOpenId = (id) => {
    const item = issues.find((i) => i.id === id);
    if (item)
      open(
        item.group
          ? { kind: "task", id, initial: Math.max(0, item.initial) }
          : { kind: "rate", id },
      );
  };
  const label = (name) => ({
    name,
    tone:
      { Base: "teal", Casa: "blue", Ponte: "orange", Básico: "violet" }[name] ||
      "rose",
  });
  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      show(false);
    }
    if (e.target.closest("input,textarea")) return;
    if (e.key === "/") {
      e.preventDefault();
      setSearchOpen(true);
      focusSearch();
    }
    if (e.ctrlKey && e.key === "k") {
      e.preventDefault();
      show(true);
    }
    if (["j", "k", "ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      focusRow(
        flat[
          Math.max(
            0,
            Math.min(
              flat.length - 1,
              flat.findIndex((i) => i.id === cursor) +
                (["j", "ArrowDown"].includes(e.key) ? 1 : -1),
            ),
          )
        ]?.id,
      );
    }
  };
  const className = "tracker";
  return (
    <MotionConfig reducedMotion="user">
      <div
        className={cn(
          "@container relative isolate flex h-[760px] w-full overflow-hidden bg-sidebar text-foreground text-sm outline-none",
          className,
        )}
        onKeyDown={onKeyDown}
        ref={rootRef}
        tabIndex={-1}
      >
        <main className="relative flex min-w-0 flex-1 overflow-hidden bg-background @5xl:my-2 @5xl:me-2 @5xl:rounded-2xl @5xl:border @5xl:shadow-xs/5">
          <section aria-label={title} className="flex min-w-0 flex-1 flex-col">
            <header className="flex h-13 shrink-0 items-center gap-2 border-b px-3 @lg:px-4">
              <h1 className="font-semibold">{title}</h1>
              <span className="text-muted-foreground text-xs tabular-nums">
                {filtered.length}
              </span>
              <div className="ms-auto hidden items-center gap-3 text-xs text-muted-foreground @4xl:flex">
                <span>
                  {issues.filter((i) => i.status !== "todo").length} de{" "}
                  {issues.length} {stack ? "grupos avaliados" : "avaliadas"}
                </span>
                <span>{levels[p.nivel]}</span>
              </div>
              <div className="ms-auto flex items-center gap-1.5 @4xl:ms-0">
                <Button
                  aria-label="Buscar"
                  aria-pressed={searchOpen}
                  className="@2xl:hidden"
                  onClick={() => {
                    setSearchOpen((v) => !v);
                    if (!searchOpen) focusSearch();
                    else setQuery("");
                  }}
                  size="icon-sm"
                  variant="ghost"
                >
                  <SearchIcon />
                </Button>
                <label className="hidden h-8 w-36 @6xl:w-52 items-center gap-2 rounded-lg border bg-background px-2.5 text-muted-foreground shadow-xs/5 transition-shadow focus-within:border-ring/60 focus-within:ring-3 focus-within:ring-ring/16 @2xl:flex dark:bg-input/32">
                  <SearchIcon className="size-3.5 shrink-0" />
                  <input
                    aria-label="Buscar por nome ou ID"
                    className="min-w-0 flex-1 bg-transparent text-foreground text-sm outline-none placeholder:text-muted-foreground"
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown" || e.key === "Enter") {
                        e.preventDefault();
                        if (flat[0]) focusRow(flat[0].id);
                      }
                      if (e.key === "Escape") {
                        setQuery("");
                        setSearchOpen(false);
                      }
                    }}
                    placeholder="Buscar por nome ou ID"
                    ref={searchRef}
                    value={query}
                  />
                  {query ? (
                    <button
                      aria-label="Limpar busca"
                      className="-me-1.5 flex size-6 cursor-pointer items-center justify-center rounded-md outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => setQuery("")}
                      type="button"
                    >
                      <XIcon className="size-3.5" />
                    </button>
                  ) : (
                    <Kbd>/</Kbd>
                  )}
                </label>
                {(stack || invite) && (
                  <Button
                    aria-label="Filtros"
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => show(true)}
                  >
                    <ListFilterIcon />
                  </Button>
                )}
                <ThemeSlot />
                <Button
                  size="sm"
                  aria-label={
                    invite
                      ? "Enviar avaliação"
                      : stack
                        ? "Importar XLSX"
                        : "Filtros"
                  }
                  onClick={() =>
                    invite
                      ? open({ kind: "submit" })
                      : stack
                        ? upload()
                        : show(true)
                  }
                >
                  {invite || stack ? <PlusIcon /> : <ListFilterIcon />}
                  <span className="hidden @lg:inline">
                    {invite
                      ? "Enviar avaliação"
                      : stack
                        ? "Importar XLSX"
                        : "Filtros"}
                  </span>
                </Button>
              </div>
            </header>

            {searchOpen && (
              <div className="flex h-11 shrink-0 items-center gap-2 border-b px-4 @2xl:hidden">
                <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
                <input
                  aria-label="Buscar"
                  className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.target.blur();
                    }
                    if (e.key === "Escape") {
                      setQuery("");
                      setSearchOpen(false);
                    }
                  }}
                  placeholder="Buscar por nome ou ID"
                  ref={mobileSearchRef}
                  value={query}
                />
                <Button
                  aria-label="Fechar busca"
                  onClick={() => {
                    setQuery("");
                    setSearchOpen(false);
                  }}
                  size="icon-xs"
                  variant="ghost"
                >
                  <XIcon />
                </Button>
              </div>
            )}
            <div className="tracker-hint">
                <strong>{view} · </strong>
                {pdi ? "Abra uma competência para ver o que praticar."
                  : stack || (p.papel === "DV" && view === "Casa") ? "Abra um grupo e avalie cada atividade de 0 a 3."
                  : p.papel === "DV" ? "Abra um item para avaliar a competência ou as atividades do grupo."
                  : "Abra uma competência e escolha o nível de 1 a 4."}
            </div>
            <div
              aria-label={groups.length ? view : undefined}
              aria-multiselectable={groups.length ? true : undefined}
              className="relative min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]"
              ref={listRef}
              role={groups.length ? "grid" : undefined}
            >
              {groups.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                  <span className="flex size-10 items-center justify-center rounded-xl border bg-card text-muted-foreground shadow-xs/5">
                    <SearchIcon className="size-5" />
                  </span>
                  <p className="mt-3 font-medium">
                    {query ? "Nenhum resultado" : emptyPlan ? "Nenhuma nota abaixo do esperado" : emptyPending ? "Tudo respondido" : "Nenhum item neste filtro"}
                  </p>
                  <p className="mt-1 text-muted-foreground text-xs">
                    {query ? "Confira o nome ou o código da competência." : emptyPlan
                      ? waiting ? "Termine a avaliação para completar seu plano." : "Veja suas respostas e compare as notas com o nível esperado."
                      : emptyPending ? "Você pode revisar as respostas a qualquer momento." : "Escolha outro filtro para ver mais itens."}
                  </p>
                  <Button size="sm" variant="outline" className="mt-3" onClick={() => {
                    if (query) setQuery("");
                    else if (emptyPlan) go("competencias", waiting ? "Pendentes" : "");
                    else if (emptyPending) goView(opts[0]);
                    else show(true);
                  }}>
                    {query ? "Limpar busca" : emptyPlan && waiting ? "Ver pendentes" : emptyPlan || emptyPending ? "Revisar respostas" : "Escolher filtro"}
                  </Button>
                </div>
              ) : (
                <LayoutGroup
                  id={`issues-${view}-${query}`}
                  key={`${view}-${query}`}
                >
                  {groups.map((g) => {
                    const isCollapsed = collapsed.has(g.id);
                    return (
                      <div key={g.id} role="rowgroup">
                        <div
                          className={cn(
                            "sticky top-0 z-10 flex h-9 items-center gap-2 border-b bg-background bg-linear-to-r ps-3 pe-2 @lg:ps-4",
                            groupTone[g.id],
                          )}
                          role="row"
                        >
                          <span className="contents" role="gridcell">
                            <button
                              aria-expanded={!isCollapsed}
                              className="flex cursor-pointer items-center gap-2 rounded outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              onClick={() =>
                                setCollapsed((c) => {
                                  const next = new Set(c);
                                  if (next.has(g.id)) next.delete(g.id);
                                  else next.add(g.id);
                                  return next;
                                })
                              }
                              type="button"
                            >
                              <ChevronDownIcon
                                className={cn(
                                  "size-3.5 text-muted-foreground transition-transform duration-200",
                                  isCollapsed && "-rotate-90",
                                )}
                              />
                              <StatusIcon status={g.id} />
                              <span className="font-medium text-[13px]">
                                {g.label}
                              </span>
                              <span className="text-muted-foreground text-xs tabular-nums">
                                {g.count}
                              </span>
                            </button>
                          </span>
                          {g.id !== "done" && (
                            <span className="contents" role="gridcell">
                              <Button
                                aria-label={`Avaliar em ${g.label}`}
                                className="ms-auto"
                                onClick={() => setOpenId(g.items[0].id)}
                                size="icon-xs"
                                variant="ghost"
                              >
                                <PlusIcon />
                              </Button>
                            </span>
                          )}
                        </div>
                        {!isCollapsed && (
                          <ul role="none">
                            <AnimatePresence initial={false} key={index}>
                              {g.items.map((issue) => {
                                const isCursor = issue.id === cursor;
                                const a = issue.assignee
                                  ? { name: p.name, tone: "teal" }
                                  : undefined;
                                return (
                                  <motion.li
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    initial={{ opacity: 0 }}
                                    key={issue.id}
                                    layout="position"
                                    layoutId={issue.id}
                                    role="none"
                                    transition={{
                                      layout: glide,
                                      opacity: { duration: 0.15 },
                                    }}
                                  >
                                    <div
                                      aria-label={`${issue.id} ${issue.title || "Sem título"}`}
                                      onKeyDown={(e) => {
                                        if (
                                          e.key === "Enter" ||
                                          e.key === " "
                                        ) {
                                          e.preventDefault();
                                          setOpenId(issue.id);
                                        }
                                      }}
                                      className={cn(
                                        "entry group/row relative flex h-10 cursor-pointer items-center gap-2.5 border-b border-border/60 ps-3 pe-3 outline-none @lg:ps-4",
                                        isCursor
                                          ? "bg-accent"
                                          : "hover:bg-accent/50",
                                      )}
                                      onClick={() => {
                                        setCursor(issue.id);
                                        setOpenId(issue.id);
                                      }}
                                      onFocus={() => setCursor(issue.id)}
                                      ref={(el) => {
                                        if (el)
                                          rowRefs.current.set(issue.id, el);
                                        else rowRefs.current.delete(issue.id);
                                      }}
                                      role="row"
                                      tabIndex={
                                        issue.id ===
                                        (flat.some((i) => i.id === cursor)
                                          ? cursor
                                          : flat[0]?.id)
                                          ? 0
                                          : -1
                                      }
                                    >
                                      {isCursor && (
                                        <span className="absolute inset-y-0 left-0 w-0.5 bg-foreground/70" />
                                      )}
                                      <span className="hidden w-4 @lg:block" />
                                      <span
                                        title={priorityLabel(issue.priority)}
                                      >
                                        <PriorityIcon
                                          priority={issue.priority}
                                        />
                                      </span>
                                      <span className="hidden w-16 shrink-0 font-mono text-muted-foreground text-xs @xl:block">
                                        {issue.id}
                                      </span>
                                      <span title={statusLabel(issue.status)}>
                                        <StatusIcon status={issue.status} />
                                      </span>
                                      <span
                                        className={cn(
                                          "min-w-0 flex-1 truncate font-medium text-[13px]",
                                          !issue.title &&
                                            "font-normal text-muted-foreground italic",
                                          issue.status === "done" &&
                                            "text-muted-foreground",
                                        )}
                                        role="gridcell"
                                        title={issue.title}
                                      >
                                        {issue.title || "Sem título"}
                                      </span>
                                      <span className="hidden shrink-0 items-center gap-1 @3xl:flex">
                                        {issue.labels?.map((lid) => {
                                          const l = label(lid);
                                          return l ? (
                                            <span
                                              className="inline-flex h-5 items-center gap-1 rounded-full border px-1.5 text-[11px] text-muted-foreground"
                                              key={lid}
                                            >
                                              <span
                                                className={cn(
                                                  "size-1.5 rounded-full",
                                                  dotTone[l.tone],
                                                )}
                                              />
                                              {l.name}
                                            </span>
                                          ) : null;
                                        })}
                                      </span>
                                      {issue.due && (
                                        <span
                                          className={cn(
                                            "hidden h-5 shrink-0 items-center gap-1 rounded-full border px-1.5 text-[11px] tabular-nums @2xl:inline-flex",
                                            issue.priority === 1 &&
                                              issue.status !== "done"
                                              ? "border-destructive/30 text-destructive-foreground"
                                              : "text-muted-foreground",
                                          )}
                                        >
                                          {issue.due}
                                        </span>
                                      )}
                                      <span className="hidden w-12 shrink-0 text-right text-muted-foreground text-xs tabular-nums @xl:block">
                                        {issue.created}
                                      </span>
                                      <span title={a?.name ?? "Pendente"}>
                                        <PersonAvatar person={a} />
                                      </span>
                                    </div>
                                  </motion.li>
                                );
                              })}
                            </AnimatePresence>
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </LayoutGroup>
              )}
            </div>

            <Pager index={index} total={pages.length} set={toPage} />
          </section>
        </main>
        {palette && (
          <Picker
            opts={opts}
            view={view}
            count={(key) => byView(key).length}
            goView={goView}
            go={go}
            close={() => show(false)}
            invite={invite}
          />
        )}
      </div>
    </MotionConfig>
  );
}
