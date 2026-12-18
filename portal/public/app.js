import {
  levels,
  order,
  ranks,
  fmt,
  compare,
  stats,
  configured,
  profilesFrom,
  exampleProfile,
  simulateLeader,
  fresh,
  numeric,
  technical,
} from "./model.js";
import "/kit.js";
try {
  document.documentElement.classList.toggle(
    "still",
    localStorage.getItem("pitang.reduceMotion") === "true",
  );
} catch {
  /* armazenamento privado */
}
const data = await fetch("/map.json").then((r) => r.json());
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(
    /[<>&"']/g,
    (x) =>
      ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[
        x
      ],
  );
const aliases = {
  "clipboard-list": "clipboard-check",
  trophy: "chess-king",
  focus: "locate",
  "code-xml": "terminal",
  radar: "chart-spline",
  info: "circle-help",
  goal: "locate",
  "circle-minus": "ban",
  target: "locate",
  pencil: "square-pen",
  map: "compass",
  "book-open": "book-text",
  flag: "map-pin",
  star: "sparkles",
  "brain-circuit": "brain",
  ellipsis: "grip-horizontal",
  house: "home",
  "list-filter": "align-center",
  "move-diagonal": "maximize-2",
  "notebook-pen": "file-pen-line",
  volleyball: "id-card",
  "wand-sparkles": "sparkles",
};
const icon = (name, w = 19) =>
  `<ui-glyph data-icon="${aliases[name] || name}" aria-hidden="true" class="icon" style="--size:${w}px"></ui-glyph>`;
let printing = false;
function visual(kind, labels, lines) {
  const description = labels
    .map(
      (label, i) =>
        label + " — " + lines.map((l) => l.name + " " + fmt(l.v[i])).join(", "),
    )
    .join(". ");
  return `<ui-chart class="${kind === "technical" || kind === "radar" ? "radar" : kind + "-plot"}" aria-label="${esc(description)}" role="group" data-model="${esc(JSON.stringify({ kind, labels, lines }))}"></ui-chart>`;
}
const button = (action, label, cls = "ghost", i = "") =>
  `<button type="button" class="${cls}" data-a="${action}">${i ? icon(i, 17) : ""}${label}</button>`;
const colors = ["#ff6258", "#9374ff", "#ffac0a", "#ff7244", "#e93832"];
const primaryColor = "#ff645a",
  violet = "#a289ff",
  blue = "#57d5ff";
const key = "pitang.skills.v3";
const invite = new URL(location.href).searchParams.get("convite");
let db,
  person,
  s,
  tab,
  who = invite ? "lead" : "ans",
  group = "Base",
  stage = 0,
  show = [true, true, true],
  team,
  filter = "all",
  activeId;
const role = (p) => data.papeis.find((x) => x.id === p.papel)?.curto || "";
const ready = (p) => configured(data, p);
const toast = (t) => {
  const el = $("#toast");
  ($("#popup").open ? $("#popup") : document.body).append(el);
  el.textContent = t;
  el.classList.add("on");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove("on"), 3400);
};
const save = () => {
  try {
    if (invite) sessionStorage.setItem(invite, JSON.stringify(person));
    else localStorage.setItem(key, JSON.stringify(db));
    return true;
  } catch {
    toast("Não foi possível salvar. Confira o espaço no navegador.");
    return false;
  }
};
const modal = (title, html) => {
  const el = $("#popup");
  document.body.append($("#toast"));
  el.setAttribute("aria-labelledby", "dialog-title");
  el.innerHTML = `<div class="spread"><h2 id="dialog-title">${title}</h2>${button("close", icon("x"), "square")}</div>${html}`;
  el.querySelector(".square").setAttribute("aria-label", "Fechar");
  if (!el.open) el.showModal();
  else el.querySelector(".square").focus({ preventScroll: true });
};
const close = () => $("#popup").close();
$("#popup").addEventListener("close", () => document.body.append($("#toast")));
const hasPhoto = (p) => p.photo || p.avatar === 4;
const art = (p) => p.photo || (p.avatar === 4 ? "/diego.webp" : "/pitang.png");
const avatar = (p) =>
  `<span class="avatar ${p.photo ? "custom" : p.avatar === 4 ? "diego" : "branded"}" style="background-image:url(${art(p)})"></span>`;
const heading = (label, i) => `<h2>${i ? icon(i, 22) : ""}${label}</h2>`;
const bar = (value, color = primaryColor) =>
  `<div class="bar" style="--tint:${color}"><i style="width:${value}%"></i></div>`;
const pct = (a, b) => Math.round((a * 100) / b);
const tag = (t) => `<span class="tag">${esc(t)}</span>`;
const empty = (t) => `<p class="muted">${t}</p>`;
const series = () => [
  { name: "Minha visão", v: s.me, c: primaryColor },
  { name: "Esperado", v: s.expected, c: violet, dash: true },
  ...(s.leadPresent ? [{ name: "Líder", v: s.leader, c: blue }] : []),
];
function radar(lines, hero = false) {
  if (!printing)
    return visual(
      "radar",
      order.map((d) => data.disc[d].curto),
      lines.map((l) => ({ ...l, name: l.name || l.nome || "Cobertura" })),
    );
  const point = (i, val) => {
    const a = (i * 0.4 - 0.5) * Math.PI;
    return [200 + Math.cos(a) * val * 26, 140 + Math.sin(a) * val * 26];
  };
  const poly = (v) => v.map((x, i) => point(i, x).join(",")).join(" ");
  const shape = (v) => poly(order.map(() => v));
  const labels = [
    [200, 19],
    [312, 104],
    [274, 250],
    [126, 250],
    [88, 104],
  ];
  return `<svg class="radar" role="img" aria-label="Radar de competências" viewBox="0 0 400 270">
  ${[1, 2, 3, 4].map((n) => `<polygon points="${shape(n)}" fill="#9986ff" fill-opacity=".035" stroke="#aba4c8" stroke-opacity=".38"/>`).join("")}
  ${order.map((_, i) => `<path d="M200 140 L${point(i, 4).join(" ")}" stroke="#bfbed6" stroke-opacity=".28"/>`).join("")}
  ${lines.map((l) => `<polygon points="${poly(l.v)}" fill="${l.c}" fill-opacity="${l.dash ? 0 : hero ? 0.22 : 0.13}" stroke="${l.c}" stroke-width="${l.dash ? 2 : 2.6}" stroke-linejoin="round" stroke-dasharray="${l.dash ? "5 4" : "none"}"/>${l.dash ? "" : l.v.map((v, i) => (v ? `<circle cx="${point(i, v)[0]}" cy="${point(i, v)[1]}" r="4.4" fill="${l.c}" stroke="#121122" stroke-width="1.4"/>` : "")).join("")}`).join("")}
  ${order.map((d, i) => `<text x="${labels[i][0]}" y="${labels[i][1]}" text-anchor="${i === 1 ? "start" : i === 4 ? "end" : "middle"}" fill="#f5f4ff" font-size="14" font-weight="600">${data.disc[d].curto}</text>`).join("")}</svg>`;
}
function chart(hero = false) {
  const lines = series();
  return `<div class="chart">${radar(
    lines.filter((_, i) => show[i]),
    hero,
  )}<div class="legend">${lines.map((l, i) => `<button data-a="toggle:${i}" aria-pressed="${show[i]}"><i style="--tint:${l.c}" class="${l.dash ? "dashed" : ""}"></i>${l.name}</button>`).join("")}</div></div>`;
}

let panelIndex = 0,
  rowPage = 0,
  planMode = 0,
  stackMode = 0,
  currentQuestion = 0,
  bookPage = 0,
  book = [],
  bookTitle = "",
  query = "",
  menuPage = 0;
const narrow = () => innerWidth < 1024 || innerHeight <= 540;

const tool = (action, i, label, cls = "round") =>
  `<button class="${cls}" data-a="${action}" aria-label="${esc(label)}" title="${esc(label)}">${icon(i, 20)}</button>`;
const optionList = (items, current) =>
  items
    .map(
      (t, i) =>
        `<option value="${i}" ${i === current ? "selected" : ""}>${esc(t)}</option>`,
    )
    .join("");
const dimNames = ["Base IA", "Requisitos", "Testes", "Design", "Construção"];
const routes = [
  ["perfil", "Meu perfil", "house"],
  ["avaliacao", "Avaliação", "notebook-pen"],
  ["competencias", "Competências", "layout-grid"],
  ["stack", "Stack técnica", "layers"],
  ["time", "Meu time", "users-round"],
  ["resultado", "Resultados", "chart-pie"],
  ["plano", "Listas para o PDI", "trending-up"],
];
const route = () =>
  invite
    ? "avaliacao"
    : routes.some(([id]) => id === location.hash.slice(1))
      ? location.hash.slice(1)
      : "perfil";
