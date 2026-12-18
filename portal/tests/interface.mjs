import assert from "node:assert/strict";
import { createRequire } from "node:module";

const sizes = [
  [320, 568],
  [360, 640],
  [390, 844],
  [430, 932],
  [768, 1024],
  [820, 680],
  [1024, 768],
  [1168, 700],
  [1280, 720],
  [1366, 768],
  [1536, 864],
  [1920, 1080],
  [844, 390],
  [667, 375],
  [568, 320],
  [1280, 640],
  [1440, 900],
];
const routes = [
  "perfil",
  "resultado",
  "stack",
  "avaliacao",
  "competencias",
  "time",
  "plano",
];
const axeSource = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

export async function verifyInterface(browser, url) {
  const page = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1366, height: 768 },
  });
  page.setDefaultTimeout(6000);
  const errors = [];
  let checks = 0,
    scans = 0;
  page.on("pageerror", (err) => errors.push(err.message));
  await page.addInitScript({ path: axeSource });
  await page.goto(url);
  await page.waitForSelector(".field-banner");
  const current = () => page.locator(".identity h2").textContent();
  assert.equal(await current(), "Diego Peter Luna");
  assert.equal(await page.locator(".team-mate").count(), 2);
  assert.equal(await page.inputValue("#start-path [name=papel]"), "");
  assert.equal(await page.inputValue("#start-path [name=nivel]"), "");
  assert.doesNotMatch(await page.innerText("body"), /\bGER\b|Ana Silva/);
  await page.selectOption("#start-path [name=papel]", "QA");
  await page.selectOption("#start-path [name=nivel]", "1");
  await page.selectOption("#start-path [name=ponte]", "QA-R");
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    );
    const clipped = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          ".where,.path-layout,.path-layout .box,#start-path,.field-banner,.screen",
        ),
      ]
        .filter(
          (el) =>
            el.clientHeight &&
            (el.scrollHeight > el.clientHeight + 3 ||
              el.scrollWidth > el.clientWidth + 3),
        )
        .map((el) => [el.className, el.scrollHeight - el.clientHeight]),
    );
    assert.deepEqual(
      clipped,
      [],
      width + "x" + height + " setup " + JSON.stringify(clipped),
    );
    checks++;
    if (width === 390 || width === 1366) {
      scans++;
      assert.deepEqual(
        await page.evaluate(async () =>
          (await window.axe.run()).violations.map((v) => [
            v.id,
            v.nodes.map((n) => n.target),
          ]),
        ),
        [],
      );
    }
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.locator(".team-mate").nth(1).click();
  await page
    .locator(".identity h2")
    .filter({ hasText: "Exemplo do portal" })
    .waitFor();
  await page.reload();
  await page.waitForSelector(".identity h2");
  assert.equal(await current(), "Exemplo do portal");
  await page.locator(".performance .recharts-area-curve").first().waitFor();
  await page.waitForSelector(".attributes .recharts-radar-polygon");
  assert.doesNotMatch(await page.innerText(".field-banner"), /\bGER\b|\d+%/);
  assert.match(await page.innerText(".attributes-list"), /2,5/);
  assert.doesNotMatch(await page.innerText(".attributes-list"), /%/);
  await page.locator('[data-a="status:answered"]').click();
  await page.waitForSelector("#filter");
  assert.equal(await page.inputValue("#filter"), "answered");
  assert.equal(await page.innerText(".sheet h2"), "24 competências");
  await page.goto(url + "/#perfil");
  await page.waitForSelector(".performance");
  await page.getByLabel("Comparar competências").selectOption("leader");
  await page
    .getByText("Líder", { exact: true })
    .filter({ visible: true })
    .first()
    .waitFor();
  await page.locator(".team-mate").nth(1).click();
  await page
    .locator(".identity h2")
    .filter({ hasText: "Diego Peter Luna" })
    .waitFor();
  await page.locator('[data-a="example"]').first().click();
  await page.waitForSelector(".performance");
  await page.keyboard.press("Control+k");
  await page.fill("#query", "requisitos");
  assert.ok((await page.locator("#hits .row").count()) > 0);
  await page.keyboard.press("Escape");
  await page.locator('[data-a="info"]').first().click();
  assert.match(await page.locator("dialog").innerText(), /24 competências/);
  await page.keyboard.press("Escape");
  await page.goto(url + "/#resultado");
  await page.waitForSelector(".report-links");
  assert.equal(await page.locator(".report .plan-link").count(), 5);
  assert.equal(await page.locator(".techchart").count(), 0);
  await page.locator(".report .plan-link").nth(2).click();
  await page.waitForSelector("#planMode");
  assert.equal(await page.inputValue("#planMode"), "2");
  await page.goto(url + "/#time");
  await page.waitForSelector(".coverage");
  assert.equal(await page.locator("#teamMode").count(), 0);
  const best = await page.locator(".coverage").textContent();
  await page
    .locator(".member")
    .filter({ hasText: "Pessoa B" })
    .locator("input")
    .check();
  assert.notEqual(await page.locator(".coverage").textContent(), best);
  assert.match(await page.locator(".coverage").textContent(), /3,5/);

  async function check(label, a11y = false) {
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    );
    const issues = await page.evaluate(() => {
      const bounds = [
        ...document.querySelectorAll(
          "body,#app,.frame,.arena,.app-head,.screen,.box,.quiz,.stepper,.question,.result,.options,.qhead,.rail,.summary,player-hub,.journey-row,.match-grid,.attributes-list,[data-slot=metric],[data-slot=panel-body],[data-slot=panel],.quick-links,.field-banner,.squad,dialog[open],dialog[open] form,.team-grid,#hits",
        ),
      ];
      return bounds
        .filter(
          (el) =>
            el.clientHeight &&
            (el.scrollHeight > el.clientHeight + 3 ||
              el.scrollWidth > el.clientWidth + 3),
        )
        .map((el) => [
          el.className || el.tagName,
          el.scrollWidth - el.clientWidth,
          el.scrollHeight - el.clientHeight,
        ]);
    });
    const diagnostic = JSON.stringify(page.viewportSize()) + " " + label;
    assert.deepEqual(issues, [], diagnostic + " " + JSON.stringify(issues));
    checks++;
    if (a11y) {
      const violations = await page.evaluate(async () =>
        (await window.axe.run()).violations.map((v) => [
          v.id,
          v.nodes.map((n) => n.target),
        ]),
      );
      assert.deepEqual(
        violations,
        [],
        diagnostic + " " + JSON.stringify(violations),
      );
      scans++;
    }
  }
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    for (const route of routes) {
      await page.goto(url + "/#" + route);
      await page.waitForSelector(".screen-" + route);
      if (route === "perfil") await page.waitForSelector(".field-banner");
      const scan = width === 1366 || width === 390;
      await check(route, scan);
      for (const button of await page
        .locator(".small-tabs button:visible,.pageTabs button:visible")
        .all()) {
        await button.click();
        await check(route + " " + (await button.innerText()));
      }
      if (route === "perfil") {
        for (const action of [
          "info",
          "more",
          "profiles",
          "edit",
          "help",
          "search",
          "export",
          "new",
          "map",
          "assessmentMenu",
          "player",
        ]) {
          const direct = page
            .locator(
              'main [data-a="' +
                action +
                '"]:visible,aside [data-a="' +
                action +
                '"]:visible,.app-head [data-a="' +
                action +
                '"]:visible,.mobileTools[data-a="' +
                action +
                '"]:visible',
            )
            .first();
          if (action === "assessmentMenu") {
            await page.locator(".resume").click();
            await page.locator('[data-a="assessmentMenu"]').click();
          } else if (await direct.count()) await direct.click();
          else if (action === "new") {
            await page.locator(".account").click();
            await page.locator("dialog [data-a=new]").click();
          } else {
            await page.locator("[data-a=more]:visible").first().click();
            await page
              .locator('dialog [data-a="' + action + '"]')
              .first()
              .click();
          }
          await page.waitForSelector("dialog[open]");
          await check("dialog " + action, scan);
          await page.keyboard.press("Escape");
          if (action === "assessmentMenu") {
            await page.goto(url + "/#perfil");
            await page.waitForSelector(".field-banner");
          }
        }
      }
      if (route === "avaliacao") {
        if (await page.locator("#section").isVisible())
          await page.selectOption("#section", "Técnica");
        else
          await page
            .getByRole("button", { name: "Stack técnica", exact: true })
            .click();
        await check("avaliação técnica");
        if (await page.locator("#section").isVisible())
          await page.selectOption("#section", "Base");
        else
          await page.getByRole("button", { name: "Base", exact: true }).click();
      }
    }
  }
  // A cópia foi criada por versões anteriores ao abrir o exemplo após editar uma resposta.
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(url + "/#perfil");
  await page.evaluate(() => {
    const key = "pitang.skills.v3";
    const old = JSON.parse(localStorage.getItem(key));
    const saved = old.people.find((p) => p.labs === "sample");
    const copy = structuredClone(saved);
    copy.id = crypto.randomUUID();
    old.people.push(copy);
    delete saved.ans.IA1;
    localStorage.setItem(key, JSON.stringify(old));
  });
  await page.reload();
  await page.waitForSelector(".team-mate");
  assert.equal(
    await page.locator(".identity h2").innerText(),
    "Exemplo editado",
  );
  await page
    .getByRole("link", { name: "Avaliação 1 pendente", exact: true })
    .first()
    .waitFor();
  await page
    .locator(".team-mate")
    .filter({ hasText: "Diego Peter Luna" })
    .click();
  await page.locator(".resume[data-a=example]").click();
  await page.waitForSelector(".performance");
  assert.equal(await page.locator(".team-mate").count(), 3);
  assert.equal(
    await page.locator(".identity h2").innerText(),
    "Exemplo editado",
  );
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("pitang.skills.v3")).people.length,
    ),
    3,
  );
  await page.close();
  assert.deepEqual(errors, []);
  console.log(
    sizes.length +
      " tamanhos, " +
      checks +
      " verificações de layout e " +
      scans +
      " auditorias axe passaram.",
  );
}
