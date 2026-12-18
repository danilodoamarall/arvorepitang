import data from "../../../portal/public/map.json";
import {
  configured,
  fresh,
  levels,
  numeric,
  order,
  profilesFrom,
  ranks,
  stats,
  technical,
} from "../../../portal/public/model.js";
import { questionsFor, answered } from "../../lib/pitang-assessment";
export { data, configured, fresh, levels, order, ranks, numeric };
export { simulateLeader } from "../../../portal/public/model.js";
export { importV3 } from "../../../portal/public/import.js";

const key = "pitang.painel.v3";
const draftKey = "pitang.autoavaliacao.v3";
export const stages = ["Base", "Casa", "Ponte", "Básico"];
export function stageTopic(stage, s) {
  return {
    Base: "Fundamentos de IA",
    Casa: s.p.id === "DV" ? "Stack técnica" : data.disc[s.p.casa].curto,
    Ponte: s.bridge.nome,
    Básico: "Outras disciplinas",
  }[stage];
}
export const status = {
  forte: "Pontos fortes",
  esperado: "No esperado",
  desenvolver: "A desenvolver",
};
export const compact = (n) =>
  Number.isFinite(n) ? n.toFixed(1).replace(".", ",") : "—";
export const normalize = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function loadWorkspace() {
  const db = profilesFrom(
    data,
    JSON.parse(sessionStorage.getItem(key) || "null"),
  );
  if (!sessionStorage.getItem(key))
    db.active = db.people.find((p) => p.demo).id;
  const draft = JSON.parse(sessionStorage.getItem(draftKey) || "null");
  if (!draft?.answers) return db;
  const a = draft.answers;
  const role = data.papeis.find((r) => r.nome === a.role);
  const bridge =
    role?.pontes.find((b) => b.nome === a.bridge) ?? role?.pontes[0];
  if (
    !role ||
    !a.name?.trim() ||
    !levels.includes(a.level) ||
    (role.pontes.length > 1 && !a.bridge)
  )
    return db;
  let p = db.people.find((p) => p.survey);
  const source = JSON.stringify(a);
  if (!p || db.source !== source) {
    const prev = p;
    p = {
      ...fresh(a.name.trim()),
      survey: true,
      papel: role.id,
      nivel: levels.indexOf(a.level),
      ponte: bridge.id,
      project: a.project || "",
      boss: a.lead || "",
    };
    if (prev) {
      p.id = prev.id;
      if (
        prev.ponte === p.ponte &&
        prev.nivel === p.nivel &&
        prev.name === p.name
      ) {
        p = {
          ...prev,
          ...p,
          ans: { ...prev.ans },
          lead: prev.lead,
          notes: prev.notes,
          review: prev.review,
          feedback: prev.feedback,
          tech: { ...prev.tech },
        };
      }
    }
    for (const q of questionsFor(a)) {
      if (q.kind !== "single" || ["role", "level", "bridge"].includes(q.id))
        continue;
      const tech = q.id.includes(".");
      const score = q.options.indexOf(a[q.id]);
      p[tech ? "tech" : "ans"][q.id] =
        score < 0 ? undefined : score === 4 ? "na" : score + (tech ? 0 : 1);
    }
    db.people = [p, ...db.people.filter((entry) => !entry.survey)];
    db.source = source;
    db.active = p.id;
  }
  if (new URLSearchParams(location.search).has("origem")) db.active = p.id;
  return db;
}