const mark = `<img src="/pitang.png" alt="Pitang Agile IT" class="brand">`;
// Uma versão anterior podia guardar cópias do mesmo exemplo após uma edição.
// Distinguimos essas cópias na interface sem alterar os nomes gravados.
function profileName(p) {
  if (!p.demo || p.name !== "Exemplo do portal" || !db) return p.name;
  const samples = db.people.filter((item) => item.demo && item.name === p.name);
  if (samples.length < 2) return p.name;
  const original =
    samples.find((item) =>
      ["ans", "lead"].every(
        (key) =>
          JSON.stringify(item[key]) === JSON.stringify(data.exemplo[key]),
      ),
    ) ?? samples[0];
  if (p.id === original.id) return p.name;
  const copies = samples.filter((item) => item.id !== original.id);
  return copies.length === 1
    ? "Exemplo editado"
    : "Exemplo editado " + (copies.indexOf(p) + 1);
}
const pendingLabel = (n) => (n === 1 ? "1 pendente" : n + " pendentes");
function shell(content) {
  const active = route();
  const title = routes.find((r) => r[0] === active)[1];
  const pending = s ? s.required.length - s.done : 0;
  const colleagues = invite
    ? []
    : [
        person,
        ...db.people.filter(
          (p) => p.id !== person.id && p.project === person.project,
        ),
      ].slice(0, 3);
  const nav = routes
    .map(
      ([id, t, i]) =>
        `<a href="#${id}" title="${t}" aria-label="${t}${id === "avaliacao" && pending ? " " + pendingLabel(pending) : ""}" ${id === active ? 'aria-current="page"' : ""} class="${id === active ? "active" : ""}">${icon(i, 20)}<span>${t}</span> ${id === "avaliacao" && pending ? `<b>${pending}</b>` : ""}</a>`,
    )
    .join("");
  return `<div class="frame ${invite ? "invited" : ""}">
 <button class="skip" data-a="skip">Ir para o conteúdo</button><aside class="rail" aria-label="Pitang Skills"><div class="logo-slot">${mark}</div>
 ${
   invite
     ? ""
     : `<nav aria-label="Navegação principal">${nav}</nav>
 <section class="squad"><button data-a="profiles" class="squad-title">Perfis do time ${icon("chevron-right", 16)}</button>
 ${colleagues.map((p) => `<button class="team-mate" data-a="select:${p.id}" title="${esc(profileName(p))}" aria-pressed="${person === p}">${avatar(p)}<span>${esc(profileName(p))}</span>${p === person ? icon("circle-check", 16) : ""}</button>`).join("")}
 ${button("new", "Adicionar perfil", "squad-add", "plus")}</section>
 <div class="rail-bottom">${button("help", "Como funciona", "side-action", "circle-help")}${button("more", "Mais ações", "side-action", "sliders-horizontal")}</div>`
 }</aside>
 <div class="arena"><header class="app-head">
 <div class="crumb"><a href="#perfil">Início</a>${icon("chevron-right", 16)}<h1>${invite ? "Visão do líder" : title}</h1></div>
 ${
   invite
     ? `<b>${esc(person.name)}</b>`
     : `<button class="finder" data-a="search" aria-label="Buscar competências… Ctrl K" aria-keyshortcuts="Control+k Meta+k">${icon("search", 20)}<span>Buscar competências…</span><kbd>Ctrl K</kbd></button>
 <div class="right-tools">
 <button class="team-switch" data-a="profiles" title="Trocar perfil"><span>${esc(person.project || "Meus perfis")}</span>${icon("chevron-down", 16)}</button>
 ${s ? tool("info", "info", "Progresso da avaliação", "alerts") : tool("help", "circle-help", "Como funciona", "alerts")}
 <button class="account" data-a="profiles" aria-label="Trocar perfil" title="Trocar perfil">${avatar(person)}</button>
 </div>`
 }
 </header>
 <main class="screen screen-${tab}" tabindex="-1">${content}</main></div>
 ${invite ? "" : tool("more", "grip-horizontal", "Mais ações", "mobileTools")}
 </div>`;
}
function pathFields(p) {
  const bridges = data.papeis.find((x) => x.id === p.papel)?.pontes ?? [];
  return `<label>Qual é o seu papel hoje?<select name="papel" required>${opts([["", "Escolha o papel"], ...data.papeis.map((x) => [x.id, x.nome])], p.papel)}</select></label>
  <label>Qual é o seu nível?<select name="nivel" required>${opts([["", "Escolha o nível"], ...levels.map((n, i) => [i, n])], p.nivel ?? "")}</select></label>
  <label>Para onde quer ampliar?<select name="ponte" required ${!bridges.length ? "disabled" : ""}>${opts([...(bridges.length === 1 ? [] : [["", bridges.length ? "Escolha a ponte" : "Escolha o papel primeiro"]]), ...bridges.map((b) => [b.id, b.nome])], p.ponte)}</select></label>
  <p class="path-hint">${esc(bridges.find((b) => b.id === p.ponte)?.porque || "")}</p>`;
}
function startScreen() {
  const model = {
    name: profileName(person),
    project: person.project,
    photo: art(person),
    custom: !!person.photo,
    branded: !hasPhoto(person),
    setup: true,
  };
  return `<div class="where"><player-hub data-model="${esc(JSON.stringify(model))}"></player-hub>
  <div class="path-layout">
  <form id="start-path" class="box">
   <h2>Onde estou</h2>
   ${pathFields(person)}
   <button type="submit" class="primary">${route() === "perfil" || route() === "avaliacao" ? "Ir para a avaliação" : "Abrir " + routes.find(([id]) => id === route())[1]} ${icon("arrow-right", 16)}</button>
  </form>
  <section class="box path-map"><div class="spread"><h2>Meu mapa</h2></div>
   <p>Este mapa orienta seu desenvolvimento e seu PDI. Não é uma avaliação de desempenho.</p>
   <div class="path-disciplines">${order.map((d, i) => `<div><span class="crest type-${i}">${icon(["brain", "file-text", "shield-check", "pen-tool", "terminal"][i], 18)}</span><b>${esc(data.disc[d].nome)}</b><small data-path="${d}">${i ? "" : "Para todos"}</small></div>`).join("")}</div>
  </section></div></div>`;
}
function dashboard() {
  if (!s) return startScreen();
  const blocks = sections.slice(0, 4).map((name, i) => {
    const items = s.required.filter((c) => c.relation === name);
    return {
      name,
      detail: [
        data.disc.IA.nome,
        data.disc[s.p.casa].nome,
        s.bridge.nome,
        "Outras disciplinas",
      ][i],
      total: items.length,
      done: items.filter((c) => c.me != null).length,
    };
  });
  const model = {
    name: profileName(person),
    role: role(person),
    project: person.project || "Meu perfil",
    demo: !!person.demo && !profileName(person).startsWith("Exemplo editado"),
    photo: art(person),
    custom: !!person.photo,
    branded: !hasPhoto(person),
    progress: pct(s.done, s.required.length),
    pending: s.required.length - s.done,
    metrics: [
      {
        name: "Respondidas",
        value: s.done,
        total: s.required.length,
        action: "status:answered",
        glyph: "clipboard-check",
      },
      ...statuses.map(([k, name, glyph]) => ({
        name,
        value: s.count(k),
        action: "status:" + k,
        glyph: aliases[glyph] || glyph,
      })),
    ],
    facts: [
      ["Nível", levels[person.nivel], "edit"],
      ["Área principal", data.disc[s.p.casa].curto, "map"],
      ["Ponte", s.bridge.nome.replace("Ampliar para ", ""), "jump:2"],
      ["Progresso", pct(s.done, s.required.length) + "%", "info"],
      ["Pendentes", s.required.length - s.done, "status:missing"],
    ],
    blocks,
    lines: series(),
    dimensions: order.map((id, i) => ({
      id,
      name: dimNames[i],
      value: fmt(s.me[i]),
    })),
    next: s.required.find((c) => c.me == null)?.nome,
  };
  return `<player-hub data-model="${esc(JSON.stringify(model))}"></player-hub>`;
}

