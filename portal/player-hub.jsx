import { useEffect, useState } from "react";
import {
  Panel,
  PanelHeader,
  PanelTitle,
  PanelContent,
} from "@/components/panel";
import { Metric, MetricLabel, MetricValue } from "@/components/metric";

// The portfolio header and Metrics 01 are driven by the selected person's assessment.
function Icon({ name, size = 18 }) {
  return (
    <ui-glyph
      class="icon"
      aria-hidden="true"
      style={{ "--size": size + "px" }}
      data-icon={name}
    />
  );
}
function ProfileHeader({ profile: p }) {
  const [first, ...rest] = p.name.trim().split(/\s+/);
  return (
    <section
      className={
        "field-banner" +
        (p.custom ? " custom-photo" : "") +
        (p.branded ? " branded" : "")
      }
      style={{ "--player": "url(" + p.photo + ")" }}
      aria-label="Meu perfil"
    >
      <div className="field-lights" aria-hidden="true" />
      <button
        className="field-photo"
        data-a="player"
        aria-label={"Ver foto e ficha de " + p.name}
      />
      <div className="identity name">
        <button data-a="go:time" className="club" title={p.project}>
          <Icon name="shield-check" />
          <span>{p.project}</span>
        </button>
        <h2 title={p.name}>
          <span>{first}</span>
          {rest.length ? " " + rest.join(" ") : ""}
        </h2>
        {p.role && (
          <div className="position">
            <span>{p.role}</span>
            {p.demo && p.name !== "Exemplo do portal" && <small>Exemplo</small>}
          </div>
        )}
        <button
          className={p.setup ? "ghost resume" : "primary resume"}
          data-a={p.setup ? "example" : "resume"}
        >
          {p.setup
            ? "Ver exemplo"
            : p.progress === 100
              ? "Revisar avaliação"
              : p.progress
                ? "Continuar avaliação"
                : "Iniciar avaliação"}{" "}
          <Icon name="arrow-right" size={17} />
        </button>
      </div>
      <button
        className="edit-player"
        data-a="edit"
        aria-label="Editar perfil"
        title="Editar perfil"
      >
        <Icon name="square-pen" size={18} />
      </button>
    </section>
  );
}
function Metrics({ items, large = false }) {
  return (
    <dl className={large ? "kpi-list" : "fact-list"}>
      {items.map(({ name, value, total, action, glyph }) => (
        <Metric key={name}>
          <MetricLabel>
            <button
              data-a={action}
              aria-label={name + " " + value + (total ? " de " + total : "")}
            >
              {glyph && <Icon name={glyph} />}
              {name}
            </button>
          </MetricLabel>
          <MetricValue>
            {value}
            {total && <span> / {total}</span>}
          </MetricValue>
        </Metric>
      ))}
    </dl>
  );
}
function Heading({ title, action, label }) {
  return (
    <PanelHeader>
      <PanelTitle>{title}</PanelTitle>
      <button
        className="panel-more"
        data-a={action}
        title={label}
        aria-label={label}
      >
        {label}
        <Icon name="chevron-right" size={15} />
      </button>
    </PanelHeader>
  );
}
function Plot({ kind, lines, dimensions }) {
  const labels =
    kind === "trend"
      ? ["IA", "Req.", "Testes", "Design", "Const."]
      : dimensions.map((d) => d.name);
  const summary = dimensions
    .map(
      (d, i) =>
        d.name +
        " — " +
        lines
          .map(
            (l) =>
              l.name +
              " " +
              (l.v[i] ? l.v[i].toFixed(1).replace(".", ",") : "sem nota"),
          )
          .join(", "),
    )
    .join(". ");
  return (
    <ui-chart
      class={"plot " + kind + "-display"}
      role="group"
      aria-label={summary}
      data-model={JSON.stringify({ kind, lines, labels })}
    />
  );
}
function Performance({ profile: p }) {
  const [comparison, setComparison] = useState("expected");
  const lines = [p.lines[0], p.lines[comparison === "expected" ? 1 : 2]];
  return (
    <Panel className="performance">
      <PanelHeader>
        <PanelTitle>Por disciplina</PanelTitle>
        {p.lines.length > 2 ? (
          <select
            aria-label="Comparar competências"
            value={comparison}
            onChange={(e) => setComparison(e.target.value)}
          >
            <option value="expected">Esperado</option>
            <option value="leader">Líder</option>
          </select>
        ) : (
          <button
            data-a="go:resultado"
            className="chart-expand"
            title="Ver resultados"
            aria-label="Ver resultados"
          >
            <Icon name="maximize-2" />
          </button>
        )}
      </PanelHeader>
      <PanelContent>
        <div className="plot-legend">
          {lines.map((line) => (
            <span key={line.name}>
              <i style={{ backgroundColor: line.c }} />
              {line.name}
            </span>
          ))}
        </div>
        <Plot
          key={comparison}
          kind="trend"
          lines={lines}
          dimensions={p.dimensions}
        />
      </PanelContent>
    </Panel>
  );
}
function Journey({ profile }) {
  const glyphs = ["brain", "shield-check", "git-branch", "layers"];
  return (
    <Panel className="journey">
      <Heading title="Meu mapa" label="Ver mapa" action="map" />
      <PanelContent>
        {profile.blocks.map((b, i) => (
          <button className="journey-row" key={b.name} data-a={"jump:" + i}>
            <div className={"crest type-" + i}>
              <Icon name={glyphs[i]} size={20} />
            </div>
            <span>
              <b>{b.name}</b>
              <small title={b.detail}>{b.detail}</small>
            </span>
            <span className="tally">
              {b.done} <em>/ {b.total}</em>
            </span>
            {b.done === b.total ? (
              <span className="complete" title="Concluído">
                <Icon name="circle-check" />
              </span>
            ) : (
              <span className="to-do" title="Continuar">
                <Icon name="chevron-right" />
              </span>
            )}
          </button>
        ))}
      </PanelContent>
    </Panel>
  );
}
function Attributes({ profile: p }) {
  return (
    <Panel className="attributes">
      <Heading title="Minha teia" label="Ver resultado" action="go:resultado" />
      <PanelContent>
        <Plot
          kind="attributes"
          lines={p.lines.slice(0, 1)}
          dimensions={p.dimensions}
        />
        <div className="attributes-list">
          {p.dimensions.map((d) => (
            <button data-a={"disc:" + d.id} key={d.id}>
              <span>{d.name}</span>
              <b>{d.value}</b>
            </button>
          ))}
        </div>
      </PanelContent>
    </Panel>
  );
}
export function PlayerHub({ profile: p, host }) {
  const [part, setPart] = useState(0);
  useEffect(() => {
    const change = (e) =>
      setPart((i) => Math.max(0, Math.min(i + e.detail, 2)));
    host.addEventListener("change-panel", change);
    return () => host.removeEventListener("change-panel", change);
  }, [host]);
  if (p.setup) return <ProfileHeader profile={p} />;
  return (
    <>
      <ProfileHeader profile={p} />
      <Metrics
        items={p.facts.map(([name, value, action]) => ({
          name,
          value,
          action,
        }))}
      />
      <div className="overview-links">
        <div className="quick-links">
          <a href="#perfil" aria-current="page">
            Visão geral
          </a>
          <a href="#resultado">Resultados</a>
          <a href="#stack">Stack técnica</a>
          <a href="#plano">Listas para o PDI</a>
        </div>
        <button data-a="export" className="export-stats">
          <Icon name="download" size={16} />
          Exportar
        </button>
      </div>
      <div className="match-grid" data-panel={part}>
        <Metrics items={p.metrics} large />
        <div className="small-tabs">
          {["Comparação", "Meu mapa", "Minha teia"].map((label, i) => (
            <button
              key={label}
              onClick={() => setPart(i)}
              aria-pressed={i === part}
            >
              {label}
            </button>
          ))}
        </div>
        <Performance profile={p} />
        <Journey profile={p} />
        <Attributes profile={p} />
      </div>
    </>
  );
}
