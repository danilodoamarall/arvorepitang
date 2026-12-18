// Adapted from devl.dev/blocks/team-roles by Sean Brydon, MIT. See vendor/devl/LICENSE.
"use client";
import { ThemeSlot } from "./navigation";
import { EllipsisIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
const easeOut = [0.23, 1, 0.32, 1];
const press =
  "transition-[color,background-color,box-shadow,scale] duration-150 ease-out active:scale-[0.97]";
const avatarHues = {
  amber: "from-amber-300 to-orange-500",
  rose: "from-rose-300 to-pink-500",
  violet: "from-violet-400 to-indigo-500",
  teal: "from-teal-300 to-emerald-500",
  sky: "from-sky-300 to-blue-500",
  emerald: "from-emerald-300 to-teal-600",
  indigo: "from-indigo-400 to-violet-700",
  orange: "from-orange-300 to-red-500",
};
import { Portrait, Pager, useSize } from "./navigation";
import {
  configured,
  summary,
  levels,
  data,
  normalize,
} from "../../../../src/app/painel/workspace";
import { Radar, tones, Dialog } from "./parts";
function initials(name) {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
function plural(n, one, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}
function PersonAvatar({ name, hue }) {
  return (
    <Avatar className="size-8">
      <AvatarFallback
        className={cn(
          "bg-gradient-to-br font-medium text-white text-xs",
          avatarHues[hue],
        )}
      >
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
function RoleSelect({ roles, value, onChange, label, className }) {
  const options = roles.filter((r) => !r.locked);
  const items = options.map((r) => ({ value: r.id, label: r.name }));
  return (
    <Select items={items} onValueChange={(v) => v && onChange(v)} value={value}>
      <SelectTrigger
        aria-label={label}
        className={cn("w-32 min-w-0", className)}
        size="sm"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectPopup alignItemWithTrigger={false} className="w-64">
        {options.map((r) => (
          <SelectItem
            className="items-start py-1.5 [&>span:first-child]:mt-0.5"
            key={r.id}
            value={r.id}
          >
            <span className="flex flex-col">
              <span className="font-medium">{r.name}</span>
              <span className="text-muted-foreground text-xs">
                {r.description}
              </span>
            </span>
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
}
export { RoleSelect };
export function TeamRoles({ p, db, go, route, choose }) {
  const profiles = route === "perfis",
    currentUserId = p.id,
    className = "members";
  const all = db.people.map((a) => ({
    ...a,
    v: configured(data, a) ? summary(a).leader : null,
  }));
  const people = (
    profiles
      ? all
      : [
          ...all.filter((a) => a.v),
          ...data.time.map((a) => ({
            ...a,
            name: a.nome,
            demo: true,
            sample: true,
          })),
        ]
  ).map((m, i) => ({
    ...m,
    hue: Object.keys(avatarHues)[i % 8],
    color: tones[i % tones.length],
    email:
      [m.project, m.demo ? "Exemplo" : null].filter(Boolean).join(" · ") ||
      "Pitang",
    lastActive: m.id === p.id ? "Atual" : levels[m.nivel] || "—",
  }));
  const [chosen, select] = useState(() =>
    people
      .filter(
        (a) => a.v && (a.id === p.id || (a.project && a.project === p.project)),
      )
      .map((a) => a.id),
  );
  const [email, setEmail] = useState(""),
    [inviteRole, setInviteRole] = useState("all"),
    [page, change] = useState(0),
    [compare, setCompare] = useState(false);
  const roles = [
    { id: "all", name: "Todos" },
    { id: "project", name: "Meu projeto" },
    { id: "example", name: "Exemplos" },
  ];
  const filtered = people.filter(
    (m) =>
      (inviteRole === "all" ||
        (inviteRole === "example"
          ? m.demo
          : m.project && m.project === p.project)) &&
      normalize(m.name + " " + m.email).includes(normalize(email)),
  );
  const [width, height] = useSize();
  const limit = Math.max(
    1,
    Math.floor(
      (height - (width < 640 ? 534 : width < 768 ? 502 : 418)) /
        (width < 640 ? 100 : 65),
    ),
  );
  const total = Math.ceil(filtered.length / limit),
    index = Math.min(page, Math.max(0, total - 1)),
    members = filtered.slice(index * limit, index * limit + limit);
  const lines = people.filter((m) => m.v && chosen.includes(m.id));
  const max = Object.values(data.disc).map((_, i) =>
    Math.max(0, ...lines.map((m) => m.v[i])),
  );
  const min = max.indexOf(Math.min(...max.slice(1)), 1);
  const toggle = (id) =>
    select(
      chosen.includes(id) ? chosen.filter((i) => i !== id) : [...chosen, id],
    );
  const fade = { duration: 0.18, ease: easeOut };
  const sendInvite = (e) => {
    e.preventDefault();
    if (profiles) go("criar");
    else setCompare(true);
  };
  const inviteError = null;
  return (
    <div className={className}>
      <div className="mx-auto w-full members-page max-w-2xl px-6 py-10 md:px-10">
        <ThemeSlot />
        <h1 className="font-semibold text-2xl tracking-tight">
          {profiles ? "Perfis" : "Meu time"}
        </h1>
        <p className="mt-1 text-muted-foreground text-sm">
          {profiles
            ? "Gerencie os perfis salvos nesta aba."
            : "Compare as competências das pessoas do seu projeto."}
        </p>

        <section className="mt-10">
          <h2 className="font-medium text-sm">
            {profiles ? "Buscar perfil" : "Comparar perfis"}
          </h2>
          <p className="text-muted-foreground text-sm">
            {profiles
              ? "Escolha um perfil para abrir a avaliação."
              : chosen.length + " perfis selecionados para comparar."}
          </p>
          <form
            className="mt-3 flex flex-col gap-2 rounded-xl border bg-card p-3 sm:flex-row sm:items-start"
            onSubmit={sendInvite}
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Input
                aria-invalid={inviteError ? true : undefined}
                aria-label="Pesquisar por nome"
                onChange={(e) => {
                  setEmail(e.target.value);
                  change(0);
                }}
                placeholder="Buscar por nome"
                type="search"
                value={email}
              />
            </div>
            <div className="flex gap-2">
              <RoleSelect
                className="flex-1 sm:w-32 sm:flex-none"
                label="Filtrar perfis"
                onChange={(v) => {
                  change(0);
                  setInviteRole(v);
                }}
                roles={roles}
                value={inviteRole}
              />
              <Button
                className={press}
                disabled={!profiles && !lines.length}
                type="submit"
              >
                {profiles ? "Criar perfil" : "Comparar"}
              </Button>
            </div>
          </form>
        </section>

        <section className="mt-10">
          <h2 className="font-medium text-sm">Pessoas</h2>
          <p className="text-muted-foreground text-sm">
            {plural(filtered.length, "perfil", "perfis")} na lista.
          </p>
          <div className="mt-3 overflow-hidden rounded-xl border bg-card">
            <div className="hidden grid-cols-[minmax(0,1fr)_8rem_6.5rem_2rem] items-center gap-4 border-b px-4 py-2.5 font-medium text-muted-foreground text-xs sm:grid">
              <span>Nome</span>
              <span>{profiles ? "Papel" : "Comparação"}</span>
              <span>Nível</span>
              <span className="sr-only">Ações</span>
            </div>
            <ul>
              <AnimatePresence initial={false}>
                {members.map((m) => {
                  const you = m.id === currentUserId;
                  return (
                    <motion.li
                      animate={{ opacity: 1, height: "auto" }}
                      className="overflow-hidden border-b last:border-b-0"
                      exit={{ opacity: 0, height: 0 }}
                      initial={{ opacity: 0, height: 0 }}
                      key={m.id}
                      transition={fade}
                    >
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_8rem_6.5rem_2rem]">
                        <div className="flex min-w-0 items-center gap-3">
                          {m.labs === "diego" || m.photo ? (
                            <Portrait className="size-8" p={m} />
                          ) : (
                            <PersonAvatar hue={m.hue} name={m.name} />
                          )}
                          <div className="min-w-0">
                            <button
                              className="block max-w-full truncate cursor-pointer font-medium text-sm hover:underline"
                              onClick={() =>
                                profiles ? choose(m.id) : toggle(m.id)
                              }
                            >
                              {m.name}
                              {you && (
                                <span className="font-normal text-muted-foreground">
                                  {" "}
                                  (atual)
                                </span>
                              )}
                            </button>
                            <p className="truncate text-muted-foreground text-xs">
                              {m.email}
                            </p>
                          </div>
                        </div>
                        <div className="col-start-1 row-start-2 flex items-center gap-3 ps-11 sm:col-start-auto sm:row-start-auto sm:ps-0">
                          {profiles ? (
                            <button
                              className="truncate cursor-pointer text-sm"
                              onClick={() => choose(m.id)}
                            >
                              {data.papeis.find((r) => r.id === m.papel)
                                ?.curto || "Configurar"}
                            </button>
                          ) : (
                            <RoleSelect
                              roles={[
                                { id: "yes", name: "Incluído" },
                                { id: "no", name: "Fora" },
                              ]}
                              label={"Comparar " + m.name}
                              value={chosen.includes(m.id) ? "yes" : "no"}
                              onChange={(v) => {
                                if ((v === "yes") !== chosen.includes(m.id))
                                  toggle(m.id);
                              }}
                            />
                          )}
                          <span className="text-muted-foreground text-xs sm:hidden">
                            {m.lastActive}
                          </span>
                        </div>
                        <span className="hidden text-muted-foreground text-sm sm:block">
                          {m.lastActive === "Atual" ? (
                            <span className="inline-flex items-center gap-1.5">
                              <span className="size-1.5 rounded-full bg-success" />
                              Atual
                            </span>
                          ) : (
                            m.lastActive
                          )}
                        </span>
                        <Menu>
                          <MenuTrigger
                            render={
                              <Button
                                aria-label={`Ações para ${m.name}`}
                                className={cn(
                                  "col-start-2 row-start-1 justify-self-end sm:col-start-auto sm:row-start-auto",
                                  press,
                                )}
                                size="icon-sm"
                                variant="ghost"
                              />
                            }
                          >
                            <EllipsisIcon />
                          </MenuTrigger>
                          <MenuPopup align="end" className="w-52">
                            {!m.sample && (
                              <MenuItem onClick={() => choose(m.id)}>
                                Abrir perfil
                              </MenuItem>
                            )}
                            {!profiles && (
                              <MenuItem onClick={() => toggle(m.id)}>
                                {chosen.includes(m.id)
                                  ? "Retirar da comparação"
                                  : "Incluir na comparação"}
                              </MenuItem>
                            )}
                          </MenuPopup>
                        </Menu>
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
            <Pager index={index} total={total} set={change} />
          </div>
        </section>
        {compare && (
          <Dialog title="Cobertura do time" close={() => setCompare(false)}>
            <Radar lines={lines} />
            <p>{lines.map((a) => a.name).join(" · ")}</p>
            <p>
              Menor cobertura fora da Base IA ·{" "}
              {Object.values(data.disc)[min].curto}
            </p>
          </Dialog>
        )}
      </div>
    </div>
  );
}
