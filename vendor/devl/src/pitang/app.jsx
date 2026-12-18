import { useState, useCallback, useRef, useEffect } from "react";
import { MotionConfig } from "motion/react";
import { createRoot } from "react-dom/client";
import { Button } from "@/components/ui/button";
import {
  data,
  configured,
  fresh,
  summary,
  request,
  loadWorkspace,
  saveWorkspace,
  importV3,
  report,
} from "../../../../src/app/painel/workspace";
import {
  PanelNavigation,
  Picker,
  links,
  Portrait,
  ThemeTarget,
  ThemeSlot,
} from "./navigation";
import { Rating, Actions } from "./editors";
import { IssueTracker } from "./issue-tracker";
import { RevenueStory } from "./revenue-overview";
import { TeamRoles } from "./team-roles";
import { ProfileSettings } from "./profile-settings";
import { InsetShell } from "./inset-shell";
import { HelpCentre } from "./help-centre";
const routeFromHash = () =>
  [...links.map((l) => l.id), "perfil", "criar"]
    .filter((id) => !["lideranca", "avaliacao"].includes(id))
    .find((id) => "#" + id === location.hash) || "visao";
export default function Panel() {
  const [state, set] = useState(null);
  useEffect(() => {
    let disposed = false;
    async function init() {
      const invite = new URLSearchParams(location.search).get("convite");
      if (invite) {
        try {
          const person = {
            ...fresh(),
            ...(await request("open", { token: invite })),
          };
          if (!disposed)
            set({ invite, db: { people: [person], active: person.id } });
        } catch (e) {
          if (!disposed) set({ error: e.message });
        }
        return;
      }
      try {
        const db = loadWorkspace();
        if (location.search.includes("origem="))
          history.replaceState(null, "", "/painel" + location.hash);
        if (!disposed) set({ db });
      } catch {
        if (!disposed)
          set({
            error: "Permita o armazenamento nesta aba para abrir seu painel.",
          });
      }
    }
    const frame = requestAnimationFrame(init);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
    };
  }, []);
  if (!state || state.error)
    return (
      <div className="empty" role="status">
        {state?.error || "Abrindo painel…"}
      </div>
    );
  return (
    <MotionConfig reducedMotion="user">
      <Workspace {...state} />
    </MotionConfig>
  );
}

