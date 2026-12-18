export const levels = ["Júnior", "Pleno", "Sênior"];
export const order = ["IA", "R", "T", "D", "C"];
export const ranks = ["Em formação", ...levels];
export const numeric = Number.isFinite;
const mean = (values) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
export const fmt = (value) =>
  value ? value.toFixed(1).replace(".", ",") : "–";
export const compare = (n, current) =>
  n > current
    ? "Acima do meu nível"
    : n === current
      ? "No meu nível"
      : "Abaixo do meu nível";

export function technical(data, user, mode = "effective") {
  const { tech, review, nivel, threshold = 100 } = user;
  const tasks = data.tasks.map((t) => ({
    ...t,
    v:
      mode === "me"
        ? tech[t.id]
        : mode === "lead"
          ? review[t.id]
          : (review[t.id] ?? tech[t.id]),
    target: t.alvo[nivel],
    next: t.alvo[nivel + 1],
  }));
  const groups = data.comps
    .filter((c) => c.tecnica)
    .map((c) => {
      const rows = tasks.filter((t) => t.group === c.id);
      const missing = rows.filter((t) => t.v == null).length;
      const na = rows.every((t) => t.v === "na");
      const checks = levels.map((name, i) => {
        const relevant = rows.filter((t) => t.alvo[i] > 0);
        const rated = relevant.filter((t) => numeric(t.v));
        const hasNA = relevant.some((t) => t.v === "na");
        const hits = rated.filter((t) => t.v >= t.alvo[i]).length;
        return {
          name,
          hits,
          total: rated.length,
          pass: rated.length ? hits * 100 >= threshold * rated.length : !hasNA,
        };
      });
      const failed = checks.findIndex((x) => !x.pass);
      const rank = failed < 0 ? 3 : failed;
      const next = checks[rank];
      const blocked = !!next && !next.total;
      const valid = !missing && !na && !blocked;
      const label = missing
        ? "Faltam respostas"
        : na
          ? "Projeto não exige"
          : !rank && blocked
            ? "Sem vivência no projeto"
            : ranks[rank];
      const comparison =
        missing || na
          ? "–"
          : rank < nivel + 1 && blocked
            ? "Sem vivência no projeto"
            : compare(rank, nivel + 1);
      return { ...c, rows, rank, missing, na, valid, label, comparison, next };
    });
  const rated = groups
    .filter((g) => g.valid)
    .map((g) => g.rank)
    .sort((a, b) => a - b);
  const mid = Math.floor(rated.length / 2);
  const median = rated.length
    ? Math.floor((rated[mid] + rated[(rated.length - 1) >> 1]) / 2)
    : null;
  return {
    tasks,
    groups,
    median,
    count: rated.length,
    missing: tasks.filter((t) => t.v == null).length,
  };
}

export function stats(data, user) {
  const rel = data.caminhos[user.ponte];
  const p = data.papeis.find((p) => p.id === user.papel);
  const bridge = p.pontes.find((b) => b.id === user.ponte);
  const tech = technical(data, user);
  const leadPresent = Object.values(user.lead).some(numeric);
  const items = data.comps.map((c) => {
    const id = c.id,
      relation = rel[id] || "Explorar";
    const target = (
      ["Casa", "Base"].includes(relation) ? c.alvo : data.alvoRel[relation]
    )?.[user.nivel];
    // O HTML registra notas de 1 a 4. A V3 tem sua própria régua, de 0 a 3.
    const me = user.ans[id],
      leader = user.lead[id];
    const v = numeric(leader) ? leader : me;
    const status = !numeric(v)
      ? ""
      : !target
        ? v >= 3
          ? "forte"
          : ""
        : v > target
          ? "forte"
          : v === target
            ? "esperado"
            : "desenvolver";
    const unavailable = !numeric(v) && (me === "na" || leader === "na");
    return { ...c, relation, target, me, leader, v, status, unavailable };
  });
  const axes = (field) =>
    order.map((d) =>
      mean(
        items
          .filter((c) => c.disc === d && numeric(c[field]))
          .map((c) => c[field]),
      ),
    );
  const required = items.filter((c) => c.target);
  const count = (status) => required.filter((c) => c.status === status).length;
  const me = axes("me"),
    expected = axes("target"),
    leader = axes("v");
  return {
    p,
    bridge,
    items,
    tech,
    me,
    expected,
    leader,
    leadPresent,
    required,
    count,
    done: required.filter((c) => c.me != null).length,
  };
}

