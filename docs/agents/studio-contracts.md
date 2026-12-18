# Canvas Studio engineering contracts

These are release criteria for the local MVP. They apply to human and agent changes. A passing run is evidence for the checked revision, browser and fixtures. A previous report cannot certify new code.

## Reproduce a release

Use Node 24 and the committed lockfile. Run from the repository root.

```sh
npm ci
npx playwright install --with-deps chromium --only-shell
npm run verify
npm run test:hmr
npm audit --audit-level=high
npm audit --prefix vendor/devl --audit-level=high
npm run check:stable
```

On Windows, omit `--with-deps`. The static browser suite uses a new Chromium context per scenario and serves the actual `out/` files through Playwright. It cannot read your active Studio document. The HMR suite starts an isolated development server on a temporary port and copies sources and installed packages to a disposable directory. Allow space for that copy.

`verify` stops on the first failed command. Build regenerates the wrappers and registry before consumers read them. Application and script types are checked independently. ESLint warnings fail verification. The CI workflow also runs the slower HMR check and a separate dependency audit. The advisory database changes over time, so record its result separately from the local fixtures. `deploy` and `upload` require preflight and `verify:release` before Wrangler can publish. Run `npm run verify:release` to execute the complete sequence locally without deploying. **A stable team release is mandatory for publication.** `check:stable` must also pass. Follow [the release procedure](stable-release.md). A passing local test suite alone does not certify a team deployment.

## Rules for changes

1. Reproduce a defect at the nearest public interface. Make the regression test fail for the original reason, fix the code, and keep the test. Run the affected suite during development and the full checks before reporting completion.
2. Keep document operations deterministic. Pass in the manifest and reserved IDs. The browser adapter owns storage, object URLs, async work and history publication. An interrupted gesture has no durable effect. A completed gesture yields at most one history entry.
3. Exercise MCP writes on isolated fixtures only. Validate the source and registered import together. Serialize changes per workspace, preserve omitted fields, and restore both files on failure. Preserve the journal and report any conflicting external edit.
4. Do not replace a failed assertion with a skip, reduce the scenario matrix or edit a reference screen to make the test pass. When an intentional product change modifies a fixture, document the new behavior and prove the replacement test still detects the original regression.
5. Report failures, skipped environments and remaining scope explicitly. Do not mark acceptance complete after a partial run. Do not publish as part of verification.

## Traceability to engineering review 03

| Review | Required behavior | Executable evidence |
| --- | --- | --- |
| Inspector, F17 | All routes compile. Script imports and app types resolve. Warnings block CI. | `build`, `typecheck`, `lint` |
| F01 | IDs stay distinct across manifest additions, deletion, reload, Undo and Redo. Local Mirror links follow a remap. | `test:studio`, `test:hmr` |
| F02–F03 | Concurrent uploads have independent bytes. History keeps references alive. A second tab cannot prune an image reachable by Undo. Uploads wait for maintenance. | `test:studio`, `test:browser` |
| F04–F05 | Defaults agree with both engines. Empty overrides survive reload. Reset and Undo clear removed props. The mounted Svelte effect receives late changes. | `test:effects`, `test:studio`, `test:export` |
| F06, F09, M01–M06, M08 | Validate JSON-RPC, symbols, imports and file ownership. Preserve metadata. Exercise competing processes, failed writes and interruption recovery. | `test:studio`, `test:hmr` |
| F07–F08, M07 | Compile the 6 destinations × 2 renderers × 25 effect choices including plain output. Escape strings. Exercise real React kit and Vanilla consumers. | `test:export` |
| F10–F11, F16, F18 | Glass stays aligned across zoom. Camera releases pan. Pinned themes keep their tokens. Indicate unsupported renderer and capture features. | `typecheck`, `test:effects` |
| F12–F14 | Layout reset preserves content and is reversible. Full reset cancels pending uploads. Mirrors copy resolved geometry and tuning. Snap distances use screen pixels. | `test:studio`, `test:browser` |
| F15 | Malformed and newer documents are protected. Unavailable storage and stale tabs produce visible notices. | `test:studio`, `test:browser` |
| F19 | Review runtime and development advisories without forcing a downgrade. | `npm audit`, `npm audit --omit=dev` |
| W01–W03 | A slider owns its arrows. Continuous editing is one operation. Delete or Undo cancels an active drag. | `test:browser` |
| W04–W08 | Hide exits Live. Space activates buttons. Layers support the keyboard. Hand respects Live inputs. Lock protects geometry and deletion. | `test:browser`, `test:studio` |
| W09–W10 | Preview contents are inert. Local dialogs confine focus and backdrop. Block known global portal patterns at authoring boundaries. | `check:screens`, `test:portals`, `test:browser`, `test:studio` |
| Devl collection | Render the 42 upstream demos with their original props, at desktop and mobile sizes, without external services. Keep source downloads aligned with the local TSX. Preserve the main workspace when editing, interacting, saving and reopening a Devl screen. | `build:devl`, `typecheck`, `test:devl`, `test:browser` |
| Inner elements | Select inside inert previews without activating controls. Text edits preserve nested icons. Resize cancellation and one-step movement Undo respect zoom. Reload and duplicates keep instance edits. Only bounded styles and plain text are accepted. Ignore stale target signatures. | `test:studio`, `test:browser` |
| Canvas clipboard | Paste text, SVG or images. Editing a field keeps native paste. Duplicate a linked screen without changing the original. | `test:studio`, `test:browser` |
| Workspace files | Reopen a file with deduplicated images and fresh storage IDs. Reject malformed input before replacing the current document. One Undo restores the prior workspace. V2 files identify their collection. Valid v1 files remain readable. Reject unresolved references and storage failures. Preserve one recovery copy with image bytes across reloads and remove it on full reset. | `test:browser` |
| Independent profiles | Focus links contain no private query parameters or hash. Only opening a file transfers edits and images. Edits in the receiving profile leave the original unchanged. | `test:browser` |
| Team release | Both publishing scripts require a verified candidate, dependency audits and revision-specific review evidence. Failed, missing or altered records block release. | `test:release`, `check:stable` |
| Agent handoff | The optional development session reports the actual local selection. Expired and ambiguous sessions fail explicitly. Full Source follows the registered screen. | `test:studio`, `test:browser`, `test:hmr` |
| Worker | Enforce both limiters and verify routing, subscription responses and upstream failures without sending email. | `test:worker` |

