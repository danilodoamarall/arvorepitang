import { randomBytes, createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import map from "../public/map.json" with { type: "json" };

const key = () => randomBytes(24).toString("hex");
const digest = (t) => createHash("sha256").update(t).digest("hex");
const ttl = 7 * 24 * 60 * 60;
let db;
async function store(id, data) {
  const k = "pitang:review:" + id;
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } =
    process.env;
  if (url && token) {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        data ? ["SET", k, JSON.stringify(data), "EX", ttl, "NX"] : ["GET", k],
      ),
    });
    const { result, error } = await response.json();
    if (!response.ok || error) throw Error();
    return data ? !!result : JSON.parse(result);
  }
  if (process.env.VERCEL) throw Error();
  if (!db) {
    const { DatabaseSync } = await import("node:sqlite");
    mkdirSync(".data", { recursive: true });
    db = new DatabaseSync(".data/reviews.sqlite");
    db.exec(
      "CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, content TEXT, expires INTEGER)",
    );
  }
  db.prepare("DELETE FROM reviews WHERE expires<=?").run(Date.now());
  if (data)
    return !!db
      .prepare("INSERT OR IGNORE INTO reviews VALUES(?,?,?)")
      .run(k, JSON.stringify(data), Date.now() + ttl * 1000).changes;
  return JSON.parse(
    db.prepare("SELECT content FROM reviews WHERE id=?").get(k)?.content ??
      "null",
  );
}
function clean(src, items, min, max) {
  return Object.fromEntries(
    items
      .filter(
        ({ id }) =>
          src?.[id] === "na" ||
          (Number.isInteger(src?.[id]) && src[id] >= min && src[id] <= max),
      )
      .map(({ id }) => [id, src[id]]),
  );
}
export default async function handle(req, res) {
  const send = (status, obj = {}) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(obj));
  };
  if (
    req.method !== "POST" ||
    !req.headers["content-type"]?.startsWith("application/json")
  )
    return send(400);
  try {
    let body = req.body;
    if (!body) {
      const parts = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 64000) return send(413);
        parts.push(chunk);
      }
      body = JSON.parse(Buffer.concat(parts).toString());
    }
    if (JSON.stringify(body).length > 64000) return send(413);
    const { op, token, name, papel, nivel, ponte } = body;
    if (op === "create") {
      if (
        !map.papeis.some(
          (p) => p.id === papel && p.pontes.some((t) => t.id === ponte),
        ) ||
        ![0, 1, 2].includes(nivel) ||
        typeof name !== "string"
      )
        return send(400);
      const invite = key(),
        secret = key();
      await store(digest(invite), {
        profile: { name: name.slice(0, 60), papel, nivel, ponte },
        owner: digest(secret),
      });
      return send(200, { invite, secret });
    }
    if (!/^[a-f0-9]{48}$/.test(token)) return send(400);
    if (op === "result")
      return send(200, { result: await store("reply:" + digest(token)) });
    const entry = await store(digest(token));
    if (!entry || (await store("reply:" + entry.owner))) return send(410);
    if (op === "open") return send(200, entry.profile);
    if (op === "submit") {
      const lead = clean(body.lead, map.comps, 1, 4),
        review = clean(body.review, map.tasks, 0, 3);
      const feedback = Object.fromEntries(
        map.tasks
          .filter((t) => typeof body.feedback?.[t.id] === "string")
          .map((t) => [t.id, body.feedback[t.id].slice(0, 500)]),
      );
      if (!Object.keys(lead).length && !Object.keys(review).length)
        return send(400);
      return send(
        (await store("reply:" + entry.owner, { lead, review, feedback }))
          ? 200
          : 410,
      );
    }
    return send(400);
  } catch {
    return send(503);
  }
}
