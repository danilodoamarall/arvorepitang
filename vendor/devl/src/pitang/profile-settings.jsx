// Adapted from devl.dev/blocks/profile-settings by Sean Brydon, MIT. See vendor/devl/LICENSE.
"use client";
import { ThemeSlot } from "./navigation";
import { ArrowLeftIcon, CheckIcon, UploadIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fresh, data, levels } from "../../../../src/app/painel/workspace";
import { navGroups, RoleSelect } from "./team-roles";
import { Portrait, useSize, Pager } from "./navigation";
const easeOut = [0.23, 1, 0.32, 1],
  press =
    "transition-[color,background-color,box-shadow,scale] duration-150 ease-out active:scale-[0.97]";
function DirtyDot({ show }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.span
          animate={{ opacity: 1, scale: 1 }}
          aria-label="Edited"
          className="size-1.5 rounded-full bg-warning"
          exit={{ opacity: 0, scale: 0.5 }}
          initial={{ opacity: 0, scale: 0.5 }}
          role="img"
          transition={{ duration: 0.16, ease: easeOut }}
        />
      )}
    </AnimatePresence>
  );
}
function Field({ label, help, htmlFor, dirty, aside, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="flex items-center gap-2">
            <label className="font-medium text-sm" htmlFor={htmlFor}>
              {label}
            </label>
            <DirtyDot show={Boolean(dirty)} />
          </span>
          {help && (
            <span className="text-pretty text-muted-foreground text-xs">
              {help}
            </span>
          )}
        </div>
        {aside}
      </div>
      {children}
    </div>
  );
}
function SettingsShell({ active, account, onNavigate, overlay, children }) {
  const items = navGroups.flatMap((g) => g.items);
  return (
    <>
      <aside className="hidden w-60 shrink-0 flex-col border-r bg-muted/30 px-3 py-4 md:flex">
        <button
          onClick={() => onNavigate("visao")}
          className="flex h-8 items-center gap-2 rounded-md px-2 text-muted-foreground text-sm outline-none ring-ring/24 transition-colors hover:bg-accent/60 hover:text-foreground focus-visible:ring-[3px]"
          type="button"
        >
          <ArrowLeftIcon className="size-4" />
          Voltar à Pitang
        </button>
        <nav aria-label="Configurações">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="px-2 pt-5 pb-1.5 font-medium text-muted-foreground text-xs">
                {group.label}
              </div>
              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const current = item.id === active;
                  const Icon = item.icon;
                  return (
                    <button
                      aria-current={current ? "page" : undefined}
                      className={cn(
                        "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm outline-none ring-ring/24 transition-colors focus-visible:ring-[3px]",
                        current
                          ? "bg-accent font-medium text-foreground"
                          : "text-foreground/80 hover:bg-accent/60",
                      )}
                      key={item.id}
                      onClick={() => onNavigate?.(item.id)}
                      type="button"
                    >
                      {Icon}
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-2.5 px-2 pt-4">
          {account}
        </div>
      </aside>
      <div className="relative flex min-w-0 flex-1 flex-col">
        <div className="md:hidden">
          <div className="flex h-12 items-center gap-2 border-b px-4">
            <button
              aria-label="Voltar à Pitang"
              onClick={() => onNavigate("visao")}
              className="-ms-1.5 flex size-8 items-center justify-center rounded-md text-muted-foreground outline-none ring-ring/24 hover:bg-accent/60 hover:text-foreground focus-visible:ring-[3px]"
              type="button"
            >
              <ArrowLeftIcon className="size-4" />
            </button>
            <span className="font-medium text-sm">Configurações</span>
          </div>
          <nav
            aria-label="Configurações"
            className="flex gap-1.5 overflow-x-auto border-b px-4 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {items.map((item) => {
              const current = item.id === active;
              return (
                <button
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "h-7 shrink-0 rounded-full px-3 text-xs outline-none ring-ring/24 transition-colors focus-visible:ring-[3px]",
                    current
                      ? "bg-foreground font-medium text-background"
                      : "bg-muted text-muted-foreground hover:text-foreground",
                  )}
                  key={item.id}
                  onClick={() => onNavigate?.(item.id)}
                  type="button"
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full settings-page max-w-2xl px-6 py-10 md:px-10">
            {children}
          </div>
        </div>
        {overlay}
      </div>
    </>
  );
}
export function ProfileSettings({ p, route, go, save: commit, notify }) {
  const [width, height] = useSize();
  const [requested, pageTo] = useState(0);
  const pages =
    height < 580 ? 4 : height < 760 || (width < 640 && height < 1020) ? 2 : 1;
  const page = Math.min(requested, pages - 1);
  const create = route === "criar";
  const [baseline] = useState(() => (create ? fresh() : p));
  const [draft, edit] = useState(baseline);
  const set = (key, value) => edit((d) => ({ ...d, [key]: value }));
  const role = data.papeis.find((r) => r.id === draft.papel);
  const blocker = !draft.name.trim()
    ? "Informe o nome."
    : !role || draft.nivel === null
      ? "Escolha papel e nível."
      : null;
  const dirty = Object.fromEntries(
    Object.keys(draft).map((k) => [k, draft[k] !== baseline[k]]),
  );
  const dirtyCount = Object.values(dirty).filter(Boolean).length;
  const saved = false,
    saving = false,
    barVisible = !!dirtyCount || create,
    reduce = useReducedMotion(),
    className = "profile-block";
  const onNavigate = go,
    discard = () => (create ? go("perfis") : edit(baseline));
  function save() {
    if (blocker) return;
    const changed =
      draft.ponte !== baseline.ponte || draft.nivel !== baseline.nivel;
    commit(
      {
        ...draft,
        name: draft.name.trim(),
        pending: changed ? undefined : draft.pending,
      },
      create,
    );
    go("visao");
  }
  const file = useRef(null);
  return (
    <div
      className={cn(
        "flex h-[760px] w-full bg-background text-foreground",
        className,
      )}
    >
      <SettingsShell
        account={
          <>
            <Portrait p={p} />
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-medium text-sm">{p.name}</span>
              <span className="truncate text-muted-foreground text-xs">
                {p.project || "Pitang"}
              </span>
            </div>
          </>
        }
        active="perfil"
        onNavigate={onNavigate}
        overlay={
          <AnimatePresence>
            {barVisible && page === pages - 1 && (
              <motion.div
                animate={{ opacity: 1, y: 0 }}
                className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-4 md:px-6"
                exit={{ opacity: 0, y: reduce ? 0 : 16 }}
                initial={{ opacity: 0, y: reduce ? 0 : 24 }}
                transition={
                  reduce
                    ? { duration: 0.15 }
                    : { type: "spring", stiffness: 480, damping: 34 }
                }
              >
                <div className="pointer-events-auto flex w-full max-w-xl items-center gap-2 rounded-xl border bg-popover py-2 ps-4 pe-2 shadow-lg/5">
                  <AnimatePresence initial={false} mode="popLayout">
                    {saved && dirtyCount === 0 ? (
                      <motion.span
                        animate={{ opacity: 1, y: 0 }}
                        aria-live="polite"
                        className="flex min-h-8 flex-1 items-center gap-2 font-medium text-sm"
                        exit={{ opacity: 0, y: reduce ? 0 : -6 }}
                        initial={{ opacity: 0, y: reduce ? 0 : 6 }}
                        key="saved"
                        transition={{ duration: 0.18, ease: easeOut }}
                      >
                        <CheckIcon className="size-4 text-success-foreground" />
                        Perfil salvo
                      </motion.span>
                    ) : (
                      <motion.div
                        animate={{ opacity: 1, y: 0 }}
                        className="flex min-w-0 flex-1 items-center gap-2"
                        exit={{ opacity: 0, y: reduce ? 0 : -6 }}
                        initial={{ opacity: 0, y: reduce ? 0 : 6 }}
                        key="dirty"
                        transition={{ duration: 0.18, ease: easeOut }}
                      >
                        <span
                          aria-live="polite"
                          className="flex min-w-0 flex-1 flex-col"
                        >
                          <span className="truncate font-medium text-sm">
                            <span className="sm:hidden">Alterações</span>
                            <span className="hidden sm:inline">
                              Há alterações para salvar
                            </span>
                          </span>
                          {blocker && !saving && (
                            <span className="truncate text-warning-foreground text-xs">
                              {blocker}
                            </span>
                          )}
                        </span>
                        <Button
                          className={press}
                          disabled={saving}
                          onClick={discard}
                          size="sm"
                          variant="ghost"
                        >
                          Cancelar
                        </Button>
                        <Button
                          className={cn(press, "min-w-14")}
                          disabled={Boolean(blocker)}
                          loading={saving}
                          onClick={save}
                          size="sm"
                        >
                          Salvar
                        </Button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        }
      >
        <ThemeSlot />
        <h1 className="font-semibold text-2xl tracking-tight">
          {create ? "Criar perfil" : "Meu perfil"}
        </h1>
        <p className="mt-1 text-muted-foreground text-sm">
          Seu papel e nível definem as competências da sua jornada.
        </p>

        {page === 0 && (
          <section className="mt-10 flex items-center gap-4">
            <Portrait p={draft} className="size-16" />
            <input
              ref={file}
              hidden
              type="file"
              accept="image/png,image/jpeg"
              onChange={(e) => {
                const blob = e.target.files[0];
                if (!blob) return;
                if (
                  blob.size > 2000000 ||
                  !["image/jpeg", "image/png"].includes(blob.type)
                ) {
                  notify("Use PNG ou JPG de até 2 MB.");
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => set("photo", reader.result);
                reader.readAsDataURL(blob);
              }}
            />
            <div className="flex min-w-0 flex-col gap-2">
              <span className="flex items-center gap-2">
                <span className="font-medium text-sm">Foto do perfil</span>
                <DirtyDot show={dirty.photo} />
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  className={press}
                  onClick={() => file.current.click()}
                  size="sm"
                  variant="outline"
                >
                  <UploadIcon />
                  Enviar
                </Button>
                <Button
                  className={press}
                  disabled={!draft.photo}
                  onClick={() => set("photo", null)}
                  size="sm"
                  variant="ghost"
                >
                  Remover
                </Button>
              </div>
              <span className="text-muted-foreground text-xs">
                PNG ou JPG de até 2 MB.
              </span>
            </div>
          </section>
        )}

        <div className="mt-10 flex flex-col gap-6">
          {page === (pages === 4 ? 1 : 0) && (
            <div className="grid gap-6 sm:grid-cols-2">
              {[
                ["name", "Nome", "Seu nome no painel."],
                ["project", "Projeto", "Seu time ou projeto atual."],
              ].map(([key, label, help]) => (
                <Field
                  key={key}
                  label={label}
                  help={help}
                  htmlFor={key}
                  dirty={dirty[key]}
                >
                  <Input
                    id={key}
                    maxLength={60}
                    value={draft[key]}
                    onChange={(e) => set(key, e.target.value)}
                  />
                </Field>
              ))}
            </div>
          )}
          {page === (pages === 4 ? 2 : 0) && (
            <Field
              dirty={dirty.boss}
              label="Liderança"
              help="Quem acompanha seu desenvolvimento."
              htmlFor="boss"
            >
              <Input
                id="boss"
                value={draft.boss}
                maxLength={60}
                onChange={(e) => set("boss", e.target.value)}
              />
            </Field>
          )}
          {page === (pages === 4 ? 2 : pages - 1) && (
            <Field label="Papel" dirty={dirty.papel}>
              <RoleSelect
                label="Papel"
                className="w-full"
                roles={[
                  { id: "", name: "Escolha seu papel", locked: !!role },
                  ...data.papeis.map((r) => ({ id: r.id, name: r.nome })),
                ]}
                value={draft.papel}
                onChange={(papel) =>
                  edit({
                    ...draft,
                    papel,
                    ponte: data.papeis.find((r) => r.id === papel).pontes[0].id,
                  })
                }
              />
            </Field>
          )}
          {page === pages - 1 && (
            <Field label="Nível" dirty={dirty.nivel}>
              <RoleSelect
                className="w-full"
                label="Nível"
                roles={[
                  {
                    id: "",
                    name: "Escolha seu nível",
                    locked: draft.nivel != null,
                  },
                  ...levels.map((name, i) => ({ id: String(i), name })),
                ]}
                value={String(draft.nivel ?? "")}
                onChange={(n) => set("nivel", Number(n))}
              />
            </Field>
          )}
          {page === pages - 1 && role && (
            <Field label="Ponte" dirty={dirty.ponte}>
              <RoleSelect
                className="w-full"
                label="Ponte"
                roles={role.pontes.map((b) => ({
                  id: b.id,
                  name: b.nome,
                  description: b.porque,
                }))}
                value={draft.ponte}
                onChange={(v) => set("ponte", v)}
              />
            </Field>
          )}
        </div>
        <Pager index={page} total={pages} set={pageTo} />
      </SettingsShell>
    </div>
  );
}
