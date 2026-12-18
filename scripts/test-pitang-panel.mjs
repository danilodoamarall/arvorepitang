import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { startCanvas } from "./serve-canvas.mjs";
import data from "../portal/public/map.json" with { type: "json" };

const sizes = [
  [1366, 768],
  [1024, 640],
  [768, 1024],
  [390, 844],
  [320, 480],
  [568, 320],
  [844, 390],
];

async function fixture(t) {
  const server = await startCanvas(0);
  t.after(() => server.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  t.after(() => assert.deepEqual(errors, []));
  const base = "http://127.0.0.1:" + server.port;
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).first();
  return { page, base, button };
}

async function fits(page, screen) {
  const errors = await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    const root = document.documentElement;
    const errors = [];
    if (root.scrollHeight > innerHeight || root.scrollWidth > innerWidth)
      errors.push([root.scrollWidth, root.scrollHeight]);
    for (const el of document.querySelectorAll(
      "dialog[open], .review-dialog [data-slot=scroll-area-viewport], .pages, .steps, .pitang .graph, .pitang aside",
    )) {
      if (el.clientHeight && el.scrollHeight > el.clientHeight + 1)
        errors.push([
          el.tagName,
          el.className,
          el.scrollHeight,
          el.clientHeight,
        ]);
    }
    for (const el of document.querySelectorAll(".pitang .radar")) {
      if (el.getBoundingClientRect().width && el.clientHeight < 90)
        errors.push(["radar", el.clientHeight]);
    }
    return errors;
  });
  assert.deepEqual(
    errors,
    [],
    screen +
      " " +
      JSON.stringify(page.viewportSize()) +
      " " +
      JSON.stringify(errors),
  );
}

test("Pitang · the panel announces loading while its script is in flight", async (t) => {
  const { page, base } = await fixture(t);
  const { promise, resolve } = Promise.withResolvers();
  await page.route("**/devl/pitang.js", async (route) => {
    await promise;
    await route.continue();
  });
  try {
    await page.goto(base + "/painel#stack", { waitUntil: "domcontentloaded" });
    await page
      .getByRole("status")
      .filter({ hasText: "Abrindo painel…" })
      .waitFor();
  } finally {
    resolve();
  }
  await page.locator(".entry").first().waitFor();
  assert.equal(await page.getByText("Abrindo painel…").count(), 0);
});

test("Pitang · dashboard, paginated lists, mobile menu and technical answers fit the viewport", async (t) => {
  const { page, base, button } = await fixture(t);
  await page.goto(base + "/pour-hero");
  await page.getByText("Como funciona", { exact: true }).first().click();
  await button("Abrir painel").click();
  await page.getByRole("heading", { name: "Visão geral" }).waitFor();
  for (const name of [
    "Visão geral",
    "Competências",
    "Stack técnica",
    "Plano de evolução",
    "Meu time",
    "Perfis",
    "Como funciona",
  ]) {
    await page.setViewportSize({ width: 1366, height: 768 });
    await button(name).click();
    await page
      .locator("h1")
      .getByText(name, { exact: true })
      .or(page.locator("h1").filter({ hasText: name }))
      .first()
      .waitFor();
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await fits(page, name);
      if (name === "Competências" || name === "Stack técnica") {
        await page.locator(".entry").first().click();
        await page.getByRole("dialog").waitFor();
        await fits(page, name + " · edição");
        await page.keyboard.press("Escape");
      }
    }
  }
  await button("Abrir menu").click();
  await button("Stack técnica").click();
  await page.locator(".entry").first().click();
  await page.locator(".choices button").nth(2).click();
  await button("Comentário").click();
  await page.locator("textarea").fill("Teste local");
  await page.keyboard.press("Escape");
  await page.reload();
  await page.locator(".entry").first().click();
  assert.equal(
    await page.locator(".choices button").nth(2).getAttribute("aria-pressed"),
    "true",
  );
  await button("Comentário").click();
  assert.equal(await page.locator("textarea").inputValue(), "Teste local");
});

