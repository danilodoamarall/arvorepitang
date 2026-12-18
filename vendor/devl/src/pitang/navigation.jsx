import { useRef, createContext, useContext, useEffect, useState } from "react";
import {
  ChartSpline,
  Users,
  Layers,
  LifeBuoy,
  UserRound,
  ClipboardList,
  Map,
  UserRoundCheck,
  Route,
  LayoutGrid,
  MenuIcon,
  SettingsIcon,
  XIcon,
  ChevronLeft,
  ChevronRight,
  SearchIcon,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogTitle,
  DialogPopup,
  DialogHeader,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipPopup,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { normalize } from "../../../../src/app/painel/workspace";
export const links = [
  ["visao", "Visão geral", ChartSpline],
  ["jornada", "Minha jornada", Map],
  ["avaliacao", "Autoavaliação", ClipboardList],
  ["competencias", "Competências", LayoutGrid],
  ["stack", "Stack técnica", Layers],
  ["plano", "Plano de evolução", Route],
  ["time", "Meu time", Users],
  ["lideranca", "Liderança", UserRoundCheck],
  ["perfis", "Perfis", UserRound],
  ["ajuda", "Como funciona", LifeBuoy],
].map(([id, label, icon]) => ({ id, label, icon }));
export function Portrait({ p, className = "size-7" }) {
  return (
    <Avatar className={className}>
      {(p.photo || p.labs === "diego") && (
        <AvatarImage
          src={p.photo || "/diego.webp"}
          alt={p.name}
          className="object-cover object-top"
        />
      )}
      <AvatarFallback className="bg-teal-500/16 text-teal-800 dark:text-teal-400">
        {p.name
          .trim()
          .split(/\s+/)
          .map((s) => s[0])
          .join("")
          .slice(0, 2)
          .toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}
// Shared across routes so the active section changes without remounting navigation.
// Rail adapted from Devl's revenue-overview block by Sean Brydon (MIT).
function RailButton({ label, active, icon: Icon, onClick }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            aria-current={active ? "page" : undefined}
            aria-label={label}
            className={cn(
              "flex size-9 cursor-pointer items-center justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring",
              "transition-colors active:scale-[0.97]",
              active
                ? "bg-accent text-foreground"
                : "text-muted-foreground [@media(hover:hover)]:hover:bg-accent/60 [@media(hover:hover)]:hover:text-foreground",
            )}
            onClick={onClick}
            type="button"
          />
        }
      >
        <Icon aria-hidden className="size-4" />
      </TooltipTrigger>
      <TooltipPopup side="right">{label}</TooltipPopup>
    </Tooltip>
  );
}

const profile = { id: "perfil", label: "Meu perfil", icon: SettingsIcon };
function availableLinks(invite) {
  return invite
    ? links.filter(({ id }) => id === "competencias" || id === "stack")
    : links;
}
export function PanelNavigation({ p, route, go, invite }) {
  const menu = useRef(null);
  const current = route === "criar" ? "perfis" : route;
  const items = availableLinks(invite);
  const compactItems = invite ? items : [...items, profile];
  useEffect(() => {
    const desktop = matchMedia("(min-width: 768px) and (min-height: 560px)");
    const close = () => menu.current?.close();
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);
  return (
    <TooltipProvider delay={350}>
      <aside
        aria-label="Navegação Pitang"
        className="panel-rail w-14 shrink-0 flex-col items-center gap-1 border-r bg-muted/40 py-3"
      >
        <span
          aria-label="Pitang"
          className="mb-3 flex size-8 items-center justify-center rounded-lg bg-primary font-heading font-semibold text-primary-foreground text-sm"
          role="img"
        >
          <img
            src="/pitang.png"
            className="size-6 object-cover object-left brightness-0 invert"
            alt="Pitang"
          />
        </span>
        <nav aria-label="Principal" className="flex flex-col gap-1">
          {items.map((item) => (
            <RailButton
              active={item.id === current}
              icon={item.icon}
              key={item.label}
              label={item.label}
              onClick={() => go(item.id)}
            />
          ))}
        </nav>
        {!invite && (
          <div className="mt-auto flex flex-col items-center gap-2">
            <RailButton
              active={current === "perfil"}
              icon={SettingsIcon}
              label="Meu perfil"
              onClick={() => go("perfil")}
            />
            <button onClick={() => go("perfis")} aria-label="Trocar perfil">
              <Portrait p={p} />
            </button>
          </div>
        )}
      </aside>
      <button
        className="panel-menu-button"
        type="button"
        aria-label="Abrir menu"
        aria-haspopup="dialog"
        onClick={() => menu.current.showModal()}
      >
        <MenuIcon aria-hidden size={18} />
      </button>
      <dialog
        ref={menu}
        className="panel-menu"
        aria-label="Navegação Pitang"
        onClick={(event) => {
          if (event.target === event.currentTarget) menu.current.close();
        }}
      >
        <div>
          <div className="flex items-center justify-between px-2">
            <strong className="text-sm">Pitang</strong>
            <Button
              aria-label="Fechar menu"
              size="icon-sm"
              variant="ghost"
              onClick={() => menu.current.close()}
            >
              <XIcon />
            </Button>
          </div>
          <nav aria-label="Principal">
            {compactItems.map(({ id, label, icon: Icon }) => (
              <button
                type="button"
                key={id}
                aria-current={current === id ? "page" : undefined}
                onClick={() => {
                  menu.current.close();
                  go(id);
                }}
              >
                <Icon aria-hidden size={16} />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </dialog>
    </TooltipProvider>
  );
}
export function Pager({ index, total, set, labels }) {
  if (total < 2) return null;
  return (
    <div className="flex shrink-0 justify-end items-center gap-2 border-t px-4 h-10 text-muted-foreground text-xs tabular-nums">
      {labels && <span className="me-auto font-medium text-foreground">{labels[index]}</span>}
      <span aria-live="polite">
        {index + 1} de {total}
      </span>
      <Button
        aria-label="Página anterior"
        variant="ghost"
        size="icon-xs"
        disabled={!index}
        onClick={() => set(index - 1)}
      >
        <ChevronLeft />
      </Button>
      <Button
        aria-label="Próxima página"
        variant="ghost"
        size="icon-xs"
        disabled={index >= total - 1}
        onClick={() => set(index + 1)}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}
export function Picker({ opts = [], view, count, goView, go, close, invite }) {
  const [q, search] = useState(""),
    [page, to] = useState(0);
  const rows = [
    ...opts.map((label) => ({ label, icon: SearchIcon, total: count(label) })),
    ...availableLinks(invite),
  ].filter((l) => normalize(l.label).includes(normalize(q)));
  const [width, height] = useSize();
  const columns = height < 500 && width >= 520;
  const size = columns
    ? 6
    : Math.max(2, Math.min(7, Math.floor((height - 204) / 36)));
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogPopup className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Navegar</DialogTitle>
        </DialogHeader>
        <div className="px-5 pb-4">
          <Input
            type="search"
            aria-label="Buscar"
            placeholder="Buscar telas e filtros"
            value={q}
            onChange={(e) => {
              search(e.target.value);
              to(0);
            }}
          />
          <div className={columns ? "grid grid-cols-2" : ""}>
            {rows.slice(page * size, page * size + size).map((l) => (
              <Button
                key={l.id || l.label}
                aria-pressed={l.id ? undefined : l.label === view}
                className="w-full justify-start"
                variant="ghost"
                onClick={() => {
                  close();
                  if (l.id) go(l.id);
                  else goView(l.label);
                }}
              >
                <l.icon />
                {l.label}
                {l.total != null && (
                  <span className="ms-auto tabular-nums">{l.total}</span>
                )}
              </Button>
            ))}
          </div>
          {!rows.length && (
            <p className="py-3 text-muted-foreground text-sm">
              Nenhum resultado.
            </p>
          )}
          <Pager index={page} total={Math.ceil(rows.length / size)} set={to} />
        </div>
      </DialogPopup>
    </Dialog>
  );
}
export function useSize() {
  const [size, set] = useState(() => [innerWidth, innerHeight]);
  useEffect(() => {
    const change = () => set([innerWidth, innerHeight]);
    window.addEventListener("resize", change);
    return () => window.removeEventListener("resize", change);
  }, []);
  return size;
}

// The Next.js shell owns the user's theme, including system changes and persistence.
export const ThemeTarget = createContext(null);
export function ThemeSlot() {
  const target = useContext(ThemeTarget);
  return <span ref={target} className="theme-slot" />;
}