const statuses = [
  ["forte", "Pontos fortes", "trending-up", "#65e9b0"],
  ["esperado", "No esperado", "target", "#af8aff"],
  ["desenvolver", "A desenvolver", "zap", "#ffb264"],
];
function dataTable(head, rows) {
  return `<div class="scroll"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
const statusName = (k) => statuses.find((x) => x[0] === k)?.[1] || "–";
const note = (v) => (v === "na" ? "N/A" : (v ?? "–"));
function detail(full = false) {
  const options = [
    ["all", "Todas"],
    ...order.map((d) => [d, data.disc[d].curto]),
    ...statuses.map((x) => x.slice(0, 2)),
    ["answered", "Respondidas"],
    ["missing", "Pendentes"],
  ];
  const rows = s.items.filter((c) =>
    full
      ? c.target || c.me != null || c.leader != null
      : filter === "all" ||
        c.disc === filter ||
        (c.target && c.status === filter) ||
        (filter === "answered" && c.target && c.me != null) ||
        (filter === "missing" && c.target && c.me == null),
  );
  return `<section class="panel"><div class="spread">${heading("Competências")}${full ? "" : `<select id="filter" aria-label="Filtrar competências">${options.map(([k, t]) => `<option value="${k}" ${k === filter ? "selected" : ""}>${t}</option>`).join("")}</select>`}</div>
 ${dataTable(
   ["Competência", "Relação", "Eu", "Líder", "Esperado", "Resultado"],
   rows.map((c) => [
     button("item:" + c.id, c.id + " · " + esc(c.nome), "link"),
     c.relation,
     note(c.me),
     note(c.leader),
     c.target ?? "–",
     `<span class="${c.status}">${statusName(c.status)}</span>`,
   ]),
 )}
 ${rows.length ? "" : empty("Ainda não há competências neste filtro.")}</section>`;
}
const hasStack = () =>
  person.papel === "DV" ||
  Object.keys(person.tech).length > 0 ||
  Object.keys(person.review).length > 0;
const planCategories = [
  "Para chegar ao esperado",
  "Próximo passo na ponte",
  "Pontos fortes",
  "Diferenças com o líder",
  "Vivências a buscar",
];

function resultFinding() {
  const main = order
    .slice(1)
    .filter((d, i) => s.me[i + 1] >= 2.5)
    .sort((a, b) => s.me[order.indexOf(b)] - s.me[order.indexOf(a)])
    .slice(0, 2);

  return main.length
    ? "Sua teia puxa para " +
        main.map((d) => data.disc[d].nome).join(" e ") +
        "."
    : "Sua teia ainda está se formando.";
}
function statusSummary() {
  return `<div class="summary">${statuses.map(([k, t, i, c]) => `<div style="--tint:${c}">${icon(i, 22)}<strong>${s.count(k)}</strong>${t}</div>`).join("")}</div>`;
}
function portalSummary() {
  return `<section class="box result report">
   <header><h2>${esc(resultFinding())}</h2>
   <p>${esc(role(person))} · ${levels[person.nivel]} · ${esc(s.bridge.nome)}</p>
   <p>${s.leadPresent ? "O líder já respondeu." : "O líder ainda não respondeu."}</p></header>
   ${statusSummary()}
   <div class="report-links"><h2>Listas para o PDI</h2>
   ${planCategories.map((label, i) => button("plan:" + i, label + icon("chevron-right", 16), "plan-link")).join("")}</div>
  </section>`;
}
function results() {
  const finding = resultFinding();
  return `<div class="spread"><h1>Meus resultados</h1>${button("export", "Exportar", "ghost", "download")}</div><p>${esc(person.name)} · ${role(person)} · ${levels[person.nivel]} · ${s.bridge.nome}</p>
 <div class="grid"><section class="panel">${heading("Radar de competências")}${chart()}</section>
 <section class="panel">${heading("Comparativo")}<p>${esc(finding)}</p>
 ${dataTable(
   ["Disciplina", "Esperado", "Eu", "Líder"],
   order.map((d, i) => [
     data.disc[d].nome,
     fmt(s.expected[i]),
     fmt(s.me[i]),
     s.leadPresent ? fmt(s.leader[i]) : "–",
   ]),
 )}
 <div class="actions">${button("invite", "Convidar líder", "ghost", "user-round-plus")}${button("simulate", "Simular resposta", "text")}</div></section></div>
 ${statusSummary()}
 ${plan()}${detail(true)}${hasStack() ? stack() : ""}`;
}
function list(title, arr, render, msg = "Nenhum item nesta categoria.") {
  return `<section class="panel list">${heading(title)}${arr.length ? arr.map((x) => `<div class="line">${render(x)}</div>`).join("") : empty(msg)}</section>`;
}
const nextText = (c) => (c.tecnica ? data.escala[c.v]?.[2] : c.niveis[c.v]);
function rankGap(a, b) {
  const order = ["Casa", "Base", "Ponte", "Básico"];
  return (
    b.target - b.v - a.target + a.v ||
    order.indexOf(a.relation) - order.indexOf(b.relation)
  );
}
function plan() {
  const gaps = s.items
    .filter((c) => c.status === "desenvolver")
    .sort(rankGap)
    .slice(0, 6);
  const strengths = s.items
    .filter((c) => c.status === "forte")
    .sort((a, b) => b.v - (b.target || 0) - a.v + (a.target || 0))
    .slice(0, 6);
  const diff = s.items
    .filter((c) => numeric(c.me) && numeric(c.leader) && c.me !== c.leader)
    .sort((a, b) => Math.abs(b.me - b.leader) - Math.abs(a.me - a.leader))
    .slice(0, 6);
  const next = (c) =>
    `<b>${esc(c.nome)}</b><small>Hoje ${c.v} · Esperado ${c.target} · ${c.relation}</small><p>${esc(nextText(c))}</p>`;
  return `<h2>Listas para o PDI</h2>
 <div class="grid lists">
 ${list("Para chegar ao esperado", gaps, next, "Nenhum resultado abaixo do esperado entre as respostas atuais.")}
 ${list(
   "Próximo passo na ponte",
   s.items.filter((c) => c.relation === "Ponte" && numeric(c.v) && c.v < 4),
   next,
   "Responda às competências da ponte para ver os próximos passos.",
 )}
 ${list("Pontos fortes", strengths, (c) => `<b>${esc(c.nome)}</b><small>Hoje ${c.v} · ${c.target ? "Esperado " + c.target : "Explorando"}</small>`)}
 ${list("Diferenças com o líder", diff, (c) => `<b>${esc(c.nome)}</b><small>Eu ${c.me} · Líder ${c.leader}</small>`, s.leadPresent ? "Sem divergências nas notas em comum." : "Aguardando a visão do líder.")}
 ${list(
   "Vivências a buscar",
   s.items.filter((c) => c.unavailable),
   (c) => esc(c.nome),
 )}
 </div>`;
}

function techRadar(groups, mine) {
  const names = [
    "Linguagem",
    "Transição",
    "Stack cliente",
    "Banco relacional",
    "NoSQL",
    "Mensageria",
    "Cache",
    "Padrões e DDD",
    "Arquitetura",
    "Agentes",
    "SDD",
    "Revisão IA",
    "Observabilidade",
    "Testes",
  ];
  const point = (i, r) => [
    300 + Math.sin((i * Math.PI) / 7) * r,
    196 - Math.cos((i * Math.PI) / 7) * r,
  ];
  const polygon = (vs, c, fill = 0, dash = "none") =>
    `<polygon points="${vs.map((v, i) => point(i, v * 51).join(",")).join(" ")}" stroke="${c}" stroke-width="${fill || dash !== "none" ? 2.8 : 1}" fill="${c}" fill-opacity="${fill}" stroke-dasharray="${dash}"/>`;
  const vs = (rows) => rows.map((g) => (g.missing || g.na ? 0 : g.rank));
  const reviewed = Object.keys(person.review).length > 0;
  if (!printing) {
    const lines = [
      { name: "Minha visão", c: primaryColor, v: vs(mine.groups) },
      {
        name: "Nível atual",
        c: violet,
        v: names.map(() => person.nivel + 1),
        dash: true,
      },
    ];
    if (reviewed) lines.push({ name: "Com liderança", c: blue, v: vs(groups) });
    return `<div class="chart techchart">${visual("technical", names, lines)}<div class="legend">${lines.map((l) => `<span><i style="--tint:${l.c}" class="${l.dash ? "dashed" : ""}"></i>${l.name}</span>`).join("")}</div></div>`;
  }
  return `<div class="chart techchart"><svg class="radar" viewBox="0 0 600 400" role="img" aria-label="Radar das 14 competências técnicas">
 ${[1, 2, 3]
   .map((n) =>
     polygon(
       names.map(() => n),
       "#55516c",
     ),
   )
   .join("")}
 ${names.map((n, i) => `<path d="M300 196 L${point(i, 153).join(" ")}" stroke="#48445e"/><text x="${point(i, 170)[0]}" y="${point(i, 170)[1] + 5}" text-anchor="${i % 7 === 0 ? "middle" : i > 7 ? "end" : "start"}" fill="#fff" font-size="15">${n}</text>`).join("")}
 ${polygon(
   names.map(() => person.nivel + 1),
   violet,
   0,
   "6 5",
 )}${polygon(vs(mine.groups), primaryColor, 0.16)}${reviewed ? polygon(vs(groups), blue, 0.1) : ""}</svg>
 <div class="legend"><span style="color:${primaryColor}">Minha visão</span><span style="color:${violet}">Nível atual</span>${reviewed ? `<span style="color:${blue}">Com liderança</span>` : ""}</div></div>`;
}
const importer = () =>
  `<label class="ghost upload">${icon("upload", 16)} Importar Excel V3<input class="fileChoice" type="file" accept=".xlsx" data-xlsx></label>`;
function stack() {
  const { groups, median, count, missing, tasks } = s.tech;
  const mine = technical(data, person, "me");
  const line = (t) =>
    `<b>${t.id} · ${esc(t.nome)}</b><small>Atuação ${note(t.v)} · Esperado ${t.target}${t.next != null ? " · Próximo nível " + t.next : ""}</small>`;
  return `<section class="panel"><div class="spread">${heading("Stack técnica V3", "layers")}<div class="actions">${importer()}${button("technical", "Avaliar atividades", "primary")}</div></div>
 <p>${esc(person.name)} · ${esc(person.project || "Sem projeto")} · Líder — ${esc(person.boss || "Não informado")}</p>
 <div class="summary"><div><strong>${ranks[median] ?? "–"}</strong>${median == null ? "Nível demonstrado" : compare(median, person.nivel + 1)}</div><div><strong>${count}/14</strong>Na mediana</div><div><strong>${missing}</strong>Sem resposta</div></div>
 <div class="spread"><p>Mediana dos grupos completos com vivência. A resposta da liderança prevalece por atividade.</p>
</div>
 ${techRadar(groups, mine)}
 <div class="summary techCounts">${["Acima do meu nível", "No meu nível", "Abaixo do meu nível", "Sem vivência no projeto", "Faltam respostas"].map((label, i) => `<div><strong>${groups.filter((g) => (i === 4 ? g.missing : i === 3 ? g.comparison === label : g.comparison === label)).length}</strong>${label}</div>`).join("")}</div>
 ${dataTable(
   [
     "Competência",
     "Minha visão",
     "Demonstrado",
     "Régua",
     "Comparativo",
     "Próximo nível",
   ],
   groups.map((g, i) => [
     button("tech:" + i, esc(g.nome), "link"),
     mine.groups[i].label,
     g.label,
     g.missing || g.na ? "–" : "●".repeat(g.rank) + "○".repeat(3 - g.rank),
     g.comparison,
     g.next && !g.missing && !g.na
       ? g.next.name +
         " · " +
         (g.next.total ? g.next.hits + " de " + g.next.total : "Sem vivência")
       : "–",
   ]),
 )}
 <details><summary>Respostas e comentários</summary>${dataTable(
   ["Atividade", "Eu", "Líder", "Comentário", "Feedback"],
   tasks.map((t) => [
     esc(t.id + " " + t.nome),
     note(person.tech[t.id]),
     note(person.review[t.id]),
     esc(person.notes[t.id]),
     esc(person.feedback[t.id]),
   ]),
 )}</details></section>
 <div class="grid lists">
 ${list(
   "Abaixo do nível atual",
   tasks.filter((t) => t.v < t.target),
   line,
 )}
 ${list(
   "Rumo ao próximo nível",
   tasks.filter((t) => t.v >= t.target && t.v < t.next),
   line,
 )}
 ${list(
   "Acima do esperado",
   tasks.filter((t) => t.v > t.target),
   line,
 )}
 ${list(
   "Sem vivência no projeto",
   tasks.filter((t) => t.v === "na"),
   line,
 )}
 </div>`;
}
function teamView() {
  const all = [
    ...db.people.map((p) => {
      const info = ready(p) ? stats(data, p) : null;
      return {
        id: p.id,
        nome: profileName(p),
        papel:
          (p.project || role(p)) +
          " · " +
          (levels[p.nivel] ?? "Sem avaliação") +
          (p.demo ? " · Exemplo" : ""),
        v: info?.me || order.map(() => 0),
        source: p,
      };
    }),
    ...data.time.map((p) => ({ ...p, papel: p.papel + " · Exemplo" })),
  ];
  team ??= all
    .filter(
      (p) =>
        p.id === person.id ||
        db.people.find((x) => x.id === p.id)?.project === person.project,
    )
    .map((p) => p.id);
  const people = all.map((p, i) => ({ ...p, c: colors[i % 5] }));
  const on = people.filter((p) => team.includes(p.id));
  const best = order.map((_, i) => Math.max(0, ...on.map((p) => p.v[i])));
  const low = best.indexOf(Math.min(...best.slice(1)), 1);
  return `<section class="box sheet"><div class="spread"><h2>Pessoas <small class="team-count">${on.length}/${all.length}</small></h2>${button("new", "Criar perfil", "ghost", "plus")}</div>
 ${paged(people, (p) => `<label class="member">${p.source ? avatar(p.source) : icon("users-round", 24)}<input type="checkbox" style="accent-color:${p.c}" data-team="${p.id}" ${team.includes(p.id) ? "checked" : ""}><div><b>${esc(p.nome)}</b><small>${esc(p.papel)}</small></div></label>`)}
 </section><section class="box result team-result"><div class="spread"><h2>Cobertura do time</h2><small>Maior nota por disciplina</small></div>${radar([...on, ...(on.length > 1 ? [{ v: best, c: "white", dash: true, name: "Maior nota" }] : [])])}
 <p>${!on.length ? "Selecione alguém para começar." : !best.some(Boolean) ? "Ainda não há notas para comparar." : best[low] < 3 ? "Área menos coberta — " + data.disc[order[low]].nome : "Todas as disciplinas cobertas com autonomia."}</p>
 <div class="coverage">${order.map((d, i) => `<div>${dimNames[i]} <b>${fmt(best[i])}</b>${bar((best[i] / 4) * 100, colors[i])}</div>`).join("")}</div></section>`;
}
const sections = ["Base", "Casa", "Ponte", "Básico", "Explorar", "Técnica"];

function paged(items, row, space = 0) {
  const n = Math.max(
    1,
    Math.floor(
      (innerHeight - (narrow() ? 275 : 305) - space) / (narrow() ? 83 : 73),
    ),
  );
  const count = Math.max(1, Math.ceil(items.length / n));
  rowPage = Math.max(0, Math.min(rowPage, count - 1));
  return `<div class="rows">${
    items
      .slice(rowPage * n, rowPage * n + n)
      .map(row)
      .join("") || empty("Nenhum item nesta categoria.")
  }</div>
 <div class="pager"><button data-a="rows:-1" ${!rowPage ? "disabled" : ""}>${icon("chevron-left")} Anterior</button><span>${rowPage + 1} / ${count}</span><button data-a="rows:1" ${rowPage === count - 1 ? "disabled" : ""}>Próxima ${icon("chevron-right")}</button></div>`;
}
const rowButton = (act, title, subtitle, right = "") =>
  `<button class="row" data-a="${act}"><span><b>${esc(title)}</b><small>${esc(subtitle)}</small></span><strong>${esc(right)}</strong>${icon("chevron-right", 17)}</button>`;
function skillList() {
  const options = [
    ["all", "Todas"],
    ...order.map((d) => [d, data.disc[d].curto]),
    ...statuses.map((x) => x.slice(0, 2)),
    ["answered", "Respondidas"],
    ["missing", "Pendentes"],
  ];
  const rows = s.items.filter(
    (c) =>
      filter === "all" ||
      c.disc === filter ||
      (c.target && c.status === filter) ||
      (filter === "answered" && c.target && c.me != null) ||
      (filter === "missing" && c.target && c.me == null),
  );
  return `<section class="box sheet"><div class="spread"><h2>${rows.length} competências</h2><select id="filter" aria-label="Filtrar competências">${opts(options, filter)}</select></div>
 ${paged(rows, (c) => rowButton("item:" + c.id, c.id + " · " + c.nome, c.relation + " · Eu " + note(c.me) + " · Líder " + note(c.leader) + " · Alvo " + note(c.target), statusName(c.status)))}</section>`;
}
const summaryBox = () =>
  `<div class="summary"><div><strong>${ranks[s.tech.median] ?? "–"}</strong>${s.tech.median == null ? "Nível demonstrado" : compare(s.tech.median, person.nivel + 1)}</div><div><strong>${s.tech.count}/14</strong>Na mediana</div><div><strong>${s.tech.missing}</strong>Sem resposta</div></div>`;
function resultScreen() {
  const actions = `<div class="actions">${button("invite", "Convidar líder", "primary", "user-round-plus")}${button("simulate", "Simular resposta", "ghost")}${button("go:plano", "Meu PDI", "ghost")}</div>`;
  return `<section class="box result"><div class="spread"><h2>Radar de competências</h2>${tool("export", "download", "Exportar resultado", "plain")}</div>${chart()}
 ${dataTable(
   ["Disciplina", "Eu", "Alvo", "Líder"],
   order.map((d, i) => [
     data.disc[d].curto,
     fmt(s.me[i]),
     fmt(s.expected[i]),
     s.leadPresent ? fmt(s.leader[i]) : "–",
   ]),
 )}${actions}</section>
 ${hasStack() ? stackResult() : portalSummary()}`;
}
function stackResult() {
  return `<section class="box result"><div class="spread"><h2>Stack técnica</h2>${tool("go:stack", "arrow-up-right", "Detalhar stack", "plain")}</div>${summaryBox()}${techRadar(s.tech.groups, technical(data, person, "me"))}
 <div class="actions">${button("go:competencias", "Ver competências", "ghost")}${button("go:stack", "Ver atividades", "ghost")}</div></section>`;
}
function stackScreen() {
  const { groups, tasks } = s.tech,
    mine = technical(data, person, "me");
  const options = [
    "Competências técnicas",
    "Todas as atividades",
    "Abaixo do nível atual",
    "Rumo ao próximo nível",
    "Acima do esperado",
    "Sem vivência",
  ];
  const rows = [
    groups,
    tasks,
    tasks.filter((t) => t.v < t.target),
    tasks.filter((t) => t.v >= t.target && t.v < t.next),
    tasks.filter((t) => t.v > t.target),
    tasks.filter((t) => t.v === "na"),
  ][stackMode];
  return `<section class="box result"><div class="spread"><h2>Stack técnica V3</h2>${tool("rules", "sliders-horizontal", "Régua técnica", "plain")}</div>
 ${summaryBox()}${techRadar(groups, mine)}<div class="actions">${importer()}${button("technical", "Avaliar atividades", "primary")}</div></section>
 <section class="box sheet"><div class="spread"><select id="stackMode" aria-label="Visão da stack">${optionList(options, stackMode)}</select><b>${rows.length}</b></div>
 ${paged(rows, (t) => (stackMode ? rowButton("task:" + t.id, t.id + " · " + t.nome, "Eu " + note(person.tech[t.id]) + " · Líder " + note(person.review[t.id]) + (stackMode === 5 ? "" : " · " + (stackMode === 3 ? "Próximo nível " + t.next : "Esperado " + t.target))) : rowButton("tech:" + groups.indexOf(t), t.nome, t.label + " · " + (t.missing ? pendingLabel(t.missing) : t.comparison), t.na || t.missing ? "" : "●".repeat(t.rank) + "○".repeat(3 - t.rank))))}</section>`;
}
function planScreen() {
  const rows = [
    s.items
      .filter((c) => c.status === "desenvolver")
      .sort(rankGap)
      .slice(0, 6),
    s.items.filter((c) => c.relation === "Ponte" && numeric(c.v) && c.v < 4),
    s.items
      .filter((c) => c.status === "forte")
      .sort((a, b) => b.v - (b.target || 0) - a.v + (a.target || 0))
      .slice(0, 6),
    s.items
      .filter((c) => numeric(c.me) && numeric(c.leader) && c.me !== c.leader)
      .sort((a, b) => Math.abs(b.me - b.leader) - Math.abs(a.me - a.leader))
      .slice(0, 6),
    s.items.filter((c) => c.unavailable),
  ][planMode];
  return `<section class="box sheet"><div class="spread"><select id="planMode" aria-label="Lista de desenvolvimento">${optionList(planCategories, planMode)}</select>${tool("copy", "copy", "Copiar resumo do PDI", "plain")}</div>
 ${paged(rows, (c) => rowButton("priority:" + c.id, c.nome, "Eu " + note(c.me) + " · Líder " + note(c.leader) + " · Alvo " + note(c.target), c.relation))}
 </section>`;
}
function priority(id) {
  const c = s.items.find((c) => c.id === id);
  const text = planMode === 0 || planMode === 1 ? nextText(c) : c.frase;
  modal(
    "Listas para o PDI",
    `<h3>${esc(c.nome)}</h3><p>${esc(text || c.frase)}</p><div class="actions">${button("close", "Voltar", "ghost")}</div>`,
  );
}
function assessment() {
  const tech = group === "Técnica",
    src = tech ? (who === "lead" ? "review" : "tech") : who;
  const list = tech
    ? data.tasks
    : sections
        .slice(0, 5)
        .flatMap((k) => s.items.filter((c) => c.relation === k));
  const set = tech
    ? s.tech.groups[stage].rows
    : list.filter((c) => c.relation === group);
  if (activeId) {
    const i = set.findIndex((c) => c.id === activeId);
    currentQuestion = Math.max(i, 0);
    activeId = null;
  }
  currentQuestion = Math.min(currentQuestion, set.length - 1);
  const c = set[currentQuestion],
    idx = list.findIndex((t) => t.id === c.id);
  const answered = (tech ? list : s.required).filter((t) =>
    tech
      ? person[src][t.id] != null
      : (who === "lead" ? t.leader : t.me) != null,
  ).length;
  const total = tech ? list.length : s.required.length;
  const position = group === "Explorar" ? idx + 1 - s.required.length : idx + 1;
  const size =
    group === "Explorar" ? list.length - s.required.length : s.required.length;
  const jump = tech
    ? s.tech.groups.map((g, i) => i + 1 + ". " + g.nome)
    : set.map((t) => t.id + " · " + t.nome);
  const profileLabel = invite
    ? button("submit", "Enviar avaliação", "primary")
    : `<select id="who" aria-label="Visão">${opts(
        [
          ["ans", "Minha visão"],
          ["lead", "Meu líder"],
        ],
        who,
      )}</select>`;
  return `<section class="box quiz">
 <div class="spread qhead"><div class="switch">${sections.map((k) => button("group:" + k, k === "Técnica" ? "Stack técnica" : k === "Explorar" ? "Explorar (opcional)" : k, k === group ? "chosen" : "ghost").replace("<button ", `<button aria-pressed="${k === group}" `)).join("")}</div>
 <select id="section" aria-label="Bloco de avaliação">${opts(
   sections.map((k) => [
     k,
     k === "Técnica"
       ? "Stack técnica"
       : k === "Explorar"
         ? "Explorar (opcional)"
         : k,
   ]),
   group,
 )}</select>${profileLabel}${invite ? "" : tool("assessmentMenu", "ellipsis", "Opções de avaliação", "plain")}</div>
 <div class="qprogress"><select id="${tech ? "stage" : "question"}" aria-label="Escolher competência">${optionList(jump, tech ? stage : currentQuestion)}</select>${bar(pct(answered, total))}<span>${answered} de ${total}</span></div>
 ${card(c, tech, src)}
 <div class="spread stepper"><button data-a="step:-1" ${!idx ? "disabled" : ""}>${icon("chevron-left")} Anterior</button><span>${tech ? c.id : position + " / " + size}</span>
 ${!tech && idx === s.required.length - 1 && !invite ? button("go:resultado", "Resultado", "ghost") : ""}
 ${idx === list.length - 1 ? button(invite ? "submit" : "go:resultado", invite ? "Enviar" : "Ver resultados", "primary") : button("step:1", "Próxima " + icon("chevron-right"), "primary")}</div></section>`;
}
function step(dir) {
  const tech = group === "Técnica";
  const list = tech
    ? data.tasks
    : sections
        .slice(0, 5)
        .flatMap((k) => s.items.filter((c) => c.relation === k));
  const current = (
    tech ? s.tech.groups[stage].rows : list.filter((c) => c.relation === group)
  )[currentQuestion];
  const next = list[list.findIndex((c) => c.id === current.id) + dir];
  if (!next) return;
  if (tech) stage = s.tech.groups.findIndex((g) => g.id === next.group);
  else group = next.relation;
  activeId = next.id;
  render();
}
let bookTask;
function addTaskButton() {
  if (bookTask)
    $("#popup").insertAdjacentHTML(
      "beforeend",
      button("openTask:" + bookTask, "Avaliar atividade", "primary"),
    );
}
function readBook(title, entries) {
  bookTask = null;
  bookTitle = title;
  bookPage = 0;
  book = entries.flatMap(([heading, value]) => {
    const paragraphs = String(value).split(/(?<=\.)\s+/);
    const pages = [""];
    for (const paragraph of paragraphs) {
      for (const word of paragraph.split(" ")) {
        if (pages.at(-1).length + word.length > (innerHeight < 500 ? 140 : 380))
          pages.push("");
        pages[pages.length - 1] += word + " ";
      }
    }
    return pages.map((text) => [heading, text.trim()]);
  });
  turnBook(0);
}
function turnBook(delta) {
  bookPage += delta;
  const [label, t] = book[bookPage];
  modal(
    bookTitle,
    `<select id="book" aria-label="Tópico">${optionList(
      book.map((x) => x[0]),
      bookPage,
    )}</select><h3>${esc(label)}</h3><p>${esc(t)}</p>
 <div class="pager"><button data-a="turn:-1" ${!bookPage ? "disabled" : ""}>${icon("chevron-left")} Voltar</button><span>${bookPage + 1} / ${book.length}</span>${bookPage === book.length - 1 ? button("close", "Concluir", "text") : button("turn:1", "Avançar " + icon("chevron-right"), "text")}</div>`,
  );
  addTaskButton();
}
function help() {
  readBook("Como funciona", [
    [
      "Onde estou",
      "Este mapa orienta o seu desenvolvimento e o seu PDI. Não é uma avaliação de desempenho. Marque o que você faz hoje, não o que o cargo pede. Leva de 15 a 20 minutos.",
    ],
    ...data.como.slice(0, 9),
    [
      "Quem vê o quê",
      "O protótipo prevê acesso individual, do líder ao seu time e da gerência ao consolidado. Nesta versão local, quem usa o mesmo navegador pode consultar os perfis salvos.",
    ],
    ...data.scaleTech,
    ...data.porque.map((p) => ["Por que estamos mudando", p]),
    [
      "Privacidade",
      "A versão V3 guarda os perfis neste navegador. O convite envia nome, papel, nível e ponte ao servidor e armazena a resposta do líder por sete dias.",
    ],
  ]);
}
function profiles() {
  const n =
    innerHeight < 525 ? 2 : innerWidth < 480 && innerHeight < 690 ? 2 : 4;
  const arr = db.people;
  menuPage = Math.max(0, Math.min(Math.ceil(arr.length / n) - 1, menuPage));
  modal(
    "Perfis",
    `<p>Perfis e respostas ficam disponíveis neste navegador.</p>
 <team-grid data-model="${esc(JSON.stringify(arr.slice(menuPage * n, (menuPage + 1) * n).map((p) => ({ id: p.id, active: person.id === p.id, art: art(p), mode: p.photo ? "custom" : p.avatar === 4 ? "diego" : "branded", name: profileName(p), caption: (levels[p.nivel] || "Papel a definir") + (p.demo ? " · Exemplo" : "") }))))}"></team-grid>
 ${arr.length > n ? `<div class="pager"><button class="text" data-a="people:-1" ${!menuPage ? "disabled" : ""}>Voltar</button>${menuPage + 1}/${Math.ceil(arr.length / n)}<button class="text" data-a="people:1" ${(menuPage + 1) * n >= arr.length ? "disabled" : ""}>Avançar</button></div>` : ""}
 <div class="actions">${button("new", "Criar perfil", "primary", "plus")}${button("edit", "Editar perfil", "ghost", "pencil")}${importer()}</div>`,
  );
}
function lookup() {
  const normalize = (t) =>
    t
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const rows = [...data.comps, ...data.tasks].filter((c) =>
    normalize(c.id + " " + c.nome).includes(normalize(query)),
  );
  const n = innerHeight < 530 ? 2 : innerHeight < 700 ? 4 : 6;
  menuPage = Math.min(
    Math.max(0, menuPage),
    Math.max(0, Math.ceil(rows.length / n) - 1),
  );
  $("#hits").innerHTML =
    rows
      .slice(menuPage * n, menuPage * n + n)
      .map((c) =>
        rowButton(
          (c.disc ? "item:" : "task:") + c.id,
          c.nome,
          c.id + " · " + (c.disc ? data.disc[c.disc].nome : "Stack técnica"),
        ),
      )
      .join("") || empty("Nenhum resultado. Tente outro termo.");
  $("#pages").innerHTML =
    `<button class="text" data-a="searchPage:-1" ${menuPage === 0 ? "disabled" : ""}>Voltar</button><span aria-live="polite">${rows.length} resultados</span><button class="text" data-a="searchPage:1" ${(menuPage + 1) * n >= rows.length ? "disabled" : ""}>Avançar</button>`;
}
function more() {
  modal(
    "Ações",
    `<div class="menu">${[
      ["profiles", "Perfis", "users-round"],
      ["edit", "Editar perfil", "pencil"],
      ["go:competencias", "Competências", "layout-grid"],
      ["go:stack", "Stack técnica", "layers"],
      ["go:plano", "Meu PDI", "trending-up"],
      ["map", "Meu mapa", "map"],
      ["invite", "Convidar líder", "user-round-plus"],
      ["export", "Exportar", "download"],
      ["help", "Como funciona", "circle-help"],
      [
        "motion",
        document.documentElement.classList.contains("still")
          ? "Ativar animações"
          : "Reduzir movimento",
        "air-vent",
      ],
    ]
      .map(([a, t, i]) => button(a, t, "ghost", i))
      .join("")}${importer()}</div>`,
  );
}

function card(c, tech, src) {
  const value = person[src][c.id];
  const notes = who === "lead" ? "feedback" : "notes";
  const info = [
    ["O que mudou com IA", c.porque],
    ["Exemplo", c.exemplo],
    ["Atenção", c.cuidado],
  ].filter((a) => a[1]);
  const descriptions = tech
    ? c.examples
    : c.tecnica
      ? data.escala.map((x) => x[2])
      : c.niveis;
  return `<article class="panel question" id="q-${c.id}"><div class="title">${tag(c.id)}<h2>${esc(c.nome)}</h2></div>
 ${tech ? "" : `<p>${esc(c.frase)}</p>`}
 ${c.tecnica ? button("tech:" + (Number(c.id.slice(2)) - 1), "Avaliar atividade por atividade", "text", "layers") : ""}
 ${`<div class="options" role="group" aria-label="${esc(c.nome)}">${descriptions
   .map((d, i) => {
     const n = tech ? i : i + 1;
     return `<button data-a="rate:${src}:${c.id}:${n}" aria-pressed="${value === n}"><b>${value === n ? icon("circle-check", 16) : ""}${tech ? data.scaleTech[i][0] : n + " · " + data.escala[i][1]}</b><span>${esc(d)}</span></button>`;
   })
   .join("")}</div>
 <button class="na" data-a="rate:${src}:${c.id}:na" aria-pressed="${value === "na"}">${icon(value === "na" ? "circle-check" : "circle-minus", 17)}${tech ? "Meu projeto não exige" : data.na}</button>`}
  <div class="questionExtras">${button("scale:" + c.id, "Ver escala", "text", "info")}${tech ? `<textarea aria-label="Comentário de ${c.id}" maxlength="500" data-note="${c.id}" placeholder="Exemplo ou comentário (opcional)">${esc(person[notes][c.id])}</textarea>` : info.length ? button("questionHelp:" + c.id, "Saiba mais", "text", "book-open") : ""}</div></article>`;
}
const opts = (list, val) =>
  list
    .map(
      ([id, text]) =>
        `<option value="${id}" ${val === id ? "selected" : ""}>${esc(text)}</option>`,
    )
    .join("");
function editor(create) {
  const p = create ? fresh() : person;
  modal(
    create ? "Novo perfil" : "Editar perfil",
    `<form id="editor" data-create="${create}"><p>${p.demo ? "Dados de exemplo. Crie um perfil para responder do zero." : "Marque o que você faz hoje, não o que o cargo pede."}</p>
 <label>Nome<input name="name" autocomplete="name" required maxlength="48" value="${esc(p.name)}" placeholder="Nome e sobrenome"></label>
 <div class="formgrid"><label>Projeto<input name="project" maxlength="80" value="${esc(p.project)}"></label><label>Líder<input name="boss" maxlength="80" value="${esc(p.boss)}"></label></div>
 ${pathFields(p)}
 <div class="actions"><button class="primary">${create ? "Criar perfil" : "Salvar alterações"}</button>${p.demo ? button("new", "Criar perfil", "ghost") : button("close", "Cancelar", "ghost")}</div></form>`,
  );
}

function setPanel(i) {
  const pages = [...document.querySelectorAll(".split > *")];
  const last = panelIndex;
  panelIndex = Math.max(0, Math.min(i, pages.length - 1));
  pages.forEach((p, x) => {
    p.classList.toggle("current", x === panelIndex);
    p.inert = narrow() && x !== panelIndex;
  });
  if (
    last !== panelIndex &&
    narrow() &&
    pages[panelIndex] &&
    !document.documentElement.matches(".keyboard,.still") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    pages[panelIndex].animate([{ opacity: 0.6 }, { opacity: 1 }], {
      duration: 140,
      easing: "ease-out",
    });
  }
  document
    .querySelectorAll(".pageTabs button")
    .forEach((b, x) =>
      b.setAttribute("aria-pressed", String(x === panelIndex)),
    );
}
function render() {
  s = ready(person) ? stats(data, person) : null;
  tab = s || route() === "time" ? route() : "perfil";

  const prev = document.activeElement;
  const oldControl = prev?.dataset?.a,
    oldId = prev?.id,
    oldTeam = prev?.dataset?.team;
  const content = {
    perfil: dashboard,
    avaliacao: assessment,
    competencias: skillList,
    plano: planScreen,
    stack: stackScreen,
    resultado: resultScreen,
    time: teamView,
  }[tab]();
  const names = {
    resultado: ["Radar", hasStack() ? "Stack" : "Resumo"],
    stack: ["Visão geral", "Atividades"],
    time: ["Pessoas", "Cobertura"],
  }[tab];
  const pages = names
    ? `<div class="pageTabs">${names.map((t, i) => button("page:" + i, t, "")).join("")}</div>`
    : "";
  $("#app").innerHTML = shell(
    pages +
      (names && tab !== "perfil"
        ? `<div class="split">${content}</div>`
        : content),
  );
  if (names) setPanel(panelIndex);
  if (render.current && render.current !== tab) {
    $("main").focus({ preventScroll: true });
  } else if (prev?.isConnected === false) {
    const match = oldTeam
      ? document.querySelector('[data-team="' + CSS.escape(oldTeam) + '"]')
      : oldId
        ? document.getElementById(oldId)
        : oldControl
          ? document.querySelector('[data-a="' + CSS.escape(oldControl) + '"]')
          : null;
    if (match && match.getClientRects().length && !match.disabled)
      match.focus({ preventScroll: true });
    else if (document.documentElement.classList.contains("keyboard")) {
      $("main").tabIndex = -1;
      $("main").focus({ preventScroll: true });
    }
  }
  if (
    !document.documentElement.matches(".keyboard,.still") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    const frameKey = tab;
    if (render.previous && render.previous !== frameKey)
      $(".screen").animate(
        [
          { opacity: 0.35, transform: "translateX(8px)" },
          { opacity: 1, transform: "translateX(0)" },
        ],
        { duration: 180, easing: "cubic-bezier(.23,1,.32,1)" },
      );
    render.previous = frameKey;
  }
  render.current = tab;
  document.title = routes.find((r) => r[0] === tab)[1] + " · Pitang Skills";
  const q = $(".question");
  if (q)
    sessionStorage.setItem(
      "step-" + (invite || person.id),
      JSON.stringify({ group, stage, id: q.id.slice(2) }),
    );
}
function go(t) {
  close();
  rowPage = 0;
  panelIndex = 0;
  if (location.hash === "#" + t) render();
  else location.hash = t;
}
function chooseGroup(g) {
  group = g;
  stage = 0;
  currentQuestion = 0;
  const last = JSON.parse(
    sessionStorage.getItem("step-" + (invite || person.id)) || "null",
  );
  if (last?.group === group) {
    stage = last.stage;
    activeId = last.id;
  }
}
function mapView() {
  readBook("Meu mapa", [
    [
      role(person) + " · " + levels[person.nivel],
      s.required.length + " competências. " + s.bridge.porque,
    ],
    ...order.map((d) => [
      data.disc[d].nome,
      (data.mapNotes[person.papel]?.[d] ||
        sections
          .slice(0, 4)
          .map((k) => {
            const n = s.items.filter(
              (c) => c.disc === d && c.relation === k,
            ).length;
            return n ? n + " · " + k : "";
          })
          .filter(Boolean)
          .join(" / ") ||
        "Explorar (opcional)") +
        ". " +
        data.disc[d].muda,
    ]),
    [
      "Stack Comportamental",
      "14 competências e mais 3 para quem lidera. Esta etapa não está incluída na matriz técnica.",
    ],
  ]);
}
let touch;
document.addEventListener(
  "touchstart",
  (e) => {
    touch =
      e.touches.length === 1 &&
      !e.target.closest("dialog,select,input,textarea")
        ? e.touches[0]
        : null;
  },
  { passive: true },
);
document.addEventListener(
  "touchend",
  (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX,
      dy = e.changedTouches[0].clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    const dir = dx < 0 ? 1 : -1;
    if ($("player-hub"))
      $("player-hub").dispatchEvent(
        new CustomEvent("change-panel", { detail: dir }),
      );
    else if ($(".question")) step(dir);
    else if (narrow() && $(".pageTabs")) setPanel(panelIndex + dir);
    else if ($(".sheet")) {
      rowPage += dir;
      render();
    }
  },
  { passive: true },
);
window.addEventListener("resize", () => {
  if (
    !person ||
    $("#popup").open ||
    document.activeElement.matches("textarea,input") ||
    !$(".frame")
  )
    return;
  if ($(".sheet")) render();
  else if ($(".pageTabs")) setPanel(panelIndex);
});
document.addEventListener("keydown", (e) => {
  document.documentElement.classList.add("keyboard");
  if (e.key === "Escape" && e.target.id === "query" && $("#popup").open) {
    e.preventDefault();
    $("#popup").close();
    return;
  }
  if (
    !invite &&
    !$("#popup").open &&
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === "k"
  ) {
    e.preventDefault();
    handle("search");
    return;
  }
  if (
    $("#popup").open ||
    e.target.closest("select,textarea,input") ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if ($(".question") && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault();
    step(e.key === "ArrowRight" ? 1 : -1);
  }
});
document.addEventListener("pointerdown", () =>
  document.documentElement.classList.remove("keyboard"),
);

function select(p) {
  person = p;
  activeId = null;
  db.active = p.id;
  team = null;
  who = "ans";
  group = "Base";
  stage = 0;
  currentQuestion = 0;
  filter = "all";
  show = [true, true, true];
  save();
  go("perfil");
}
async function request(body) {
  const res = await fetch("/api/review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok)
    throw Error(
      res.status === 410
        ? "Convite expirado ou já respondido."
        : "Serviço de convites indisponível. Tente novamente.",
    );
  return res.json();
}
async function inviteLeader() {
  const { name, papel, ponte, nivel } = person;
  const p = person;
  if (!p.pending || Date.now() > p.pending.expires) {
    p.pending = {
      ...(await request({ op: "create", name, papel, nivel, ponte })),
      expires: Date.now() + 604800000,
    };
    if (!save() || p !== person) return;
  }
  const url = location.origin + "/?convite=" + p.pending.invite;
  modal(
    "Convidar meu líder",
    `<p>Quem receber o link verá seu nome, papel, nível e ponte e poderá responder uma vez, sem ver suas notas. A resposta substituirá a visão anterior do líder.</p>
 <input id="url" aria-label="Link para o líder" readonly value="${esc(url)}"><p>Válido até ${new Date(p.pending.expires).toLocaleDateString("pt-BR")}.${["localhost", "127.0.0.1"].includes(location.hostname) ? " Link local, válido apenas neste computador." : ""}</p>
 <div class="actions">${button("copylink", "Copiar link", "primary", "copy")}${button("sync", "Verificar resposta", "ghost")}</div>`,
  );
}
async function sync(manual = false) {
  const p = person,
    token = p.pending?.secret;
  if (!token || invite) return;
  const { result } = await request({ op: "result", token });
  if (!result) {
    if (manual) toast("Aguardando resposta do líder.");
    return;
  }
  if (p.pending?.secret !== token) return;
  Object.assign(p, result);
  delete p.pending;
  save();
  if (person === p) {
    if ($("#url")) close();
    render();
    toast("Visão do líder recebida.");
  }
}
function summary() {
  return [
    person.name + " · " + role(person) + " · " + levels[person.nivel],
    s.bridge.nome,
    order.map((d, i) => data.disc[d].curto + " " + fmt(s.me[i])).join(" · "),
    "Para chegar ao esperado",
    ...s.items
      .filter((c) => c.status === "desenvolver")
      .map((c) => `- ${c.nome} — hoje ${c.v}, esperado ${c.target}`),
  ].join("\n");
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copiado para a área de transferência.");
  } catch {
    modal(
      "Copie o texto",
      `<textarea aria-label="Resumo para copiar" readonly>${esc(text)}</textarea>`,
    );
    $("#popup textarea").select();
  }
}
const confirmAction = (title, text, action) =>
  modal(
    title,
    `<p>${text}</p><div class="actions">${button(action, { reset: "Limpar respostas", send: "Enviar avaliação", sim: "Simular resposta" }[action], "primary")}${button("close", "Cancelar")}</div>`,
  );
async function handle(a) {
  const [act, v, id, raw] = a.split(":");
  if (
    !s &&
    [
      "jump",
      "resume",
      "task",
      "item",
      "export",
      "map",
      "invite",
      "info",
      "copy",
      "technical",
      "openTask",
    ].includes(act)
  )
    return editor(false);
  switch (act) {
    case "skip":
      return $("main").focus({ preventScroll: true });
    case "player":
      return modal(
        "Meu perfil",
        `<div class="banner ${hasPhoto(person) ? "" : "branded"}" style="background-image:url(${art(person)})"></div><h2>${esc(person.name)}</h2><p>${esc(person.project)}${s ? " · " + role(person) + " · " + levels[person.nivel] : ""}${person.demo ? " · Dados de exemplo" : ""}</p><div class="actions">${button("profiles", "Trocar perfil", "ghost")}${button("resume", "Avaliação", "primary")}</div>`,
      );
    case "page":
      return setPanel(Number(v));

    case "motion": {
      const reduced = document.documentElement.classList.toggle("still");
      localStorage.setItem("pitang.reduceMotion", String(reduced));
      return more();
    }
    case "more":
      return more();
    case "people":
      menuPage += +v;
      return profiles();
    case "rows":
      rowPage += +v;
      break;
    case "jump": {
      who = "ans";
      group = sections[+v];
      currentQuestion = 0;
      activeId = s.required.find(
        (c) => c.relation === group && c.me == null,
      )?.id;
      return go("avaliacao");
    }
    case "search":
      query = "";
      menuPage = 0;
      modal(
        "Buscar",
        `<input id="query" type="search" placeholder="Ex.: requisitos" aria-label="Buscar competência"><div id="hits"></div><div id="pages" class="pager"></div>`,
      );
      lookup();
      $("#query").focus();
      return;
    case "searchPage":
      menuPage += +v;
      lookup();
      $("#hits button")?.focus({ preventScroll: true });
      return;
    case "turn":
      return turnBook(+v);
    case "priority":
      return priority(v);
    case "step":
      return step(+v);
    case "rules":
      return modal(
        "Régua técnica",
        `<p>O nível geral é a mediana dos grupos completos com vivência, arredondada para baixo. A resposta do líder prevalece por atividade.</p>
 <p>Mínimo para atingir o nível · <strong>${person.threshold}%</strong></p><p>${["Acima do meu nível", "No meu nível", "Abaixo do meu nível", "Sem vivência no projeto", "Faltam respostas"].map((t, i) => t + " · " + s.tech.groups.filter((g) => (i === 4 ? g.missing : g.comparison === t)).length).join("<br>")}</p>${button("close", "Concluir", "primary")}`,
      );
    case "task": {
      const t = s.tech.tasks.find((x) => x.id === v);
      const lines = [
        ["Atividade", t.nome],
        ["Esperado no meu nível", data.scaleTech[t.target][0]],
        ...(t.next == null
          ? []
          : [["Esperado no próximo nível", data.scaleTech[t.next][0]]]),
        [
          "Minha atuação",
          note(person.tech[v]) + " · " + (person.notes[v] || "Sem comentário"),
        ],
        [
          "Visão do líder",
          note(person.review[v]) +
            " · " +
            (person.feedback[v] || "Sem comentário"),
        ],
      ];
      readBook("Atividade " + v, lines);
      bookTask = v;
      addTaskButton();
      return;
    }
    case "openTask": {
      const t = data.tasks.find((x) => x.id === v);
      stage = s.tech.groups.findIndex((g) => g.id === t.group);
      group = "Técnica";
      activeId = v;
      return go("avaliacao");
    }
    case "questionHelp": {
      const c = s.items.find((c) => c.id === v);
      return readBook(
        c.id,
        [
          ["Competência", c.frase],
          ["O que mudou com IA", c.porque],
          ["Exemplo", c.exemplo],
          ["Atenção", c.cuidado],
        ].filter((x) => x[1]),
      );
    }
    case "scale": {
      const c =
        data.tasks.find((t) => t.id === v) || s.items.find((t) => t.id === v);
      const text =
        c.examples || (c.tecnica ? data.escala.map((x) => x[2]) : c.niveis);
      return readBook(
        c.id,
        text.map((t, i) => [
          c.examples ? data.scaleTech[i][0] : data.escala[i][1],
          t,
        ]),
      );
    }
    case "assessmentMenu":
      return modal(
        "Avaliação",
        `<div class="menu">${button("map", "Meu mapa")}${button("go:resultado", "Resultados")}${button("example", "Abrir exemplo")}${button("clear", "Limpar respostas")}${button("invite", "Convidar líder")}${button("help", "Como funciona")}</div>`,
      );

    case "close":
      return close();
    case "plan":
      planMode = +v;
      return go("plano");
    case "go":
      return go(v);
    case "resume": {
      who = "ans";
      const pending = sections.flatMap((section) =>
        s.required.filter((c) => c.relation === section && c.me == null),
      )[0];
      currentQuestion = 0;
      group = pending?.relation || "Base";
      activeId = s.done ? pending?.id : null;
      return go("avaliacao");
    }
    case "profiles":
      menuPage = 0;
      return profiles();
    case "select":
      return select(db.people.find((p) => p.id === v));
    case "new":
      return editor(true);
    case "edit":
      return editor(false);
    case "map":
      return mapView();
    case "help":
      return help();
    case "info":
      return modal(
        "Progresso da avaliação",
        `<p>O progresso considera as ${s.required.length} competências do seu caminho, inclusive as marcadas sem vivência. Os três indicadores comparam as notas disponíveis com o alvo de cada competência. Se houver nota do líder, ela prevalece.</p>` +
          button("map", "Ver meu mapa", "ghost", "map"),
      );
    case "toggle":
      if (
        show[v] &&
        show.slice(0, series().length).filter(Boolean).length === 1
      )
        return toast("Mantenha pelo menos uma série visível.");
      show[v] = !show[v];
      break;
    case "status":
    case "disc":
      filter = v;
      go("competencias");

      return;
    case "item": {
      const c = s.items.find((x) => x.id === v);
      group = c.relation;
      activeId = v;
      return go("avaliacao");
    }
    case "technical":
      stage = Math.max(
        0,
        s.tech.groups.findIndex((g) => g.missing),
      );
      currentQuestion = 0;
      group = "Técnica";
      who = "ans";
      return go("avaliacao");
    case "tech":
      stage = Number(v);
      currentQuestion = 0;
      group = "Técnica";
      return go("avaliacao");
    case "group":
      chooseGroup(v);
      break;
    case "who":
      who = v;
      break;
    case "rate": {
      const val = raw === "na" ? "na" : Number(raw);
      if (person[v][id] === val) delete person[v][id];
      else person[v][id] = val;
      save();
      render();
      document.querySelector(`[data-a="${a}"]`)?.focus({ preventScroll: true });
      return;
    }
    case "copy":
      return copy(summary());
    case "copylink":
      return copy($("#url").value);
    case "invite":
      return inviteLeader();
    case "sync":
      return sync(true);
    case "submit":
      if (
        !Object.keys(person.lead).length &&
        !Object.keys(person.review).length
      )
        return toast("Responda pelo menos um item.");
      return confirmAction(
        "Enviar avaliação?",
        "O envio é único. Confira se avaliou todas as competências e atividades desejadas.",
        "send",
      );
    case "send": {
      const { lead, review, feedback } = person;
      await request({ op: "submit", token: invite, lead, review, feedback });
      sessionStorage.removeItem(invite);
      close();
      $("#app").innerHTML =
        '<main class="wrap"><h1>Avaliação enviada</h1><p>A pessoa já pode consultar sua visão.</p></main>';
      return;
    }
    case "export":
      return modal(
        "Exportar resultado",
        `<p>Use a opção Salvar como PDF na janela de impressão para guardar o relatório completo.</p><div class="actions">${button("print", "Exportar PDF", "primary", "download")}${button("copy", "Copiar resumo do PDI", "ghost", "copy")}</div>`,
      );
    case "print": {
      close();
      const report = document.createElement("main");
      report.id = "report";
      printing = true;
      try {
        report.innerHTML = results();
      } finally {
        printing = false;
      }
      report.querySelectorAll("textarea").forEach((t) => {
        const text = document.createElement("p");
        text.textContent = t.value;
        t.replaceWith(text);
      });
      report.querySelectorAll("details").forEach((d) => (d.open = true));
      document.body.append(report);
      await document.fonts.ready;
      window.print();
      report.remove();
      return;
    }
    case "example": {
      let sample =
        db.people.find((p) => p.demo && p.labs === "sample") ??
        db.people.find((p) => p.demo && p.name === "Exemplo do portal");
      if (!sample) {
        sample = exampleProfile(data);
        db.people.push(sample);
      }
      select(sample);
      return;
    }
    case "clear":
      return confirmAction(
        "Limpar respostas?",
        "Isso apaga as notas, os comentários e o vínculo com o convite deste perfil.",
        "reset",
      );
    case "reset":
      for (const k of ["ans", "lead", "tech", "review", "notes", "feedback"])
        person[k] = {};
      delete person.pending;
      close();
      save();
      break;
    case "simulate":
      return confirmAction(
        "Simular resposta?",
        "As notas de exemplo serão geradas em uma cópia do perfil.",
        "sim",
      );
    case "sim": {
      const p = structuredClone(person);
      p.id = crypto.randomUUID();
      p.demo = true;
      p.name += " (simulação)";
      delete p.pending;
      p.lead = simulateLeader(data, person);
      delete p.labs;
      db.people.push(p);
      select(p);
      go("resultado");
      return;
    }
  }
  render();
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-a]");
  if (el) handle(el.dataset.a).catch((err) => toast(err.message));
  if (e.target.closest("nav a,.tabs a,.overview-links a")) {
    filter = "all";
    if (e.target.closest("a").hash === location.hash) render();
  }
});
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.name === "name") t.setCustomValidity("");
  if (t.id === "query") {
    query = t.value;
    menuPage = 0;
    lookup();
  }
  if (t.dataset.note) {
    person[who === "lead" ? "feedback" : "notes"][t.dataset.note] = t.value;
    save();
  }
});
document.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.id === "book") return turnBook(+t.value - bookPage);
  if (t.id === "question") {
    currentQuestion = +t.value;
    return render();
  }
  if (t.id === "who") {
    who = t.value;
    return render();
  }
  if (t.id === "section") {
    chooseGroup(t.value);
    return render();
  }
  if (t.id === "stackMode" || t.id === "planMode") {
    if (t.id === "stackMode") stackMode = +t.value;
    else planMode = +t.value;
    rowPage = 0;
    return render();
  }
  if (t.hasAttribute("data-xlsx") && t.files[0]) {
    try {
      const { importV3 } = await import("./import.js");
      const p = await importV3(t.files[0], data);
      db.people.push(p);
      select(p);
      go("stack");
      toast("Planilha importada em um novo perfil.");
    } catch (err) {
      close();
      toast(err.message);
    }
    return;
  }
  if (t.name === "papel" || t.name === "ponte") {
    const form = t.form.elements;
    const role = data.papeis.find((p) => p.id === form.papel.value);
    const bridges = role?.pontes ?? [];
    if (t.name === "papel") {
      form.ponte.disabled = !role;
      form.ponte.innerHTML = opts([
        ...(bridges.length === 1
          ? []
          : [["", role ? "Escolha a ponte" : "Escolha o papel primeiro"]]),
        ...bridges.map((b) => [b.id, b.nome]),
      ]);
    }
    t.form.querySelector(".path-hint").textContent =
      bridges.find((b) => b.id === form.ponte.value)?.porque || "";
    const rel = data.caminhos[form.ponte.value];
    document.querySelectorAll("[data-path]").forEach((el) => {
      const d = el.dataset.path;
      const matches = data.comps.filter((c) => c.disc === d);
      el.textContent =
        d === "IA"
          ? "Para todos"
          : role?.casa === d
            ? "Casa"
            : !rel
              ? ""
              : matches.some((c) => rel[c.id] === "Ponte")
                ? "Ponte"
                : matches.some((c) => rel[c.id] === "Básico")
                  ? "Básico"
                  : "Explorar";
    });
  } else if (t.id === "filter") {
    rowPage = 0;
    filter = t.value;
    render();
  } else if (t.id === "stage") {
    currentQuestion = 0;
    stage = Number(t.value);
    render();
  } else if (t.dataset.team) {
    team = t.checked
      ? [...team, t.dataset.team]
      : team.filter((x) => x !== t.dataset.team);
    render();
  }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target;
  const fields = Object.fromEntries(new FormData(form));
  fields.nivel = fields.nivel === "" ? null : Number(fields.nivel);
  if (!ready(fields)) return toast("Escolha papel, nível e ponte.");
  if (form.id === "start-path") {
    Object.assign(person, fields);
    save();
    who = "ans";
    group = "Base";
    currentQuestion = 0;
    activeId = null;
    return go(route() === "perfil" ? "avaliacao" : route());
  }
  fields.name = fields.name.trim();
  if (!fields.name) {
    form.elements.name.setCustomValidity("Preencha o nome.");
    form.elements.name.reportValidity();
    return;
  }
  const create = form.dataset.create === "true";
  const p = create ? fresh() : person;
  if (["name", "papel", "nivel", "ponte"].some((k) => p[k] !== fields[k]))
    delete p.pending;
  Object.assign(p, fields);
  if (create) db.people.push(p);
  select(p);
});
window.addEventListener("hashchange", () => {
  rowPage = panelIndex = 0;
  render();
  if (!invite && person.pending) sync().catch(() => {});
});
try {
  if (invite) {
    const profile = await request({ op: "open", token: invite });
    person = {
      ...fresh(),
      ...JSON.parse(sessionStorage.getItem(invite)),
      ...profile,
    };
  } else {
    const stored = JSON.parse(localStorage.getItem(key));
    db = profilesFrom(data, stored);
    if (db !== stored) save();
    person = db.people.find((p) => p.id === db.active) ?? db.people[0];
    window.addEventListener("focus", () => sync().catch(() => {}));
    sync().catch(() => {});
  }
  const lastPos = JSON.parse(
    sessionStorage.getItem("step-" + (invite || person.id)) || "null",
  );
  if (lastPos && route() === "avaliacao") chooseGroup(lastPos.group);
  render();
} catch (err) {
  $("#app").innerHTML =
    `<main class="wrap"><h1>${invite ? "Convite indisponível" : "Falha ao abrir o perfil"}</h1><p>${esc(err.message)}</p><a href="/">Voltar ao portal</a></main>`;
}