## Boundaries that matter

- The local MCP writes screen files and the manifest. In development, **Connect MCP** also exposes committed selections, resolved nodes, text, links and review notes to local clients of this workspace. It is off by default. The Studio writes a snapshot to `.next/dev/canvas-sessions` every five seconds and after edits. The reader refuses snapshots older than twenty seconds and multiple active sessions. **Disconnect MCP** removes the current snapshot. A crash can leave an expired file behind until the next connection. Never include image bytes, browser asset IDs or component definitions in that snapshot.
- **More actions → Copy agent context** copies an equivalent snapshot manually. **Copy view link** copies the source Artboard and inspector tab only. **Save a copy** includes images and the local document. **Open canvas** restores that file against the current project's registered screens. It cannot run screen source from an archive.
- **Lock** protects movement, dimensions, presets and deletion. Appearance and visibility remain editable. **Reset layout** is reversible and respects locks. **Reset workspace** clears the local document and its history, including locked nodes and the recovery copy.
- A browser without Web Locks retains stale bytes to avoid destructive collection. Browser storage is local and quota-limited. A stale tab pauses writes after detecting a newer saved document. This is conflict detection for local work, with no real-time merge.
- Use [scoped dialogs](../../src/canvas-screens/README.md) in trusted screens. Static checks catch direct global portal patterns. Indirect third-party behavior requires review. Studio uses a shared document, without iframe isolation.
- **Full Source** is React TSX. Other frameworks receive wrapper integration examples with an explicit screen porting step. The matrix checks types or compilation. Browser interaction uses reference consumers. Software rendering cannot certify visual parity on physical WebGPU, Android, Safari or devices with HTML-in-Canvas.
- A failed write may leave a recovery journal. Keep it with the workspace. The next MCP operation checks both files and restores a consistent pair if the prior state still matches. If recovery reports an external edit, preserve both versions and reconcile them before continuing.


## Editing inside an Artboard

**Edit elements** and **Interact** are separate keyboard stops, in that order. The portal fixture now selects the interaction button by accessible name and verifies Tab passes both controls before reaching a review pin. It still requires preview form controls to stay inert, a modal to remain within the live Artboard, and focus to return to its opener.

Instance edits belong to the local document. The editor may update a direct text node and an allowlist of visual properties only. Never replace a subtree with HTML or execute CSS from a file. Match a path relative to the screen and a fingerprint of the original element before applying changes. Preserve unmatched edits for recovery. A linked duplicate starts with its own copy of the local appearance. Screen files, generated code and runtime form values stay separate from these edits.