export function fresh(name = "") {
  return {
    id: crypto.randomUUID(),
    name,
    papel: "",
    nivel: null,
    ponte: "",
    project: "",
    boss: "",
    ans: {},
    lead: {},
    tech: {},
    review: {},
    notes: {},
    feedback: {},
    threshold: 100,
    version: "V3",
  };
}

export function configured(data, p) {
  return (
    levels[p.nivel] !== undefined &&
    data.papeis.some(
      (role) =>
        role.id === p.papel &&
        role.pontes.some((bridge) => bridge.id === p.ponte),
    )
  );
}

export function exampleProfile(data) {
  return {
    ...fresh("Exemplo do portal"),
    ...structuredClone(data.exemplo),
    project: "Pitang Labs",
    demo: true,
    labs: "sample",
  };
}

// Reconhece somente o conjunto de respostas que a antiga versão preenchia sozinha.
// Se alguma resposta foi alterada, a avaliação gravada permanece intacta.
const legacyAnswers = {
  IA1: 4,
  IA2: 3,
  IA3: 4,
  IA4: 4,
  IA5: 3,
  IA6: 4,
  T1: 4,
  T2: 4,
  T3: 2,
  T4: 4,
  T5: 3,
  T6: 4,
  T7: 2,
  T8: 4,
  R1: 3,
  R2: 2,
  R3: 3,
  D1: 3,
  D2: 2,
  C1: 3,
  C2: 3,
};
function originalSeed(p) {
  return (
    p.demo &&
    p.papel === "QA" &&
    p.nivel === 1 &&
    p.ponte === "QA-R" &&
    !p.pending &&
    !p.photo &&
    !p.boss &&
    p.name === "Diego Peter Luna" &&
    p.project === "Pitang Labs" &&
    [p.lead, p.tech, p.review, p.notes, p.feedback, p.goals].every(
      (part) => !Object.keys(part || {}).length,
    ) &&
    Object.keys(p.ans).length === Object.keys(legacyAnswers).length &&
    Object.entries(legacyAnswers).every(([k, v]) => p.ans[k] === v)
  );
}
export function profilesFrom(data, stored) {
  if (stored?.labsVersion >= 2) return stored;
  const people = stored?.people ?? [];
  if (!stored?.labsVersion) {
    const diego = {
      ...fresh("Diego Peter Luna"),
      project: "Pitang Labs",
      labs: "diego",
      avatar: 4,
    };
    // Versões sem labsVersion podiam conter um perfil de demonstração inicial.
    const existing = people.filter(
      (p) =>
        !(
          p.demo &&
          p.name === "Lucas Mendes" &&
          p.project === "Pitang AI-Native" &&
          p.boss === "Marina Costa" &&
          originalSeed({
            ...p,
            name: diego.name,
            project: diego.project,
            boss: "",
          })
        ),
    );
    return {
      people: [diego, exampleProfile(data), ...existing],
      active: existing.some((p) => p.id === stored.active)
        ? stored.active
        : diego.id,
      labsVersion: 2,
    };
  }
  for (const p of people) {
    if (p.labs === "diego" && originalSeed(p)) {
      Object.assign(p, {
        ans: {},
        papel: "",
        nivel: null,
        ponte: "",
        demo: false,
      });
    }
    if (p.demo && p.name === "Ana Silva" && p.avatar === 2)
      p.name = "Exemplo do portal";
  }
  return { ...stored, labsVersion: 2 };
}

export function simulateLeader(data, person) {
  // Mesma sequência e mesmos limites de simBtn no protótipo.
  let seed = 7;
  const lead = { ...person.lead };
  for (const id of Object.keys(data.caminhos[person.ponte])) {
    const v = person.ans[id];
    if (!numeric(v)) continue;
    seed = (seed * 16807) % 2147483647;
    const n = seed / 2147483647;
    lead[id] = Math.max(1, Math.min(4, v + (n < 0.18 ? -1 : n > 0.85 ? 1 : 0)));
  }
  return lead;
}