test("Pitang · every section shares the overview rail and preserves the Devl content geometry", async (t) => {
  const { page, base } = await fixture(t);
  await page.setViewportSize({ width: 1366, height: 768 });
  const pairs = [
    ["visao", "revenue-overview", ["aside", "header"]],
    ["jornada", "inset-shell", ["aside", "header", "h1"]],
    ["competencias", "issue-tracker", ["aside", "header"]],
    ["stack", "issue-tracker", ["aside", "header"]],
    ["plano", "issue-tracker", ["aside", "header"]],
    ["time", "team-roles", ["aside", "h1"]],
    ["perfis", "team-roles", ["aside", "h1"]],
    ["perfil", "profile-settings", ["aside", "h1"]],
    ["criar", "profile-settings", ["aside", "h1"]],
    ["ajuda", "help-centre", ["header", "h1"]],
  ];
  async function measure(url, selectors) {
    await page.goto(base + url);
    await page.locator(selectors.at(-1)).first().waitFor();
    // The help block translates its article during entry. Compare resting
    // positions only, after both the original and the adapted screen settle.
    await page.waitForFunction((selectors) => {
      return selectors.every((selector) => {
        let node = document.querySelector(selector);
        if (!node) return false;
        while (node) {
          const { transform, opacity } = getComputedStyle(node);
          if (transform !== "none" && !new DOMMatrix(transform).isIdentity)
            return false;
          if (Number(opacity) < 1) return false;
          node = node.parentElement;
        }
        return true;
      });
    }, selectors);
    return page.evaluate(async (selectors) => {
      await document.fonts.ready;
      return selectors.map((selector) => {
        const element = document.querySelector(selector);
        const { x, y, width, height } = element.getBoundingClientRect();
        const { fontSize, fontWeight, lineHeight } = getComputedStyle(element);
        // Translated titles can occupy a different amount of horizontal space.
        const position =
          selector === "h1" ? [y, height] : [x, y, width, height];
        return [selector, ...position, fontSize, fontWeight, lineHeight];
      });
    }, selectors);
  }
  const [rail] = await measure("/devl/revenue-overview.html", ["aside"]);
  for (const [route, slug, selectors] of pairs) {
    const original = await measure("/devl/" + slug + ".html", selectors);
    const body = original.filter(([tag]) => tag !== "aside");
    const oldWidth = original.find(([tag]) => tag === "aside")?.[3] ?? 0;
    // Keep the content's margins and typography, accounting for the common rail.
    for (const row of body) {
      if (row[0] !== "header") continue;
      row[1] += rail[3] - oldWidth;
      row[3] -= rail[3] - oldWidth;
    }
    const actual = await measure("/painel#" + route, [
      "aside",
      ...selectors.filter((s) => s !== "aside"),
    ]);
    assert.deepEqual(actual, [rail, ...body], route + " · " + slug);
  }
});

test("Pitang · results use the active participant, and switching profiles keeps their answers separate", async (t) => {
  const { page, base, button } = await fixture(t);
  const role = data.papeis.find((r) => r.id === "QA");
  const answers = {
    role: role.nome,
    bridge: role.pontes[0].nome,
    level: "Pleno",
    name: "Marina Rocha",
  };
  for (const c of data.comps.filter(
    (c) => data.caminhos[role.pontes[0].id][c.id],
  ))
    answers[c.id] = c.niveis[2];
  // Only a fresh, disposable Playwright context receives this complete survey.
  await page.goto(base + "/pour-hero");
  await page.evaluate(
    (answers) =>
      sessionStorage.setItem(
        "pitang.autoavaliacao.v3",
        JSON.stringify({ answers, step: 300 }),
      ),
    answers,
  );
  await page.goto(base + "/intake-survey#resultado");
  await page.getByRole("link", { name: "Abrir painel" }).click();
  await page.getByText("Olá, Marina", { exact: true }).waitFor();
  assert.match(await page.locator(".journey").innerText(), /24 de 24/);
  await button("Competências").click();
  await page.locator(".entry").first().click();
  await page.locator(".choices button").first().click();
  await page.keyboard.press("Escape");
  await button("Perfis").click();
  await page.getByText("Diego Peter Luna", { exact: true }).click();
  await button("Configurar perfil").waitFor();
  assert.equal(await page.locator(".metrics").count(), 0);
  await page.reload();
  await button("Configurar perfil").waitFor();
  await button("Perfis").click();
  await page.getByText("Marina Rocha", { exact: true }).click();
  await button("Competências").click();
  await page.locator(".entry").first().click();
  assert.equal(
    await page.locator(".choices button").first().getAttribute("aria-pressed"),
    "true",
  );
});

test("Pitang · the overview separates examples, incomplete answers and rated skills", async (t) => {
  const { page, base, button } = await fixture(t);
  await page.goto(base + "/painel");
  await page.locator(".journey").waitFor();
  assert.equal(await button("Iniciar autoavaliação").count(), 1);
  assert.match(await page.locator(".story-content").innerText(), /Demonstração/);
  assert.doesNotMatch(await page.locator(".story").innerText(), /[+]0%/);
  await button("Iniciar autoavaliação").click();
  await page.waitForURL("**/intake-survey*");
  const role = data.papeis.find((r) => r.id === "QA");
  const answers = {
    role: role.nome, bridge: role.pontes[0].nome, level: "Pleno", name: "Marina Rocha",
    IA1: data.comps.find((c) => c.id === "IA1").niveis[2],
  };
  await page.evaluate((answers) => sessionStorage.setItem(
    "pitang.autoavaliacao.v3", JSON.stringify({ answers, step: 5 }),
  ), answers);
  await page.goto(base + "/painel");
  await page.locator(".journey").waitFor();
  assert.match(await page.locator(".journey").innerText(), /1 de 24/);
  await page.locator('.story [data-score="IA1"]').waitFor();
  assert.equal(await page.locator(".story [data-score]").count(), 1);
  await page.getByRole("radio", { name: "Casa", exact: true }).click();
  assert.equal(await page.getByRole("slider").count(), 0);
  await button("Avaliar esta etapa").click();
  await page.locator(".entry").first().waitFor();
  assert.equal(await page.locator(".entry").count(), 9);
  await button("Visão geral").click();
  await button("Continuar avaliação").click();
  await page.locator(".entry").first().waitFor();
  assert.match(await page.locator(".tracker-hint").innerText(), /Pendentes/);
  await button("Minha jornada").click();
  await page.getByRole("button", { name: /Casa.*Testes/ }).press("Space");
  await page.locator(".entry").first().waitFor();
  assert.equal(await page.locator(".entry").count(), 9);
});

