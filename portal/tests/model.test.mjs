import test from "node:test";
import assert from "node:assert/strict";
import data from "../public/map.json" with { type: "json" };
import {
  stats,
  technical,
  fresh,
  configured,
  profilesFrom,
  simulateLeader,
} from "../public/model.js";

test("all six paths and optional items", () => {
  assert.equal(data.comps.length, 50);
  assert.equal(data.tasks.length, 67);
  assert.equal(new Set(data.tasks.map((t) => t.id)).size, 67);
  for (const p of data.papeis)
    for (const b of p.pontes)
      for (const nivel of [0, 1, 2]) {
        const s = stats(data, { ...fresh(), papel: p.id, ponte: b.id, nivel });
        assert.equal(
          s.required.length,
          Object.keys(data.caminhos[b.id]).length,
        );
        assert.equal(s.done, 0);
        assert.equal("overall" in s, false);
        assert.deepEqual(s.me, [0, 0, 0, 0, 0]);
      }
});
test("prototype sample, missing experience and leadership priority", () => {
  const s = stats(data, { ...fresh(), ...data.exemplo });
  assert.equal(s.done, 24);
  assert.equal(s.items.find((c) => c.id === "IA2").v, 3);
  assert.equal(s.items.find((c) => c.id === "C2").status, "");
  assert.equal(s.me[4], 2);
});
test("V3 completeness, threshold, NA exclusions and zero score", () => {
  const p = { ...fresh(), nivel: 1 };
  assert.equal(technical(data, p).median, null);
  for (const t of data.tasks) p.tech[t.id] = 3;
  assert.equal(technical(data, p).median, 3);
  p.review["1.1"] = 0;
  assert.equal(technical(data, p).groups[0].rank, 0);
  assert.equal(technical(data, p, "me").groups[0].rank, 3);
  p.threshold = 1;
  assert.equal(technical(data, p).groups[0].rank, 3);
  for (const t of data.tasks) p.review[t.id] = "na";
  assert.equal(technical(data, p).count, 0);
  assert.equal(technical(data, p).missing, 0);
});
test("floor median and independent 0–3 and 1–4 scales", () => {
  const p = { ...fresh(), papel: "DV", ponte: "DV", nivel: 1 };
  for (const t of data.tasks)
    p.tech[t.id] = t.group === "CT1" ? 3 : t.group === "CT2" ? 0 : "na";
  const s = stats(data, p);
  assert.equal(s.tech.median, 1);
  assert.equal(s.tech.count, 2);
  assert.equal(s.me[4], 0);
  assert.equal(s.done, 0);
  p.ans.CT1 = 2;
  p.review["1.1"] = 1;
  const after = stats(data, p);
  assert.equal(after.me[4], 2);
  assert.equal(after.done, 1);
  assert.equal(after.leadPresent, false);
  assert.equal(after.items.find((c) => c.id === "CT1").me, 2);
});
test("no opportunity for the next level is excluded from median", () => {
  const p = fresh();
  for (const t of data.tasks) p.tech[t.id] = t.alvo[2] > 0 ? "na" : 3;
  const r = technical(data, p);
  assert.equal(r.count, 0);
});
test("only the prototype example is prefilled and a previously changed profile keeps its answers", () => {
  const initial = profilesFrom(data, null);
  assert.equal(initial.people.length, 2);
  const [diego, sample] = initial.people;
  assert.deepEqual(
    [diego.name, diego.project],
    ["Diego Peter Luna", "Pitang Labs"],
  );
  assert.equal(configured(data, diego), false);
  assert.deepEqual(diego.ans, {});
  assert.deepEqual(sample.ans, data.exemplo.ans);
  assert.deepEqual(sample.lead, data.exemplo.lead);
  const old = {
    ...diego,
    demo: true,
    papel: "QA",
    nivel: 1,
    ponte: "QA-R",
    ans: {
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
    },
  };
  const changed = structuredClone(old);
  changed.ans.IA1 = 2;
  const migrate = (p) =>
    profilesFrom(data, { people: [p], labsVersion: 1 }).people[0];
  assert.deepEqual(migrate(old).ans, {});
  assert.equal(migrate(changed).ans.IA1, 2);
  assert.deepEqual(profilesFrom(data, initial), initial);
});
test("HTML leader simulation only touches answered items in the specified pathway", () => {
  const p = { ...fresh(), ...structuredClone(data.exemplo), lead: {} };
  p.ans.CT3 = 4;
  const result = simulateLeader(data, p);
  assert.equal(result.IA1, 2);
  assert.equal(result.C2, undefined);
  assert.equal(result.CT3, undefined);
  assert.deepEqual(p.lead, {});
});
test("missing project experience only appears in the portal list without a valid score", () => {
  const user = { ...fresh(), ...structuredClone(data.exemplo) };
  user.lead.IA1 = "na";
  user.lead.C2 = 3;
  const s = stats(data, user);
  assert.equal(s.items.find((c) => c.id === "IA1").unavailable, false);
  assert.equal(s.items.find((c) => c.id === "C2").unavailable, false);
});