function Workspace({ db: initial, invite }) {
  const [db, update] = useState(initial);
  const [route, show] = useState(() =>
    invite ? "competencias" : routeFromHash(),
  );
  const [filter, setFilter] = useState("");
  const [modal, open] = useState(null);
  const [toast, notify] = useState("");
  const file = useRef(null);
  const p = db.people.find((person) => person.id === db.active);
  const s = configured(data, p) ? summary(p) : null;
  const close = () => open(null);
  const upload = () => file.current.click();
  const save = (person, create = false) =>
    update((old) => ({
      ...old,
      active: person.id,
      people: create
        ? [person, ...old.people]
        : old.people.map((a) => (a.id === person.id ? person : a)),
    }));
  const go = (key, tag = "") => {
    if (key === "buscar") {
      open({ kind: "picker" });
      return;
    }
    if (key === "avaliacao") {
      location.href = "/intake-survey";
      return;
    }
    if (key === "lideranca" && !s) key = "perfil";
    if (key === "lideranca") {
      open({ kind: "leader" });
      return;
    }
    if (!invite && key !== route) history.pushState(null, "", "#" + key);
    setFilter(tag);
    show(key);
  };
  const lastScreen = useRef({ route, person: p.id });
  useEffect(() => {
    if (lastScreen.current.route === route && lastScreen.current.person === p.id) return;
    lastScreen.current = { route, person: p.id };
    const title = document.querySelector(".pitang .panel-body h1");
    if (!title) return;
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }, [route, p.id]);
  const refresh = useCallback(
    async (silent = false) => {
      if (!p.pending || invite) return;
      const token = p.pending.secret;
      const { result } = await request("result", { token });
      if (!result) {
        if (!silent) notify("A liderança ainda não respondeu.");
        return;
      }
      update((old) => ({
        ...old,
        people: old.people.map((person) =>
          person.pending?.secret === token
            ? { ...person, ...result, pending: undefined }
            : person,
        ),
      }));
      notify("Resposta da liderança recebida.");
    },
    [invite, p.pending],
  );
  useEffect(() => {
    const check = () =>
      refresh(true).catch(() =>
        notify("Não foi possível consultar o convite."),
      );
    check();
    window.addEventListener("focus", check);
    return () => window.removeEventListener("focus", check);
  }, [refresh]);
  useEffect(() => {
    if (invite) return;
    try {
      saveWorkspace(db);
    } catch {
      requestAnimationFrame(() => notify("Não foi possível salvar nesta aba."));
    }
  }, [db, invite]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => notify(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (invite) return;
    const back = () => {
      show(routeFromHash());
      setFilter("");
      open(null);
    };
    window.addEventListener("hashchange", back);
    return () => window.removeEventListener("hashchange", back);
  }, [invite]);

  useEffect(() => {
    const listener = (e) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key === "k" &&
        !modal &&
        !["competencias", "stack", "plano"].includes(route)
      ) {
        e.preventDefault();
        open({ kind: "picker" });
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [route, modal]);
  const choose = (id) => {
    update((old) => ({ ...old, active: id }));
    go("visao");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report(p, s));
      notify("Resumo copiado.");
    } catch {
      open({ kind: "export" });
    }
  };
  const common = {
    p,
    s,
    db,
    route,
    go,
    choose,
    save,
    copy,
    open,
    filter,
    setFilter,
    invite,
    upload,
    notify,
    toast,
  };
  const Block =
    route === "ajuda"
      ? HelpCentre
      : route === "perfis" || route === "time"
        ? TeamRoles
        : route === "perfil" || route === "criar"
          ? ProfileSettings
          : !s
            ? null
            : route === "visao"
              ? RevenueStory
              : route === "jornada"
                ? InsetShell
                : IssueTracker;
  return (
    <div
      data-screen={route}
      className="workspace h-dvh bg-background text-foreground"
    >
      <PanelNavigation p={p} go={go} route={route} invite={invite} />
      <div className="panel-body">
        {Block ? (
          <Block key={route + p.id} {...common} />
        ) : (
          <div className="flex h-full items-center justify-center">
            <div className="flex w-72 flex-col items-center gap-5 text-center">
              <ThemeSlot />
              <Portrait p={p} className="size-16" />
              <h1 className="text-xl font-semibold">{p.name}</h1>
              <p className="text-sm text-muted-foreground">
                Escolha seu papel, nível e ponte para começar.
              </p>
              <Button onClick={() => go("perfil")}>Configurar perfil</Button>
              <Button variant="ghost" onClick={() => go("perfis")}>
                Perfis
              </Button>
            </div>
          </div>
        )}
      </div>
      <input
        hidden
        ref={file}
        type="file"
        accept=".xlsx"
        onChange={async (e) => {
          const source = e.target.files[0];
          e.target.value = "";
          if (!source) return;
          try {
            const next = await importV3(source, data);
            save(next, true);
            go("stack");
            notify("Planilha importada em um novo perfil.");
          } catch (e) {
            notify(e.message);
          }
        }}
      />

      {modal &&
        (modal.kind === "picker" ? (
          <Picker go={go} close={close} invite={invite} />
        ) : ["rate", "task"].includes(modal.kind) ? (
          <Rating
            {...common}
            id={modal.id}
            initial={modal.initial}
            close={close}
          />
        ) : (
          <Actions
            {...common}
            kind={modal.kind}
            refresh={refresh}
            close={close}
          />
        ))}
      {!modal && toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 rounded-xl border bg-popover px-4 py-3 text-sm shadow-lg"
        >
          {toast}
        </div>
      )}
      {s && !invite && (
        <pre className="hidden print:block print-report">{report(p, s)}</pre>
      )}
    </div>
  );
}
window.mountPitang = (host, setThemeSlot) => {
  const root = createRoot(host);
  root.render(
    <ThemeTarget.Provider value={setThemeSlot}>
      <Panel />
    </ThemeTarget.Provider>,
  );
  return () => root.unmount();
};