test("Pitang · a real technical zero is shown and the plan leads to the selected group", async (t) => {
  const { page, base, button } = await fixture(t);
  const role = data.papeis.find((r) => r.id === "DV");
  const answers = {
    role: role.nome,
    name: "Marina Rocha",
    level: "Pleno",
    bridge: role.pontes[0].nome,
  };
  for (const c of data.comps) {
    if (data.caminhos[role.pontes[0].id][c.id] && !c.tecnica)
      answers[c.id] = data.na;
  }
  for (const task of data.tasks) answers[task.id] = data.scaleTech[0][0];
  await page.goto(base + "/pour-hero");
  await page.evaluate((answers) => {
    sessionStorage.setItem(
      "pitang.autoavaliacao.v3",
      JSON.stringify({ answers, step: 300 }),
    );
  }, answers);
  await page.goto(base + "/painel");
  await page.locator(".score-heading").waitFor();
  assert.match(await page.locator(".stage-summary").innerText(), /Stack técnica/);
  assert.equal(await page.locator(".score-heading strong").innerText(), "0");
  await page.getByRole("radio", { name: "Base", exact: true }).click();
  assert.match(await page.locator(".empty-stage").innerText(), /sem vivência/);
  await button("Ver plano de evolução").click();
  await page.locator(".entry").first().click();
  await page.getByRole("dialog").waitFor();
  assert.match(await page.locator(".meta").innerText(), /Atividade 1/);
});

test("Pitang · navigation stays mounted and keeps its position across sections", async (t) => {
  const { page, base, button } = await fixture(t);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(base + "/painel");
  const rail = page.locator(".panel-rail");
  await rail.waitFor();
  const node = await rail.elementHandle();
  const positions = () =>
    rail.locator("button").evaluateAll((buttons) =>
      buttons.map((button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return [button.getAttribute("aria-label"), x, y, width, height];
      }),
    );
  const expected = await positions();
  const sections = [
    "Minha jornada",
    "Competências",
    "Stack técnica",
    "Plano de evolução",
    "Meu time",
    "Perfis",
    "Meu perfil",
    "Como funciona",
    "Visão geral",
  ];
  for (const name of sections) {
    await rail.getByRole("button", { name, exact: true }).click();
    await page.locator(".panel-body h1").first().waitFor();
    assert.ok(await node.evaluate((el) => el.isConnected), name);
    assert.deepEqual(await positions(), expected, name);
    assert.equal(
      await rail.locator('[aria-current="page"]').getAttribute("aria-label"),
      name,
    );
  }
  const trigger = button("Abrir menu");
  const dialog = page.getByRole("dialog", { name: "Navegação Pitang" });
  for (const [width, height] of [
    [320, 480],
    [568, 320],
    [767, 768],
    [1024, 559],
  ]) {
    await page.setViewportSize({ width, height });
    assert.ok(await rail.isHidden());
    await trigger.click();
    await dialog.waitFor();
    const overflow = await dialog.evaluate((el) => [
      el.scrollWidth - el.clientWidth,
      el.scrollHeight - el.clientHeight,
    ]);
    assert.deepEqual(overflow, [0, 0], "Menu " + width + "×" + height);
    assert.deepEqual(
      await dialog.locator("nav button").allTextContents(),
      expected.slice(0, -1).map((row) => row[0]),
    );
    await page.keyboard.press("Escape");
    assert.ok(await trigger.evaluate((el) => document.activeElement === el));
  }
  await trigger.click();
  await page.setViewportSize({ width: 768, height: 560 });
  await dialog.waitFor({ state: "hidden" });
  await rail.waitFor();
  await fits(page, "Barra lateral compacta");
  await button("Stack técnica").click();
  await button("Filtros").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Pendentes/ })
    .first()
    .click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(
    await rail.locator('[aria-current="page"]').getAttribute("aria-label"),
    "Stack técnica",
  );
});
