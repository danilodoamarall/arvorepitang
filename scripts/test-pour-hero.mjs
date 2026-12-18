import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { startCanvas } from "./serve-canvas.mjs";
import data from "../portal/public/map.json" with { type: "json" };

test("Pitang · the visible prompt and keyboard shortcuts advance together", async (t) => {
  const server = await startCanvas(0);
  t.after(() => server.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: "no-preference" });
  await page.goto("http://127.0.0.1:" + server.port + "/intake-survey");
  await page.locator("[data-survey-stage]:focus").waitFor();
  await page.keyboard.press("a");
  await page.waitForFunction(() => document.querySelector("[role=progressbar]")?.getAttribute("aria-valuenow") === "2");
  assert.equal(await page.getByRole("heading", { level: 2 }).innerText(), "Qual é o seu nível atual?");
  await page.keyboard.press("b");
  await page.locator("textarea:focus").waitFor();
  await page.getByRole("button", { name: "Pergunta anterior" }).click();
  await page.locator("li button[aria-pressed=true]").waitFor();
  assert.match(await page.locator("li button[aria-pressed=true]").innerText(), /Pleno/);
});

async function completeSurvey(t) {
  const server = await startCanvas(0);
  t.after(() => server.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: "reduce", hasTouch: true });
  page.setDefaultTimeout(5000);
  const role = data.papeis.find((r) => r.id === "QA");
  const answers = { role: role.nome, bridge: role.pontes[0].nome, level: "Pleno", name: "Marina Rocha" };
  for (const item of data.comps) {
    if (data.caminhos[role.pontes[0].id][item.id]) answers[item.id] = item.niveis[2];
  }
  const base = "http://127.0.0.1:" + server.port;
  await page.goto(base + "/pour-hero");
  await page.evaluate((answers) => sessionStorage.setItem("pitang.autoavaliacao.v3",
    JSON.stringify({ answers, step: 300 })), answers);
  await page.goto(base + "/intake-survey#resultado");
  await page.locator("[data-results]").waitFor();
  return page;
}

test("Pitang · result actions have separate touch targets", async (t) => {
  const page = await completeSurvey(t);
  for (const [width, height] of [[320, 480], [390, 844], [568, 320], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    for (const action of await page.locator("[data-results] :is(button,a)").all()) {
      const hit = await action.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return [r.left + 2, r.right - 2].every(x => [-19, 19].every(offset =>
          el.contains(document.elementFromPoint(x, r.y + r.height / 2 + offset))));
      });
      assert.ok(hit, width + " · " + await action.innerText());
    }
    assert.equal(await page.locator("[data-results] li > div:last-child").first()
      .evaluate(el => getComputedStyle(el).fontVariantNumeric), "tabular-nums");
  }
});

test("Pitang · the job title stays readable in landscape review", async (t) => {
  const page = await completeSurvey(t);
  await page.setViewportSize({ width: 568, height: 320 });
  await page.getByText("Revisar respostas").click();
  const role = page.getByRole("button", { name: /Engenheiro/ });
  assert.ok(await role.evaluate(el => el.scrollHeight <= el.clientHeight));
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight));
});

