import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

// All MCP processes acquire the same lock before reading a workspace. Never
// expire a live owner by age. Another writer may still be typechecking.
function acquire(dir: string) {
  const lock = path.join(dir, ".canvas-mcp.lock");
  const owner = path.join(lock, `${process.pid}-${randomUUID()}`);
  const deadline = Date.now() + 30_000;
  const sleep = new Int32Array(new SharedArrayBuffer(4));
  for (;;) {
    try {
      fs.mkdirSync(lock);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      try {
        const [name] = fs.readdirSync(lock);
        const pid = name && /^(\d+)-[a-f0-9-]+$/.exec(name)?.[1];
        if (pid) {
          try {
            process.kill(Number(pid), 0);
          } catch (probe) {
            if ((probe as NodeJS.ErrnoException).code === "ESRCH") {
              // Only one contender can unlink this specific, dead owner's token.
              fs.unlinkSync(path.join(lock, name));
              fs.rmdirSync(lock);
              continue;
            }
          }
        }
      } catch (race) {
        if ((race as NodeJS.ErrnoException).code !== "ENOENT") throw race;
      }
      if (Date.now() > deadline) {
        throw new Error(
          `Canvas workspace busy. Check the owner of ${lock} before retrying.`,
        );
      }
      Atomics.wait(sleep, 0, 0, 15);
      continue;
    }
    try {
      fs.writeFileSync(owner, "", { flag: "wx" });
    } catch (error) {
      fs.rmdirSync(lock);
      throw error;
    }
    return () => {
      fs.unlinkSync(owner);
      fs.rmdirSync(lock);
    };
  }
}

export function screenPath(dir: string, slug: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error("Invalid screen slug.");
  }
  const screens = path.join(dir, "screens");
  if (fs.lstatSync(screens, { throwIfNoEntry: false })?.isSymbolicLink()) {
    throw new Error("Refusing to edit a linked screen directory.");
  }
  if (fs.existsSync(path.join(screens, slug + ".ts"))) {
    throw new Error(
      `Ambiguous import for "${slug}". A .ts source shadows the screen.`,
    );
  }
  return path.join(screens, slug + ".tsx");
}

function read(file: string): string | null {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return null;
  if (!stat.isFile()) throw new Error(`Expected a regular file at ${file}`);
  return fs.readFileSync(file, "utf8");
}

interface Pair {
  manifest: string;
  screen: string | null;
}

interface Journal {
  slug: string;
  before: Pair;
  after: Pair;
}

function journalPath(dir: string) {
  return path.join(dir, ".canvas-mcp-transaction.json");
}

// Write complete bytes next to the target and only then publish by rename.
// The live file is never opened for truncation.
function replace(file: string, expected: string | null, value: string | null) {
  const temp = path.join(path.dirname(file), `.canvas-${randomUUID()}.tmp`);
  try {
    if (value !== null && value !== expected) {
      fs.writeFileSync(temp, value, { flag: "wx", flush: true });
    }
    if (read(file) !== expected)
      throw new Error(
        `Concurrent change to ${file}. Retry after re-reading it.`,
      );
    if (value === expected) return;
    if (value === null) fs.unlinkSync(file);
    else fs.renameSync(temp, file);
  } finally {
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }
}

// The journal is the rollback point. Its removal commits both files. If the
// process exits mid-write, the next MCP reader or writer restores the pair.
// Never overwrite an intervening manual edit during recovery.
function recover(dir: string) {
  const journal = journalPath(dir);
  const source = read(journal);
  if (source === null) return;
  const { slug, before, after } = JSON.parse(source) as Journal;
  const manifest = path.join(dir, "manifest.ts");
  const screen = screenPath(dir, slug);
  const current = { manifest: read(manifest), screen: read(screen) };
  for (const key of ["manifest", "screen"] as const) {
    if (current[key] !== before[key] && current[key] !== after[key]) {
      throw new Error(
        `External edit during recovery. Preserve ${journal} and reconcile ${key} manually.`,
      );
    }
  }
  if (before.screen !== null) replace(screen, current.screen, before.screen);
  replace(manifest, current.manifest, before.manifest);
  if (before.screen === null) replace(screen, current.screen, null);
  fs.unlinkSync(journal);
}

export function withWorkspace<T>(
  root: string,
  action: (directory: string) => T,
): T {
  const dir = fs.realpathSync(path.join(root, "src", "canvas-screens"));
  const release = acquire(dir);
  try {
    recover(dir);
    return action(dir);
  } finally {
    release();
  }
}

export function readPair(dir: string, slug: string): Pair {
  const manifest = read(path.join(dir, "manifest.ts"));
  if (manifest === null) throw new Error("Canvas manifest is missing.");
  return { manifest, screen: read(screenPath(dir, slug)) };
}

export function commitPair(dir: string, transaction: Journal) {
  const { slug, before, after } = transaction;
  const screen = screenPath(dir, slug);
  const manifest = path.join(dir, "manifest.ts");
  const journal = journalPath(dir);
  fs.mkdirSync(path.dirname(screen), { recursive: true });
  // Detect edits from tools that don't participate in this MCP lock.
  const current = readPair(dir, slug);
  if (
    current.manifest !== before.manifest ||
    current.screen !== before.screen
  ) {
    throw new Error(
      "Workspace changed during validation. Re-read before retrying.",
    );
  }
  replace(journal, null, JSON.stringify(transaction));
  try {
    // A newly published manifest must never import a file we haven't created.
    // On delete, remove the import first.
    if (after.screen !== null) replace(screen, before.screen, after.screen);
    replace(manifest, before.manifest, after.manifest);
    if (after.screen === null) replace(screen, before.screen, null);
    const actual = readPair(dir, slug);
    if (actual.manifest !== after.manifest || actual.screen !== after.screen) {
      throw new Error(
        "The committed files did not match the proposed changes.",
      );
    }
    fs.unlinkSync(journal);
  } catch (error) {
    try {
      recover(dir);
    } catch (rollback) {
      throw new Error(
        `Recovery required. Keep ${journal}. ${String(rollback)}`,
        { cause: error },
      );
    }
    throw error;
  }
}
