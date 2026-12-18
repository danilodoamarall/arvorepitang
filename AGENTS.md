# AGENTS.md

Guidance for coding agents working in the **Canvas UI** repository (`canvasui.dev`).

## Agent skills

### Issue tracker

Issues and specs are tracked as local markdown files under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context layout (`GLOSSARY.md` and `docs/adr/` at the repo root). See `docs/agents/domain.md`.

### Required Studio verification

Follow [the engineering contracts](docs/agents/studio-contracts.md) for Canvas, MCP, Effects, registry and Worker changes. Keep regression tests at the public behavior boundary. Never use a live screen or a user's browser storage as a destructive fixture.

Use Node 24 with `npm ci` and the Playwright Chromium headless shell. Before declaring completion run `npm run verify` and `npm run test:hmr`. Record `npm audit` separately. Report any failure or unavailable environment. Never skip assertions, weaken a gate or deploy to make verification pass.


### Stable team release

The standalone Pitang app on Vercel uses `npm run stage:pitang` after the verified static build. It does not publish Canvas Studio or the Worker and does not require the Canvas team evidence manifest. The following procedure applies to Canvas team releases.

Only a stable team build may be published. Follow [the release procedure](docs/agents/stable-release.md). Require `npm run verify:release` for the candidate commit, including both dependency audits and `check:stable`. Report a blocked release separately from local test results. Never manufacture reviewer records, bypass the npm checks with a direct upload, or count a local file transfer as shared storage.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
