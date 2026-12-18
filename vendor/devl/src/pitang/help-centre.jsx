// Adapted from devl.dev/blocks/help-centre by Sean Brydon, MIT. See vendor/devl/LICENSE.
"use client";
import { ThemeSlot } from "./navigation";
import {
  ArrowLeftRightIcon,
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  ClockIcon,
  CornerDownLeftIcon,
  CreditCardIcon,
  FileTextIcon,
  InfoIcon,
  ArrowLeftIcon,
  PlugIcon,
  RocketIcon,
  SearchIcon,
  SearchXIcon,
  ShieldCheckIcon,
  XIcon,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
function useReducedMotionAfterMount() {
  const prefers = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted && Boolean(prefers);
}
const easeOut = [0.23, 1, 0.32, 1];
const press =
  "transition-[color,background-color,box-shadow,scale,border-color] duration-150 ease-out active:scale-[0.97]";
const ring = "outline-none focus-visible:ring-2 focus-visible:ring-ring";
const icons = {
  rocket: <RocketIcon />,
  payments: <ArrowLeftRightIcon />,
  invoices: <FileTextIcon />,
  billing: <CreditCardIcon />,
  security: <ShieldCheckIcon />,
  integrations: <PlugIcon />,
};
const toneTile = {
  sky: "border bg-background text-sky-600 dark:bg-input/32 dark:text-sky-400",
  emerald:
    "border bg-background text-emerald-600 dark:bg-input/32 dark:text-emerald-400",
  amber:
    "border bg-background text-amber-600 dark:bg-input/32 dark:text-amber-400",
  violet:
    "border bg-background text-violet-600 dark:bg-input/32 dark:text-violet-400",
  rose: "border bg-background text-rose-600 dark:bg-input/32 dark:text-rose-400",
  teal: "border bg-background text-teal-600 dark:bg-input/32 dark:text-teal-400",
};
import { data } from "../../../../src/app/painel/workspace";
import { useSize, Pager } from "./navigation";
const categories = [
  ["Primeiros passos", "Quem participa e quais áreas são avaliadas"],
  ["Jornada", "Casa, ponte e competências básicas"],
  ["Avaliação", "Níveis e notas esperadas"],
  ["Resultados", "Como ler o gráfico e escolher o que praticar"],
  ["Construção", "Stack técnica e atuação com IA"],
  ["Liderança", "Revisão e privacidade"],
].map(([name, description], i) => ({
  id: String(i),
  name,
  description,
  icon: Object.keys(icons)[i],
  tone: Object.keys(toneTile)[i],
}));
const guidance = {
  0: ["Como começar minha avaliação?", "Na Visão geral, a demonstração mostra um exemplo. Selecione Iniciar autoavaliação, informe seu papel e escolha o nível que melhor descreve sua prática. As respostas ficam nesta aba."],
  2: ["O que são Base, Casa, Ponte e Básico?", "Base reúne fundamentos de IA. Casa é a sua área principal. Ponte indica a área que você está aprendendo a dominar. Básico reúne o essencial das demais áreas. Em Minha jornada, abra uma etapa para ver suas competências."],
  4: ["O que significa alvo?", "O alvo é o nível esperado para uma competência no seu papel e nível profissional. Uma nota igual ao alvo está no esperado. Acima dele, é um ponto forte. Abaixo, é uma oportunidade de desenvolvimento."],
  5: ["Como ler o gráfico de notas?", "Escolha uma etapa na Visão geral. A linha contínua mostra a nota e a tracejada mostra o alvo. Se houver nota da liderança, ela tem prioridade. Respostas sem vivência contam no progresso, mas não viram nota. Abra o Plano de evolução para ver o que praticar."],
};
const articles = data.como
  .map((item, i) => guidance[i] ?? item)
  .map(([title, text], i) => ({
    id: String(i),
    title,
    summary:
      i === 9
        ? "Cada perfil fica nesta aba. A liderança responde sem acesso às notas pessoais."
        : text,
    categoryId: String([0, 0, 1, 2, 2, 3, 1, 4, 5, 5][i]),
    popular: [2, 3, 5, 7].includes(i),
    minutes: 1,
    updated: "V3",
  }))
  .map((a) => ({ ...a, body: [{ type: "p", text: a.summary }] }));
function slug(s) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
function Mark({ text, query }) {
  const words = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 1);
  if (!words.length) return <>{text}</>;
  const re = new RegExp(
    `(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
    "gi",
  );
  return (
    <>
      {text.split(re).map((part, i) =>
        i % 2 ? (
          <mark
            className="rounded-[calc(var(--radius)*0.3)] bg-warning/25 text-foreground"
            key={i}
          >
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}
function score(a, query) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return 0;
  const title = a.title.toLowerCase();
  const text =
    `${a.summary} ${a.body.map((b) => ("text" in b ? b.text : b.items.join(" "))).join(" ")}`.toLowerCase();
  let s = 0;
  for (const w of words) {
    if (title.includes(w)) s += 3;
    else if (text.includes(w)) s += 1;
    else return 0;
  }
  return s;
}
function search(articles, query) {
  return articles
    .map((a) => ({ a, s: score(a, query) }))
    .filter((x) => x.s > 0)
    .sort((x, y) => y.s - x.s)
    .map((x) => x.a);
}
function SearchBox({
  articles,
  categories,
  onOpen,
  onSearch,
  size,
  initial = "",
}) {
  const [query, setQuery] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const reduce = useReducedMotionAfterMount();
  const results = search(articles, query).slice(0, 5);
  const showList = open && query.trim().length > 0;
  useEffect(() => setActive(-1), [query]);
  const commit = () => {
    if (active >= 0 && results[active]) onOpen(results[active].id);
    else if (query.trim()) onSearch(query.trim());
    setOpen(false);
  };
  const hero = size === "hero";
  return (
    <div
      className="relative w-full"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <div
        className={cn(
          "relative flex items-center rounded-xl border border-input bg-background text-foreground shadow-xs/5 transition-shadow has-focus-visible:border-ring has-focus-visible:ring-[3px] has-focus-visible:ring-ring/24 dark:bg-input/32",
          hero ? "h-12 @lg:h-13" : "h-9",
        )}
      >
        <SearchIcon
          className={cn(
            "pointer-events-none absolute text-muted-foreground",
            hero ? "left-4 size-4.5" : "left-3 size-4",
          )}
        />
        <input
          aria-activedescendant={
            active >= 0 ? `${listId}-${active}` : undefined
          }
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={showList}
          aria-label="Buscar guias"
          className={cn(
            "size-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground/72 [&::-webkit-search-cancel-button]:hidden",
            hero ? "ps-11 pe-11 text-base" : "ps-9 pe-8 text-sm",
          )}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((a) => Math.min(results.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(-1, a - 1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              commit();
            } else if (e.key === "Escape") {
              if (showList) setOpen(false);
              else setQuery("");
            }
          }}
          placeholder={
            hero ? "Buscar uma resposta, por exemplo, “ponte”" : "Buscar"
          }
          role="combobox"
          type="search"
          value={query}
        />
        {query ? (
          <button
            aria-label="Clear search"
            className={cn(
              "absolute flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground",
              ring,
              hero ? "right-3" : "right-1",
            )}
            onClick={() => setQuery("")}
            type="button"
          >
            <XIcon className="size-4" />
          </button>
        ) : (
          hero && (
            <Kbd className="absolute right-4 hidden @lg:inline-flex">/</Kbd>
          )
        )}
      </div>

      <AnimatePresence>
        {showList && (
          <motion.div
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="absolute inset-x-0 top-full z-30 mt-2 origin-top overflow-hidden rounded-xl border bg-popover text-left text-popover-foreground shadow-lg/5"
            exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.1 } }}
            initial={
              reduce ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }
            }
            transition={{ duration: 0.16, ease: easeOut }}
          >
            {results.length ? (
              <ul className="p-1.5" id={listId} role="listbox">
                {results.map((a, i) => {
                  const cat = categories.find((c) => c.id === a.categoryId);
                  return (
                    <li
                      aria-selected={active === i}
                      id={`${listId}-${i}`}
                      key={a.id}
                      role="option"
                    >
                      <button
                        className={cn(
                          "flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left",
                          active === i ? "bg-accent" : "hover:bg-accent/60",
                        )}
                        onClick={() => {
                          onOpen(a.id);
                          setOpen(false);
                        }}
                        onMouseEnter={() => setActive(i)}
                        tabIndex={-1}
                        type="button"
                      >
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4",
                            cat && toneTile[cat.tone],
                          )}
                        >
                          {cat && icons[cat.icon]}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-medium text-sm">
                            <Mark query={query} text={a.title} />
                          </span>
                          <span className="truncate text-muted-foreground text-xs">
                            {cat?.name}
                          </span>
                        </span>
                        {active === i && (
                          <CornerDownLeftIcon className="size-3.5 shrink-0 text-muted-foreground" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div
                className="flex items-center gap-2.5 px-4 py-3.5 text-muted-foreground text-sm"
                id={listId}
                role="listbox"
              >
                <SearchXIcon className="size-4" /> No articles match “
                {query.trim()}”
              </div>
            )}
            <button
              className="flex w-full cursor-pointer items-center justify-between gap-2 border-t px-4 py-2.5 text-muted-foreground text-xs hover:bg-accent/60 hover:text-foreground"
              onClick={() => {
                onSearch(query.trim());
                setOpen(false);
              }}
              tabIndex={-1}
              type="button"
            >
              <span className="truncate">
                See all results for “
                <span className="font-medium text-foreground">
                  {query.trim()}
                </span>
                ”
              </span>
              <Kbd>↵</Kbd>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
function ArticleRow({ article, category, query = "", onOpen }) {
  return (
    <li>
      <button
        className={cn(
          "group/row flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-3 text-left hover:bg-accent/60",
          ring,
          press,
          "active:scale-[0.99]",
        )}
        onClick={onOpen}
        type="button"
      >
        <FileTextIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-medium">
            <Mark query={query} text={article.title} />
          </span>
          <span className="line-clamp-2 text-pretty text-muted-foreground text-xs leading-5">
            <Mark query={query} text={article.summary} />
          </span>
          {category && (
            <span className="mt-1 text-muted-foreground text-xs">
              {category.name}
            </span>
          )}
        </span>
        <ChevronRightIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground/60 transition-transform duration-150 ease-out [@media(hover:hover)]:group-hover/row:translate-x-0.5" />
      </button>
    </li>
  );
}
export function HelpCentre({ go: navigate }) {
  const productName = "Pitang",
    className = "help",
    popularSearches = ["IA", "ponte", "alvos", "stack", "revisão"];
  const [width, height] = useSize(),
    [page, to] = useState(0);
  const columns = width < 512 ? 1 : width < 896 ? 2 : 3;
  const limit =
    columns *
    Math.max(
      1,
      Math.min(
        6 / columns,
        Math.floor((height - (height < 570 ? 216 : 425)) / 132),
      ),
    );
  const start = Math.min(page, Math.ceil(6 / limit) - 1);
  const reduce = useReducedMotionAfterMount();
  const [view, setView] = useState({ name: "home" });
  const [heroKey, setHeroKey] = useState(0);
  const scrollRef = useRef(null);
  const articleRef = useRef(null);
  const go = (v) => {
    to(0);
    setView(v);
    scrollRef.current?.scrollTo({ top: 0 });
  };
  const cat = (id) => categories.find((c) => c.id === id);
  const count = (id) => articles.filter((a) => a.categoryId === id).length;
  const article =
    view.name === "article"
      ? articles.find((a) => a.id === view.id)
      : undefined;
  const crumbs = (items) => {
    const parent = [...items]
      .reverse()
      .find((c) => c.onClick && c !== items[items.length - 1]);
    return (
      <>
        {parent && (
          <button
            className={cn(
              "-ms-1 flex w-fit cursor-pointer items-center gap-0.5 rounded text-muted-foreground text-xs hover:text-foreground @lg:hidden",
              ring,
            )}
            onClick={parent.onClick}
            type="button"
          >
            <ChevronLeftIcon className="size-4" /> {parent.label}
          </button>
        )}
        <nav
          aria-label="Breadcrumb"
          className="hidden min-w-0 items-center gap-1 text-muted-foreground text-xs @lg:flex"
        >
          {items.map((c, i) => (
            <span className="flex min-w-0 items-center gap-1" key={c.label}>
              {i > 0 && (
                <ChevronRightIcon className="size-3.5 shrink-0 opacity-60" />
              )}
              {c.onClick ? (
                <button
                  className={cn(
                    "cursor-pointer truncate rounded hover:text-foreground",
                    ring,
                  )}
                  onClick={c.onClick}
                  type="button"
                >
                  {c.label}
                </button>
              ) : (
                <span aria-current="page" className="truncate text-foreground">
                  {c.label}
                </span>
              )}
            </span>
          ))}
        </nav>
      </>
    );
  };
  const rail = (activeCat, activeArticle) => (
    <nav
      aria-label="Assuntos"
      className="sticky top-0 hidden w-52 shrink-0 self-start pt-11 @4xl:block"
    >
      <p className="mb-2 px-2 font-medium text-xs">Assuntos</p>
      <ul className="flex flex-col gap-px">
        {categories.map((tc) => {
          const on = tc.id === activeCat;
          const inCat =
            on && activeArticle
              ? articles.filter((a) => a.categoryId === tc.id)
              : [];
          return (
            <li key={tc.id}>
              <button
                aria-current={on && !activeArticle ? "page" : undefined}
                className={cn(
                  "flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-md px-2 text-left [&_svg]:size-4",
                  ring,
                  on
                    ? "bg-accent font-medium text-foreground"
                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                )}
                onClick={() => go({ name: "category", id: tc.id })}
                type="button"
              >
                <span
                  className={cn(
                    "shrink-0",
                    on ? "text-foreground" : "opacity-80",
                  )}
                >
                  {icons[tc.icon]}
                </span>
                <span className="truncate">{tc.name}</span>
              </button>
              {inCat.length > 0 && (
                <ul className="my-1 ms-4 flex flex-col border-l ps-2">
                  {inCat.map((a) => (
                    <li key={a.id}>
                      <button
                        aria-current={
                          a.id === activeArticle ? "page" : undefined
                        }
                        className={cn(
                          "w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-xs leading-5",
                          ring,
                          a.id === activeArticle
                            ? "font-medium text-foreground"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                        onClick={() => go({ name: "article", id: a.id })}
                        type="button"
                      >
                        {a.title}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
  let body;
  if (view.name === "home") {
    const popular = articles.filter((a) => a.popular);
    body = (
      <>
        <section className="help-hero border-b bg-muted/30 px-4 pt-12 pb-10 @2xl:pt-16 @2xl:pb-14">
          <div className="mx-auto flex max-w-xl flex-col items-center gap-5 text-center">
            <div className="flex flex-col gap-1.5">
              <h1 className="text-balance font-heading font-semibold text-2xl tracking-tight @2xl:text-3xl">
                Como funciona
              </h1>
              <p className="text-pretty text-muted-foreground">
                Busque nos {articles.length} guias da {productName} ou escolha
                um assunto.
              </p>
            </div>
            <SearchBox
              articles={articles}
              categories={categories}
              key={heroKey}
              onOpen={(id) => go({ name: "article", id })}
              onSearch={(q) => go({ name: "results", query: q })}
              size="hero"
            />
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
              <span className="text-muted-foreground">Popular:</span>
              {popularSearches.map((p) => (
                <button
                  className={cn(
                    "h-7 cursor-pointer rounded-full border bg-background px-2.5 text-muted-foreground hover:border-foreground/20 hover:text-foreground dark:bg-input/32",
                    ring,
                    press,
                  )}
                  key={p}
                  onClick={() => go({ name: "results", query: p })}
                  type="button"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </section>

        <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 @2xl:px-8">
          <section aria-labelledby="hc-cats" className="flex flex-col gap-3">
            <h2 className="font-medium" id="hc-cats">
              Por assunto
            </h2>
            <ul className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @4xl:grid-cols-3">
              {categories
                .slice(start * limit, (start + 1) * limit)
                .map((c, i) => (
                  <motion.li
                    animate={{ opacity: 1, y: 0 }}
                    initial={reduce ? false : { opacity: 0, y: 6 }}
                    key={c.id}
                    transition={{
                      duration: 0.25,
                      ease: easeOut,
                      delay: Math.min(i, 6) * 0.03,
                    }}
                  >
                    <button
                      className={cn(
                        "group/cat flex h-full w-full cursor-pointer items-start gap-3.5 rounded-xl border bg-card p-4 text-left hover:border-foreground/16 hover:bg-accent/32",
                        ring,
                        press,
                        "active:scale-[0.98]",
                      )}
                      onClick={() => go({ name: "category", id: c.id })}
                      type="button"
                    >
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-lg shadow-xs/5 [&_svg]:size-4",
                          toneTile[c.tone],
                        )}
                      >
                        {icons[c.icon]}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="flex items-center justify-between gap-2 font-medium">
                          {c.name}
                          <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground/0 transition-[color,translate] duration-150 ease-out [@media(hover:hover)]:group-hover/cat:translate-x-0.5 [@media(hover:hover)]:group-hover/cat:text-muted-foreground" />
                        </span>
                        <span className="text-muted-foreground text-xs leading-5">
                          {c.description}
                        </span>
                        <span className="mt-1 text-muted-foreground text-xs tabular-nums">
                          {count(c.id)} {count(c.id) === 1 ? "guia" : "guias"}
                        </span>
                      </span>
                    </button>
                  </motion.li>
                ))}
            </ul>
            <Pager index={start} total={Math.ceil(6 / limit)} set={to} />
          </section>

          <section
            hidden={height < 1030 || width < 896}
            aria-labelledby="hc-popular"
            className="flex flex-col gap-3"
          >
            <h2 className="font-medium" id="hc-popular">
              Guias populares
            </h2>
            <ul className="grid grid-cols-1 divide-y overflow-hidden rounded-xl border bg-card [&_button]:rounded-none [&_button]:px-4 @3xl:grid-cols-2 @3xl:divide-y-0 @3xl:[&>li:nth-child(n+3)]:border-t @3xl:[&>li:nth-child(even)]:border-s">
              {popular.map((a) => (
                <ArticleRow
                  article={a}
                  category={cat(a.categoryId)}
                  key={a.id}
                  onOpen={() => go({ name: "article", id: a.id })}
                />
              ))}
            </ul>
          </section>
        </div>
      </>
    );
  } else if (view.name === "category" || view.name === "results") {
    const c = view.name === "category" ? cat(view.id) : undefined;
    const list =
      view.name === "category"
        ? articles.filter((a) => a.categoryId === view.id)
        : search(articles, view.query);
    body = (
      <div className="mx-auto flex w-full max-w-6xl gap-10 px-4 py-8 @2xl:px-8 @2xl:py-10">
        {rail(c?.id)}
        <div className="flex min-w-0 max-w-2xl flex-1 flex-col">
          {crumbs([
            { label: "Como funciona", onClick: () => go({ name: "home" }) },
            { label: c ? c.name : "Busca" },
          ])}
          <div className="mt-5 flex items-start gap-4 border-b pb-6">
            {c && (
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-lg shadow-xs/5 [&_svg]:size-5",
                  toneTile[c.tone],
                )}
              >
                {icons[c.icon]}
              </span>
            )}
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="text-balance font-heading font-semibold text-2xl tracking-tight">
                {c ? (
                  c.name
                ) : (
                  <>
                    Resultados para “{view.name === "results" ? view.query : ""}
                    ”
                  </>
                )}
              </h1>
              <p className="text-pretty text-muted-foreground">
                {c
                  ? c.description
                  : `${list.length} ${list.length === 1 ? "guia" : "guias"} na busca`}
              </p>
              {c && (
                <p className="mt-1 text-muted-foreground text-xs tabular-nums">
                  {list.length} {list.length === 1 ? "guia" : "guias"} · versão{" "}
                  {list[0]?.updated ?? "recently"}
                </p>
              )}
            </div>
          </div>
          {list.length ? (
            <ul className="mt-6 divide-y overflow-hidden rounded-xl border bg-card [&_button]:rounded-none [&_button]:px-4">
              {list.map((a) => (
                <ArticleRow
                  article={a}
                  category={
                    view.name === "results" ? cat(a.categoryId) : undefined
                  }
                  key={a.id}
                  onOpen={() => go({ name: "article", id: a.id })}
                  query={view.name === "results" ? view.query : ""}
                />
              ))}
            </ul>
          ) : (
            <div className="mt-6 flex flex-col items-center gap-4 rounded-xl border border-dashed px-6 py-12 text-center">
              <span className="flex size-10 items-center justify-center rounded-lg border bg-background text-muted-foreground shadow-xs/5 dark:bg-input/32">
                <SearchXIcon className="size-4.5" />
              </span>
              <div className="flex max-w-xs flex-col gap-1">
                <span className="font-medium">Nenhum resultado</span>
                <span className="text-pretty text-muted-foreground text-xs">
                  Tente outra palavra.
                </span>
              </div>
              <div className="flex gap-2">
                <Button
                  className={press}
                  onClick={() => go({ name: "home" })}
                  size="sm"
                  variant="outline"
                >
                  Ver assuntos
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  } else if (article) {
    const c = cat(article.categoryId);
    const related = articles
      .filter((a) => a.categoryId === article.categoryId && a.id !== article.id)
      .slice(0, 3);
    let step = 0;
    body = (
      <div className="mx-auto flex w-full max-w-6xl gap-10 px-4 py-8 @2xl:px-8 @2xl:py-10">
        {rail(article.categoryId, article.id)}
        <article
          className="flex min-w-0 max-w-2xl flex-1 flex-col"
          ref={articleRef}
        >
          {crumbs([
            { label: "Como funciona", onClick: () => go({ name: "home" }) },
            {
              label: c?.name ?? "",
              onClick: () => go({ name: "category", id: article.categoryId }),
            },
            { label: article.title },
          ])}
          <header className="mt-5 border-b pb-6">
            <h1 className="text-balance font-heading font-semibold text-2xl tracking-tight @2xl:text-3xl">
              {article.title}
            </h1>
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-muted-foreground text-xs">
              <span className="flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-foreground font-medium text-[10px] text-background">
                  {productName.slice(0, 1)}
                </span>
                <span>
                  Guia da{" "}
                  <span className="font-medium text-foreground">
                    {productName}
                  </span>
                </span>
              </span>
              <span aria-hidden className="text-border">
                |
              </span>
              <span>Versão {article.updated}</span>
              <span className="flex items-center gap-1 tabular-nums">
                <ClockIcon className="size-3.5" /> {article.minutes} min de
                leitura
              </span>
            </div>
          </header>

          <div className="mt-6 flex flex-col gap-4 text-[15px] text-foreground/90 leading-7">
            {article.body.map((b, i) => {
              if (b.type === "p")
                return (
                  <p className="text-pretty" key={i}>
                    {b.text}
                  </p>
                );
              if (b.type === "h2")
                return (
                  <h2
                    className="mt-6 scroll-mt-6 font-heading font-semibold text-foreground text-lg tracking-tight first:mt-0"
                    data-heading={slug(b.text)}
                    id={`hc-${slug(b.text)}`}
                    key={i}
                  >
                    {b.text}
                  </h2>
                );
              if (b.type === "list")
                return (
                  <ul className="flex flex-col gap-2" key={i}>
                    {b.items.map((it) => {
                      const [lead, ...rest] = it.split(": ");
                      return (
                        <li className="flex gap-3" key={it}>
                          <span
                            aria-hidden
                            className="mt-[0.7rem] size-1.5 shrink-0 rounded-full bg-foreground/40"
                          />
                          <span className="text-pretty">
                            {rest.length ? (
                              <>
                                <span className="font-medium text-foreground">
                                  {lead}:
                                </span>{" "}
                                {rest.join(": ")}
                              </>
                            ) : (
                              it
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                );
              if (b.type === "steps") {
                step = 0;
                return (
                  <ol className="flex flex-col gap-3.5" key={i}>
                    {b.items.map((it) => {
                      step += 1;
                      return (
                        <li className="relative flex gap-3.5" key={it}>
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-full border bg-background font-medium text-xs tabular-nums shadow-xs/5">
                            {step}
                          </span>
                          <span className="text-pretty pt-px leading-6">
                            {it}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                );
              }
              return (
                <div
                  className={cn(
                    "flex gap-3 rounded-lg border-s-2 px-4 py-3 text-sm leading-6",
                    b.tone === "info"
                      ? "border-info bg-info/6 dark:bg-info/10"
                      : "border-warning bg-warning/8 dark:bg-warning/10",
                  )}
                  key={i}
                  role="note"
                >
                  {b.tone === "info" ? (
                    <InfoIcon className="mt-1 size-4 shrink-0 text-info-foreground" />
                  ) : (
                    <CircleAlertIcon className="mt-1 size-4 shrink-0 text-warning-foreground" />
                  )}
                  <p className="text-pretty">{b.text}</p>
                </div>
              );
            })}
          </div>
          {related.length > 0 && (
            <section
              aria-labelledby="hc-related"
              className="mt-10 flex flex-col gap-3"
            >
              <h2 className="font-medium" id="hc-related">
                Guias relacionados
              </h2>
              <ul className="divide-y overflow-hidden rounded-xl border bg-card [&_button]:rounded-none [&_button]:px-4">
                {related.map((a) => (
                  <ArticleRow
                    article={a}
                    key={a.id}
                    onOpen={() => go({ name: "article", id: a.id })}
                  />
                ))}
              </ul>
            </section>
          )}
        </article>
      </div>
    );
  }
  const viewKey =
    view.name === "article"
      ? `a-${view.id}`
      : view.name === "category"
        ? `c-${view.id}`
        : view.name === "results"
          ? `r-${view.query}`
          : "home";
  return (
    <div
      className={cn(
        "@container relative isolate flex h-[760px] w-full flex-col overflow-hidden bg-background text-foreground text-sm",
        className,
      )}
      onKeyDown={(e) => {
        const t = e.target;
        if (e.key === "/" && !t.closest("input, textarea")) {
          e.preventDefault();
          e.currentTarget.querySelector('input[role="combobox"]')?.focus();
        }
      }}
    >
      <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4 @2xl:px-6">
        <button
          className={cn(
            "flex shrink-0 cursor-pointer items-center gap-2.5 rounded-lg",
            ring,
          )}
          onClick={() => {
            go({ name: "home" });
            setHeroKey((k) => k + 1);
          }}
          type="button"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <img
              src="/pitang.png"
              alt=""
              className="size-5 brightness-0 invert object-cover object-left"
            />
          </span>
          <span className="font-heading font-semibold">{productName}</span>
          <span className="hidden text-muted-foreground @md:inline">
            Como funciona
          </span>
        </button>
        {view.name !== "home" && (
          <div className="ms-2 hidden w-full max-w-xs @3xl:block">
            <SearchBox
              articles={articles}
              categories={categories}
              initial={view.name === "results" ? view.query : ""}
              key={viewKey}
              onOpen={(id) => go({ name: "article", id })}
              onSearch={(q) => go({ name: "results", query: q })}
              size="compact"
            />
          </div>
        )}
        <div className="ms-auto flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-muted-foreground text-xs @2xl:flex">
            <span className="size-1.5 rounded-full bg-success" /> Guia da
            avaliação
          </span>
          <ThemeSlot />
          {view.name !== "home" && (
            <Button
              aria-label="Busca"
              className="@3xl:hidden"
              onClick={() => go({ name: "home" })}
              size="icon-sm"
              variant="ghost"
            >
              <SearchIcon />
            </Button>
          )}
          <Button
            className={cn(press, "panel-return")}
            aria-label="Voltar ao painel"
            onClick={() => navigate("visao")}
            size="sm"
            variant="outline"
          >
            <ArrowLeftIcon /> Voltar ao painel
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto" ref={scrollRef}>
        <motion.div
          animate={{ opacity: 1, y: 0 }}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
          key={viewKey}
          transition={{ duration: 0.2, ease: easeOut }}
        >
          {body}
        </motion.div>
      </div>
    </div>
  );
}
