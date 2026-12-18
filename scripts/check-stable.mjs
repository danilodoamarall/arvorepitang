#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, relative, resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

// A release reviewer supplies evidence collected outside the source tree.
// This checks the revision and integrity of those records. It cannot issue
// a distribution license or replace review of staging and pilot results.
export const checks = [
  "distribution-rights",
  "private-invite",
  "role-and-tenant-isolation",
  "revocation-and-private-assets",
  "cross-device-review",
  "offline-retry-and-conflict",
  "backup-restore",
  "rollback",
  "chrome-edge-session",
  "pilot",
];

export function checkEvidence(path, revision) {
  const failures = [];
  if (!path)
    return [
      "CANVAS_RELEASE_EVIDENCE is missing. Required records: " +
        checks.join(", "),
    ];
  let report;
  let root;
  try {
    root = dirname(realpathSync(path));
    report = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return ["Cannot read the release evidence JSON."];
  }
  if (!revision || report?.revision !== revision)
    failures.push("Evidence does not match the candidate commit.");
  if (report?.openCritical !== 0)
    failures.push("Missing or nonzero critical issue count.");
  if (typeof report?.reviewer !== "string" || !report.reviewer.trim())
    failures.push("Missing release reviewer.");
  for (const id of checks) {
    const result = report?.checks?.[id];
    if (result?.status !== "passed") {
      failures.push(id + ": no passing result.");
      continue;
    }
    try {
      const file = realpathSync(resolve(root, result.file));
      const name = relative(root, file);
      if (
        !name ||
        name.startsWith("..") ||
        isAbsolute(name) ||
        !statSync(file).isFile()
      )
        throw Error();
      const bytes = readFileSync(file);
      if (
        !bytes.length ||
        createHash("sha256").update(bytes).digest("hex") !== result.sha256
      )
        throw Error();
    } catch {
      failures.push(id + ": evidence missing or digest mismatch.");
    }
  }
  return failures;
}

export function checkCandidate(root, reportPath) {
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  const failures = [];
  let revision;
  try {
    git(
      "ls-files",
      "--error-unmatch",
      "package.json",
      "package-lock.json",
      "scripts/check-stable.mjs",
      "worker/index.ts",
      "wrangler.jsonc",
      "src/components/canvas/studio-document.ts",
    );
    revision = git("rev-parse", "--verify", "HEAD");
    if (git("status", "--porcelain", "--untracked-files=normal", "--", "."))
      failures.push("Uncommitted candidate changes.");
  } catch {
    failures.push(
      "Canvas release inputs are not tracked in a committed Git checkout.",
    );
  }
  for (const file of ["out/canvas.html", "out/canvas/devl.html"]) {
    try {
      const entry = statSync(resolve(root, file));
      if (!entry.isFile() || !entry.size) throw Error();
    } catch {
      failures.push("Missing build output: " + file);
    }
  }
  return [...failures, ...checkEvidence(reportPath, revision)];
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const failures = checkCandidate(
    fileURLToPath(new URL("../", import.meta.url)),
    process.env.CANVAS_RELEASE_EVIDENCE,
  );
  console.log(
    JSON.stringify({ stable: failures.length === 0, failures }, null, 2),
  );
  if (failures.length) process.exitCode = 1;
}