export function saveWorkspace(db) {
  const p = db.people.find((person) => person.survey);
  if (p && p.id !== db.active) {
    const prior = JSON.parse(sessionStorage.getItem(key) || "null");
    if (prior?.source) db = { ...db, source: prior.source };
  }
  if (p && p.id === db.active) {
    const role = data.papeis.find((r) => r.id === p.papel);
    const a = {
      name: p.name,
      level: levels[p.nivel],
      role: role.nome,
      bridge: role.pontes.find((b) => b.id === p.ponte).nome,
      project: p.project,
      lead: p.boss,
    };
    const qs = questionsFor(a);
    for (const q of qs) {
      if (q.kind !== "single" || q.id in a) continue;
      const tech = q.id.includes(".");
      const v = p[tech ? "tech" : "ans"][q.id];
      if (v != null) a[q.id] = q.options[v === "na" ? 4 : v - (tech ? 0 : 1)];
    }
    const missing = qs.findIndex((q) => !answered(q, a));
    sessionStorage.setItem(
      draftKey,
      JSON.stringify({ answers: a, step: missing < 0 ? qs.length : missing }),
    );
    db = { ...db, source: JSON.stringify(a) };
  }
  sessionStorage.setItem(key, JSON.stringify(db));
}

// Keep technical levels (0–3) separate from individual competency scores (1–4).
export function summary(p) {
  const s = stats(data, p);
  if (p.papel !== "DV") return s;
  const self = technical(data, p, "me");
  const independent = technical(data, p, "lead");
  const items = s.items.map((c) => {
    if (!c.tecnica) return c;
    const group = s.tech.groups.find((g) => g.id === c.id);
    const own = self.groups.find((g) => g.id === c.id);
    const other = independent.groups.find((g) => g.id === c.id);
    const target = p.nivel + 1;
    const v = group.valid ? group.rank : undefined;
    return {
      ...c,
      group,
      target,
      v,
      me: own.missing ? undefined : own.valid ? own.rank : "na",
      leader: other.valid ? other.rank : undefined,
      unavailable: !group.missing && !group.valid,
      status: !numeric(v)
        ? ""
        : v > target
          ? "forte"
          : v === target
            ? "esperado"
            : "desenvolver",
    };
  });
  const required = items.filter((c) => c.target);
  return {
    ...s,
    items,
    required,
    done: required.filter((c) => c.me != null).length,
    count: (k) => required.filter((c) => c.status === k).length,
  };
}

export function plan(s) {
  const byGap = (a, b) => b.target - b.v - (a.target - a.v);
  return {
    "A desenvolver": s.required
      .filter((c) => c.status === "desenvolver")
      .sort(byGap),
    "Próximos passos": s.items
      .filter((c) => c.relation === "Ponte" && numeric(c.v) && c.v < 4)
      .sort(byGap),
    "Pontos fortes": s.items
      .filter((c) => c.status === "forte")
      .sort((a, b) => byGap(b, a)),
    "Diferenças com a liderança": s.items
      .filter((c) => numeric(c.me) && numeric(c.leader) && c.me !== c.leader)
      .sort((a, b) => Math.abs(b.me - b.leader) - Math.abs(a.me - a.leader)),
    "Sem vivência": s.items.filter((c) => c.unavailable),
  };
}

export function report(p, s) {
  return [
    p.name,
    [s.p.curto, levels[p.nivel], p.project].filter(Boolean).join(" · "),
    s.bridge.nome,
    s.done + " de " + s.required.length + " competências respondidas",
    ...Object.entries(status).map(([key, name]) => name + " · " + s.count(key)),
    ...Object.entries(plan(s)).flatMap(([name, list]) => [
      "",
      name,
      ...list.map(
        (c) =>
          c.nome +
          " — " +
          (c.unavailable
            ? "Sem vivência"
            : c.v + " / alvo " + (c.target || "—")),
      ),
    ]),
    ...(s.tech.missing < data.tasks.length
      ? [
          "",
          "Stack técnica · " + (ranks[s.tech.median] || "Sem nível calculado"),
          ...s.tech.groups.map((g) => g.nome + " — " + g.label),
        ]
      : []),
  ].join("\n");
}

export async function request(op, payload) {
  const res = await fetch("/api/review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, ...payload }),
  });
  if (!res.ok)
    throw Error(
      res.status === 410
        ? "Convite já usado ou expirado."
        : "Não foi possível acessar a revisão. Tente novamente no servidor da Pitang.",
    );
  return res.json();
}
