import { createContext, useContext, useEffect, useState } from "react";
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
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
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
export function MobileMenu({ go }) {
  return (
    <Menu>
      <MenuTrigger
        aria-label="Abrir menu"
        render={
          <Button
            className="mobile-nav @3xl:hidden"
            size="icon-sm"
            variant="ghost"
          />
        }
      >
        <MenuIcon />
      </MenuTrigger>
      <MenuPopup align="start">
        {links.map((l) => (
          <MenuItem key={l.id} onClick={() => go(l.id)}>
            <l.icon />
            {l.label}
          </MenuItem>
        ))}
      </MenuPopup>
    </Menu>
  );
}
export function Pager({ index, total, set }) {
  if (total < 2) return null;
  return (
    <div className="flex shrink-0 justify-end items-center gap-2 border-t px-4 h-10 text-muted-foreground text-xs tabular-nums">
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
export function Picker({ opts = [], goView, go, close, invite }) {
  const [q, search] = useState(""),
    [page, to] = useState(0);
  const rows = [
    ...opts.map((label) => ({ label, icon: SearchIcon })),
    ...links.filter((l) => !invite || ["stack", "competencias"].includes(l.id)),
  ].filter((l) => normalize(l.label).includes(normalize(q)));
  const size = innerHeight < 500 ? 6 : 7;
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
          <div className={innerHeight < 500 ? "grid grid-cols-2" : ""}>
            {rows.slice(page * size, page * size + size).map((l) => (
              <Button
                key={l.label}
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
