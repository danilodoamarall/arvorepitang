import data from "../../portal/public/map.json";
import { levels, ranks, technical } from "../../portal/public/model.js";

export type Answers = Record<string, string>;
type Item = {
  id: string;
  title: string;
  hint?: string;
  stage: string;
};

export type Question = Item & (
  | { kind: "text"; placeholder: string; optional?: boolean }
  | { kind: "single"; options: string[]; compact?: string[] }
);

const profile: Question[] = [
  {
    id: "role", kind: "single", stage: "Perfil",
    title: "Qual é o seu papel na Pitang?",
    options: data.papeis.map((role) => role.nome),
  },
  {
    id: "level", kind: "single", stage: "Perfil",
    title: "Qual é o seu nível atual?",
    hint: "Vamos comparar suas respostas com o esperado para esse nível.",
    options: levels,
  },
  {
    id: "name", kind: "text", stage: "Perfil",
    title: "Como você se chama?",
    placeholder: "Seu nome",
    hint: "Seu nome identifica o resultado da autoavaliação.",
  },
];

const project: Question[] = [
  {
    id: "project", kind: "text", stage: "Stack técnica",
    title: "Em qual projeto você trabalha?",
    placeholder: "Nome do projeto", optional: true,
  },
  {
    id: "lead", kind: "text", stage: "Stack técnica",
    title: "Quem é seu líder no projeto?",
    placeholder: "Nome do líder", optional: true,
  },
];

const paths: Record<string, Record<string, string | undefined>> = data.caminhos;
const targets: Record<string, number[]> = data.alvoRel;
const disciplines: Record<string, { curto: string }> = data.disc;
const compactScale = [...data.escala.map((item) => String(item[1])), data.na];
const techScale = data.scaleTech.map(([label]) => label);
const steps = ["Base", "Casa", "Ponte", "Básico"];
const groups = Object.fromEntries(data.comps.map((item) => [item.id, item]));

function pathFor(answers: Answers) {
  const role = data.papeis.find((item) => item.nome === answers.role);
  const bridge = role?.pontes.find((item) => item.nome === answers.bridge) ?? role?.pontes[0];
  const path = bridge ? paths[bridge.id] : {};
  return { role, path, level: levels.indexOf(answers.level) };
}

export function questionsFor(answers: Answers) {
  const { role, path } = pathFor(answers);
  const questions = [...profile];
  if (!role) return questions;
  if (role.pontes.length > 1) {
    questions.push({
      id: "bridge", kind: "single", stage: "Ponte",
      title: "Qual área você quer desenvolver?",
      hint: "Escolha a ponte que você combinou com sua liderança.",
      options: role.pontes.map((bridge) => bridge.nome),
    });
  }
  if (role.id === "DV") questions.push(...project);

  // A Casa de desenvolvimento usa a V3 por atividade, em vez de pedir
  // uma segunda nota para cada uma das mesmas 14 competências.
  for (const step of steps) {
    for (const item of data.comps) {
      if (path[item.id] !== step) continue;
      if (role.id === "DV" && item.tecnica) {
        for (const task of data.tasks.filter((entry) => entry.group === item.id)) {
          questions.push({
            id: task.id, kind: "single", stage: "Stack técnica",
            title: item.nome, hint: task.nome, options: techScale,
          });
        }
      } else {
        questions.push({
          id: item.id, kind: "single", stage: disciplines[item.disc].curto,
          title: item.nome, hint: item.frase,
          options: [...item.niveis, data.na], compact: compactScale,
        });
      }
    }
  }
  return questions;
}

export function answered(q: Question, answers: Answers) {
  const value = answers[q.id];
  return q.kind === "text"
    ? q.optional || Boolean(value?.trim())
    : q.options.includes(value);
}

export function resultsFor(answers: Answers) {
  const { role, path, level } = pathFor(answers);
  const categories = [
    { title: "Pontos fortes", detail: "acima do esperado", items: [] as string[] },
    { title: "No esperado", detail: "no nível esperado", items: [] as string[] },
    { title: "A desenvolver", detail: "abaixo do esperado", items: [] as string[] },
  ];
  let excluded = 0;
  function count(name: string, score: number, target: number) {
    categories[score > target ? 0 : score === target ? 1 : 2].items.push(name);
  }

  for (const [id, relation] of Object.entries(path)) {
    const item = groups[id];
    if (!relation || (role?.id === "DV" && item.tecnica)) continue;
    const value = item.niveis.indexOf(answers[id]);
    if (value < 0) {
      excluded++;
      continue;
    }
    const target = (targets[relation] ?? item.alvo)[level];
    count(item.nome, value + 1, target);
  }

  let technicalLevel: string | undefined;
  if (role?.id === "DV") {
    const tech = Object.fromEntries(data.tasks.map(({ id }) => {
      const rating = techScale.indexOf(answers[id]);
      return [id, rating === 4 ? "na" : rating < 0 ? undefined : rating];
    }));
    // Mesma exigência de 100% e mediana inteira da aba Cálculos da V3.
    const result = technical(data, { tech, review: {}, nivel: level }, "me");
    for (const group of result.groups) {
      if (group.valid) count(group.nome, group.rank, level + 1);
      else excluded++;
    }
    technicalLevel = result.median === null ? "Sem vivência" : ranks[result.median];
  }

  const total = categories.reduce((sum, item) => sum + item.items.length, 0);
  const met = total - categories[2].items.length;
  const percentage = (value: number) => total ? Math.round(value * 100 / total) : null;
  return {
    name: answers.name.trim().split(/\s+/)[0],
    role: role?.curto, level: answers.level, technicalLevel,
    total, met, excluded, percentage: percentage(met),
    categories: categories.map((category) => ({
      ...category, percentage: percentage(category.items.length),
    })),
  };
}

export type AssessmentResult = ReturnType<typeof resultsFor>;
