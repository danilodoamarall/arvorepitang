import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkEvidence, checks } from "./check-stable.mjs";

test("Stable release rejects absent, mismatched, failed and altered records", (t) => {
  const root = mkdtempSync(join(tmpdir(), "studio-release-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = join(root, "release.json");
  const revision = "1".repeat(40);
  const report = {
    revision,
    reviewer: "test fixture",
    openCritical: 0,
    checks: {},
  };
  const run = () => {
    writeFileSync(path, JSON.stringify(report));
    return checkEvidence(path, revision);
  };
  assert.ok(checkEvidence(undefined, revision).length);
  assert.ok(checkEvidence(path, revision).length);
  assert.equal(run().length, checks.length);
  for (const id of checks) {
    const file = id + ".txt";
    writeFileSync(join(root, file), id);
    report.checks[id] = {
      status: "passed",
      file,
      sha256: createHash("sha256").update(id).digest("hex"),
    };
  }
  assert.deepEqual(run(), []);
  assert.ok(checkEvidence(path, "2".repeat(40)).length);
  report.openCritical = 1;
  assert.ok(run().length);
  report.openCritical = 0;
  for (const id of checks) {
    report.checks[id].status = "failed";
    assert.ok(run().some((item) => item.includes(id)));
    report.checks[id].status = "passed";
  }
  writeFileSync(join(root, "rollback.txt"), "other candidate");
  assert.match(run().join(" "), /rollback/);
  report.checks.pilot.file = "../release.json";
  assert.match(run().join(" "), /pilot/);
});

test("Both publishing commands require verification and both dependency audits", () => {
  const { scripts } = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  for (const name of ["deploy", "upload"])
    assert.match(
      scripts[name],
      /^npm run preflight && npm run verify:release && wrangler /,
    );
  assert.deepEqual(scripts["verify:release"].split(" && "), [
    "npm run verify",
    "npm run test:hmr",
    "npm audit --audit-level=high",
    "npm audit --prefix vendor/devl --audit-level=high",
    "npm run check:stable",
  ]);
  assert.equal(scripts["check:stable"], "node scripts/check-stable.mjs");
});