test("Pour Hero keeps both actions and replay in view, respecting reduced motion", async (t) => {
  const server = await startCanvas(0);
  t.after(() => server.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: "no-preference" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("http://127.0.0.1:" + server.port + "/pour-hero");
  await page.evaluate(() => document.fonts.ready);
  const heading = page.getByRole("heading", { level: 1 });
  const replay = page.getByRole("button", { name: "Repetir animação do título" });
  const title = "Suas competências.\nSeu próximo passo.";
  const settled = () =>
    page.waitForFunction((text) => {
      const h1 = document.querySelector("h1");
      return h1?.innerText === text && !h1.querySelector("span span");
    }, title);

  await settled();
  assert.equal(await heading.innerText(), title);
  assert.deepEqual(
    await page.getByRole("link").evaluateAll((links) =>
      links.map((link) => link.getAttribute("href")),
    ),
    ["/intake-survey", "#como-funciona"],
  );
  await page.getByRole("link", { name: "Como funciona" }).click();
  await page.getByRole("dialog").waitFor();
  await page.getByRole("button", { name: "Entendi" }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await replay.press("Enter");
  await page.waitForFunction(() => document.querySelector("h1 span span"));
  await settled();

  for (const [width, height] of [
    [320, 480], [320, 600], [390, 844], [568, 320],
    [640, 320], [768, 1024], [1024, 720], [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    const fits = await page.evaluate(() => {
      const root = document.documentElement;
      const controls = [...document.querySelectorAll("main a, main button:not(dialog button)")];
      return root.scrollWidth <= innerWidth && root.scrollHeight <= innerHeight &&
        controls.every((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && rect.top >= 0 &&
            rect.left >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight;
        });
    });
    assert.ok(fits, "Controls must fit at " + width + "×" + height);
  }

  await page.emulateMedia({ reducedMotion: "reduce" });
  await replay.waitFor({ state: "detached" });
  assert.equal(await heading.innerText(), title);
  assert.deepEqual(errors, []);
});

test("Pitang assessment uses the selected path, excludes unavailable skills and supports review", async (t) => {
  const server = await startCanvas(0);
  t.after(() => server.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    reducedMotion: "reduce", viewport: { width: 390, height: 844 }, hasTouch: true,
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const origin = "http://127.0.0.1:" + server.port;
  const button = (name) => page.getByRole("button", { name, exact: true });
  const question = async (name) => {
    await page.getByRole("heading", { name }).waitFor();
    await page.locator("[data-survey-stage]:focus, textarea:focus").waitFor();
  };

  await page.goto(origin + "/pour-hero");
  await page.getByRole("link", { name: "Iniciar autoavaliação" }).tap();
  await page.waitForURL(origin + "/intake-survey");
  await question("Qual é o seu papel na Pitang?");
  await page.keyboard.press("a");
  await question("Qual é o seu nível atual?");
  await button("Pergunta anterior").tap();
  await question("Qual é o seu papel na Pitang?");
  assert.match(await page.locator("li button[aria-pressed=true]").innerText(), /Analista/);
  await page.getByText("Engenheiro(a) de Testes (QA)").tap();
  await question("Qual é o seu nível atual?");
  await page.keyboard.press("b");
  await question("Como você se chama?");
  const name = page.getByRole("textbox");
  await name.fill("  ");
  assert.equal(await button("Continuar").isDisabled(), true);
  await name.fill("Marina Rocha");
  await name.press("Enter");
  await question("Qual área você quer desenvolver?");
  await page.getByText("Ampliar para Requisitos").tap();
  await question("Ferramentas de IA no dia a dia");
  const firstCriterion = data.comps.find(item => item.id === "IA1").niveis[0];
  assert.ok(await page.getByText(firstCriterion, { exact: true }).evaluate(el => el.getBoundingClientRect().height > 1));
  await page.setViewportSize({ width: 320, height: 480 });
  await page.getByRole("button", { name: firstCriterion, exact: false }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });

  // With QA / Pleno, IA1 and IA2 both have a target of 3. The first
  // is inapplicable and the second is below target. No other gaps.
  for (let i = 0; i < 24; i++) {
    const stage = page.locator("[data-question]");
    const current = await stage.getAttribute("data-question");
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), current);
    await page.locator("li button").nth(i === 0 ? 4 : i === 1 ? 0 : 2).tap();
    await page.locator('[data-question="' + current + '"]').waitFor({ state: "detached" });
    if (i === 0) {
      await question("Contexto para a IA");
      await page.reload();
      await question("Contexto para a IA");
    }
  }
  await page.waitForURL(origin + "/intake-survey#resultado");
  await page.getByRole("heading", { name: "Marina, seu resultado na Pitang" }).waitFor();
  const result = page.locator("[data-results]");
  assert.match(await result.innerText(), /22 de 23 competências/);
  assert.match(await result.innerText(), /96%/);
  assert.match(await result.innerText(), /1 sem vivência/);
  assert.equal(await result.getByRole("listitem").count(), 3);
  for (const [width, height] of [[320, 480], [568, 320], [390, 844], [768, 1024], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    assert.ok(await page.evaluate(() => {
      const root = document.documentElement;
      return root.scrollWidth <= innerWidth && root.scrollHeight <= innerHeight;
    }), width + "×" + height);
  }
  await button("Revisar respostas").click();
  await question("Revise sua avaliação");
  await button("Marina Rocha").click();
  await question("Como você se chama?");
  await name.fill("Joana Rocha");
  await button("Continuar").click();
  await question("Revise sua avaliação");
  await button("Ver resultado").click();
  await result.getByRole("heading", { name: "Joana, seu resultado na Pitang" }).waitFor();
  await button("Revisar respostas").click();
  await button("Recomeçar").click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  await page.keyboard.press("Escape");
  assert.ok(await button("Recomeçar").evaluate(el => el === document.activeElement));
  await button("Recomeçar").click();
  await button("Cancelar").click();
  await page.reload();
  await result.getByRole("heading", { name: "Joana, seu resultado na Pitang" }).waitFor();
  await button("Revisar respostas").click();
  await button("Recomeçar").click();
  await dialog.getByRole("button", { name: "Apagar respostas" }).click();
  await question("Qual é o seu papel na Pitang?");
  assert.equal(await page.locator("li button[aria-pressed=true]").count(), 0);
  await page.goBack();
  await page.waitForURL(origin + "/pour-hero");
  assert.deepEqual(errors, []);
});

test("Pitang · theme choice persists across routes and D answers the survey", async (t) => {
  const server = await startCanvas(0);
  t.after(() => server.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ colorScheme: "dark", reducedMotion: "reduce" });
  page.setDefaultTimeout(10000);
  const base = "http://127.0.0.1:" + server.port;
  const toggle = (mode) => page.getByRole("button", { name: "Ativar modo " + mode });
  await page.goto(base + "/pour-hero");
  await toggle("claro").press("Enter");
  await toggle("escuro").waitFor();
  await page.getByRole("link", { name: "Iniciar autoavaliação" }).click();
  await page.locator("[data-survey-stage]:focus").waitFor();
  await toggle("escuro").waitFor();
  await page.keyboard.press("d");
  await page.getByRole("heading", { name: "Qual é o seu nível atual?" }).waitFor();
  await toggle("escuro").waitFor();
  await page.reload();
  await page.getByRole("heading", { name: "Qual é o seu nível atual?" }).waitFor();
  await toggle("escuro").click();
  await toggle("claro").waitFor();
  await page.goto(base + "/painel");
  await toggle("claro").click();
  await toggle("escuro").waitFor();
  await page.reload();
  await toggle("escuro").waitFor();
});
