import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control";
// Profile settings and stepped intake adapted from the Devl registry (vendor/devl/LICENSE).
import { useState } from "react";
import { Icon, Dialog } from "./parts";
import {
  data,
  numeric,
  request,
  report,
  simulateLeader,
} from "../../../../src/app/painel/workspace";

export function Rating({ id, p, s, save, close, invite, route, initial = 0 }) {
  const group = s.tech.groups.find((c) => c.id === id);
  const [idx, set] = useState(initial);
  const [leader, toggle] = useState(Boolean(invite));
  const item = group ? group.rows[idx] : s.items.find((c) => c.id === id);
  const guidance = route === "plano" && !group && numeric(item.v);
  const [mode, tab] = useState(guidance ? "Exemplos" : "Avaliar");
  const [example, level] = useState(guidance ? Math.min(3, item.v) : 0);
  const field = group ? (leader ? "review" : "tech") : leader ? "lead" : "ans";
  const note = leader ? "feedback" : "notes";
  const current = p[field][item.id];
  const options = group
    ? data.scaleTech.map((a) => a[0])
    : [...data.escala.map((a) => a[0] + " · " + a[1]), data.na];
  const values = group ? [0, 1, 2, 3, "na"] : [1, 2, 3, 4, "na"];
  const explanations = group ? item.examples : item.niveis;
  const update = (key, value) =>
    save({ ...p, [key]: { ...p[key], [item.id]: value } });
  const description = group ? item.nome : item.frase;
  const tabs = group
    ? ["Avaliar", "Exemplos", "Comentário"]
    : ["Avaliar", "Exemplos", "Contexto"];
  const move = (n) => {
    set(n);
    tab("Avaliar");
    level(0);
  };
  return (
    <Dialog title={group ? group.nome : item.nome} close={close}>
      <div className="line meta">
        <small>
          {group
            ? "Atividade " + (idx + 1) + " de " + group.rows.length
            : item.relation}{" "}
          · {item.target ? "Alvo " + item.target : "Sem alvo"}
        </small>
        {invite ? (
          <b>Liderança</b>
        ) : (
          <select
            aria-label="Quem avalia"
            value={leader ? "leader" : "me"}
            onChange={(e) => toggle(e.target.value === "leader")}
          >
            <option value="me">Minha visão</option>
            <option value="leader">Liderança</option>
          </select>
        )}
      </div>
      <SegmentedControl className="tabs">
        {tabs.map((t) => (
          <SegmentedControlItem
            key={t}
            data-checked={mode === t ? "" : undefined}
            aria-pressed={mode === t}
            onClick={() => tab(t)}
          >
            {t}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      {mode === "Avaliar" ? (
        <>
          <p className="question">{description}</p>
          <div className="choices">
            {options.map((text, i) => (
              <Button
                variant={current === values[i] ? "secondary" : "outline"}
                key={text}
                aria-pressed={current === values[i]}
                onClick={() =>
                  update(field, current === values[i] ? undefined : values[i])
                }
              >
                {text}
                <Icon
                  name={current === values[i] ? "circle-check" : "circle-dot"}
                  size={16}
                />
              </Button>
            ))}
          </div>
        </>
      ) : mode === "Exemplos" ? (
        <>
          <SegmentedControl className="tabs">
            {explanations.map((_, i) => (
              <SegmentedControlItem
                key={i}
                data-checked={example === i ? "" : undefined}
                aria-pressed={example === i}
                onClick={() => level(i)}
              >
                Nível {values[i]}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
          <p className="question">{explanations[example]}</p>
        </>
      ) : mode === "Contexto" ? (
        <>
          <p className="question">
            {item.porque || item.cuidado || item.frase}
          </p>
          {item.exemplo && <p>{item.exemplo}</p>}
          {item.cuidado && item.porque && <p>{item.cuidado}</p>}
        </>
      ) : (
        <label>
          Comentário {leader ? "da liderança" : "pessoal"}
          <Textarea
            rows={4}
            maxLength={500}
            value={p[note][item.id] || ""}
            onChange={(e) => update(note, e.target.value)}
          />
        </label>
      )}
      {group &&
        !invite &&
        p.feedback[item.id] &&
        !leader &&
        mode === "Comentário" && (
          <Button variant="outline" onClick={() => toggle(true)}>
            Ler comentário da liderança
          </Button>
        )}
      <div className="line">
        {group ? (
          <Button
            variant="outline"
            disabled={idx === 0}
            onClick={() => move(idx - 1)}
          >
            Anterior
          </Button>
        ) : (
          <small>
            {numeric(current)
              ? "Nota " + current
              : current === "na"
                ? "Sem vivência"
                : "Sem resposta"}
          </small>
        )}
        {group && idx < group.rows.length - 1 ? (
          <Button onClick={() => move(idx + 1)}>
            Próxima atividade
            <Icon name="arrow-right" size={16} />
          </Button>
        ) : (
          <Button onClick={close}>
            Concluir
            <Icon name="check" size={16} />
          </Button>
        )}
      </div>
    </Dialog>
  );
}

export function Actions({
  kind,
  p,
  s,
  save,
  close,
  refresh,
  notify,
  invite,
  toast,
}) {
  const [busy, set] = useState(false);
  const [error, fail] = useState("");
  const [sent, finish] = useState(false);
  async function run(task) {
    set(true);
    fail("");
    try {
      await task();
    } catch (e) {
      fail(e.message);
    } finally {
      set(false);
    }
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      notify("Copiado para a área de transferência.");
    } catch {
      fail("Selecione o texto e copie manualmente.");
    }
  }
  if (kind === "export") {
    const text = report(p, s);
    return (
      <Dialog title="Exportar resultado" close={close}>
        <Textarea
          aria-label="Resumo da avaliação"
          readOnly
          rows={7}
          value={text}
        />
        <div className="line">
          <Button variant="outline" onClick={() => copy(text)}>
            Copiar resumo
          </Button>
          <Button onClick={() => window.print()}>Imprimir / PDF</Button>
        </div>
        <p role="status">{error || toast}</p>
      </Dialog>
    );
  }
  if (invite)
    return (
      <Dialog
        title={sent ? "Avaliação enviada" : "Enviar avaliação"}
        close={close}
      >
        {sent ? (
          <p>A resposta foi registrada. Você já pode fechar esta aba.</p>
        ) : (
          <>
            <p>
              Enviar as notas de {p.name}? Após o envio, o link não poderá ser
              usado novamente.
            </p>
            <Button
              disabled={
                busy ||
                ![...Object.values(p.lead), ...Object.values(p.review)].some(
                  (v) => v != null,
                )
              }
              onClick={() =>
                run(async () => {
                  await request("submit", {
                    token: invite,
                    lead: p.lead,
                    review: p.review,
                    feedback: p.feedback,
                  });
                  finish(true);
                })
              }
            >
              Confirmar envio
            </Button>
            <p role="alert">{error}</p>
          </>
        )}
      </Dialog>
    );
  const url = p.pending
    ? location.origin + "/painel?convite=" + p.pending.invite
    : "";
  return (
    <Dialog title="Avaliação da liderança" close={close}>
      <p>
        O convite dá acesso ao seu nome, papel, nível e ponte. Suas respostas
        ficam privadas. O link vale por sete dias e aceita um envio.
      </p>
      {url ? (
        <>
          <label>
            Link do convite
            <Input readOnly onFocus={(e) => e.target.select()} value={url} />
          </label>
          <div className="line">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => run(refresh)}
            >
              Verificar resposta
            </Button>
            <Button onClick={() => copy(url)}>Copiar link</Button>
          </div>
        </>
      ) : (
        <Button
          disabled={busy}
          onClick={() =>
            run(async () => {
              const { name, nivel, papel, ponte } = p;
              const pending = await request("create", {
                name,
                nivel,
                papel,
                ponte,
              });
              save({ ...p, pending });
            })
          }
        >
          Gerar convite
        </Button>
      )}
      <Button
        variant="outline"
        onClick={() => {
          save(
            {
              ...p,
              id: crypto.randomUUID(),
              survey: false,
              labs: undefined,
              name: p.name + " (simulação)",
              demo: true,
              lead: simulateLeader(data, p),
              pending: undefined,
            },
            true,
          );
          close();
        }}
      >
        Simular em uma cópia
      </Button>
      <p role="status">{error || toast}</p>
    </Dialog>
  );
}
