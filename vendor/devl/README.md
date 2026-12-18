# Devl screens for Canvas

The 42 components, demo props, coss components, utilities and global stylesheet in `src/` come from [sean-brydon/devl.dev at 4484fc08](https://github.com/sean-brydon/devl.dev/tree/4484fc08d1a461c08772b74612e1a2b5f725dcfd). No edits to those files were needed. The order and category labels follow [Devl Screens](https://devl.dev/screens). Each component was compared against its published `/raw/<slug>.tsx` after normalizing line endings and trimming outer whitespace.

## Running the collection

Run `npm run dev` from the repository root and visit `/canvas/devl`. The first build runs a separate locked install for this package with lifecycle scripts disabled. The separate package keeps Devl's Base UI and Motion versions independent of the Studio. Type checking includes both packages. After editing source under this folder, run `npm run build:devl` and reload the collection.

`entry.tsx` renders the upstream demo inside the same preview main element used by Devl. Each mounted screen has its own local document, viewport and CSS. External navigation and form submission are suppressed. The local document is trusted code with same-origin access. Never point this adapter at untrusted URLs or HTML from a workspace file.

`scripts/build-devl.mjs` bundles each demo and shared code with esbuild. It builds isolated Tailwind CSS from the original stylesheet, adds local Inter and Geist Mono fonts and publishes the source list at `/devl/source/index.json`. To read a file in that list, append its relative path and `.txt` to `/devl/source/`. The entry file and dependency lock are included. Source and license links are available in Inspect. The editable Canvas document stores local visual changes separately.

## Checks

- `npm run test:devl` renders all components in isolated Chromium pages, checks for page errors, exercises desktop and phone viewports, and checks the source and preview assets.
- `npm run test:devl -- --thumbnails` refreshes the WebP overview from local rendering. These are a zoom optimization. Selected and edited screens mount the actual React demo.
- `npm run test:devl -- --compare` also loads each public Devl preview and reports pixel differences. Set `DEVL_QA` to an existing private output directory to keep the screenshots. Remote comparisons are separate from the deterministic local release checks.
- The Studio browser suite covers the collection selector, editing text split across React nodes, interaction, persistence, reset and the original workspace boundary.

## Attribution

See [LICENSE](LICENSE) and [upstream notices](NOTICE.md). The upstream Devl notice lists coss ui under AGPL-3.0. The coss repository also supplies a [license](COSS-LICENSE). Both notices and the [AGPL text](AGPL-3.0.txt) are retained here. Check the applicable terms for the specific upstream files before redistributing. Fontsource font licenses are copied beside their local font files during the build.
