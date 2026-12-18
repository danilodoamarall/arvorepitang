import { verifyInterface } from "./interface.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const temp = await mkdtemp(join(tmpdir(), "pitang-"));
const port = 42739;
const server = spawn(
  process.execPath,
  [fileURLToPath(new URL("../server.mjs", import.meta.url))],
  {
    cwd: temp,
    env: { PORT: String(port), SystemRoot: process.env.SystemRoot },
    windowsHide: true,
  },
);
const browser = await chromium.launch();
const errors = [];
try {
  if (!server.stdout.readableLength) await once(server.stdout, "data");
  const url = "http://127.0.0.1:" + port;
  const p = await browser.newPage({ viewport: { width: 1366, height: 840 } });
  p.setDefaultTimeout(5000);
  const click = (a) =>
    p
      .locator('[data-a="' + a + '"]')
      .first()
      .click();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url);
  await p.waitForSelector("#start-path");
  await p.selectOption("#start-path [name=papel]", "QA");
  await p.selectOption("#start-path [name=nivel]", "1");
  await p.selectOption("#start-path [name=ponte]", "QA-R");
  await p.click("#start-path button.primary");
  await p.waitForSelector("#q-IA1");
  await click("group:Casa");
  await p.selectOption("#question", "8");
  await p.waitForSelector("#q-T9");
  await click("rate:ans:T9:3");
  await p.reload();
  await click("group:Casa");
  assert.equal(
    await p.locator('[data-a="rate:ans:T9:3"]').getAttribute("aria-pressed"),
    "true",
  );
  await click("profiles");
  await p.locator('dialog [data-a="new"]').click();
  await p.fill("[name=name]", "Teste web");
  await p.selectOption("[name=papel]", "DV");
  await p.selectOption("[name=nivel]", "1");
  await p.click("#editor .primary");
  await p.waitForSelector(".name h2");
  assert.equal(await p.textContent(".name h2"), "Teste web");
  await click("resume");
  await click("group:Técnica");
  await p.fill('textarea[data-note="1.1"]', "Registro de teste");
  for (let i = 1; i <= 4; i++) {
    if (i > 1) await click("step:1");
    await click("rate:tech:1." + i + ":3");
  }
  for (let i = 0; i < 3; i++) await click("step:-1");
  assert.equal(
    await p.inputValue('textarea[data-note="1.1"]'),
    "Registro de teste",
  );
  await p.click('nav a[href="#resultado"]');
  await p.waitForSelector(".techchart");
  assert.match(await p.textContent("main"), /1\/14/);
  await click("invite");
  const link = await p.inputValue("#url");
  const leader = await browser.newPage();
  leader.on("pageerror", (e) => errors.push(e.message));
  leader.setDefaultTimeout(5000);
  await leader.goto(link);
  await leader.click('[data-a="rate:lead:IA4:2"]');
  await leader.locator('[data-a="submit"]').first().click();
  await leader.click('[data-a="send"]');
  await leader.waitForSelector('h1:text("Avaliação enviada")');
  if (await p.locator("#popup[open]").count()) await click("sync");
  await p.waitForSelector('.legend button:text("Líder")');
  await leader.reload();
  await leader.waitForSelector('h1:text("Convite indisponível")');
  await p.click('nav a[href="#time"]');
  await p.waitForSelector(".member");
  await p.locator(".member input").first().click();
  await p.click('nav a[href="#perfil"]');
  for (const width of [320, 390, 760, 850, 1024, 1366]) {
    await p.setViewportSize({ width, height: 840 });
    for (const hash of [
      "perfil",
      "competencias",
      "stack",
      "plano",
      "avaliacao",
      "resultado",
      "time",
    ]) {
      await p.goto(url + "/#" + hash);
      await p.waitForTimeout(100);
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        width + " " + hash,
      );
    }
  }
  if (process.env.MATRIX_V3) {
    await click("profiles");
    await p.setInputFiles("dialog input[data-xlsx]", process.env.MATRIX_V3);
    await p.waitForSelector(".techchart");
    assert.match(await p.textContent("main"), /9\/14/);
    assert.equal(
      await p.locator(".summary strong").first().textContent(),
      "Sênior",
    );
    assert.equal(await p.locator(".summary strong").nth(2).textContent(), "0");
    await click("rules");
    const summary = await p.innerText("dialog");
    assert.equal(await p.locator("dialog #threshold").count(), 0);
    assert.match(summary, /Mínimo para atingir o nível · 100%/);
    for (const item of [
      "Acima do meu nível · 0",
      "No meu nível · 8",
      "Abaixo do meu nível · 1",
      "Sem vivência no projeto · 0",
      "Faltam respostas · 0",
    ])
      assert.ok(summary.includes(item), item);
    await p.keyboard.press("Escape");
    await p.selectOption("#stackMode", "2");
    await p.waitForSelector(".sheet .row");
    assert.equal(await p.locator(".sheet .row").count(), 1);
    assert.match(
      await p.locator(".sheet .row").innerText(),
      /Provas de conceito/i,
    );
    console.log("Matriz V3 conferida");
  }
  assert.deepEqual(errors, []);
  await verifyInterface(browser, url);
  console.log(
    "Perfis, notas, persistência, convite, time e 42 combinações de página e largura passaram.",
  );
} finally {
  await browser.close();
  server.kill();
  if (server.exitCode === null) await once(server, "exit");
  await rm(temp, { recursive: true, force: true });
}
