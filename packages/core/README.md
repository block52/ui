# @block52/poker-ui-core

Headless poker UI logic shared by `block52/ui` and `block52/desktop`: pure TypeScript, **no React, no CSS, no DOM**.

- Import by path: `import { ... } from "@block52/poker-ui-core/utils/formatUtils"` (`types` is the one directory import: `@block52/poker-ui-core/types`).
- Source layout mirrors the old `ui/src` paths (`utils/`, `constants/`, `types/`, `config/`, `bus/timing`, `hooks/player/closingBetClock`).
- Inside this repo the alias resolves to `packages/core/src` (tsconfig `paths`, Vite alias, Jest `moduleNameMapper`), so nothing needs a build. `yarn build` emits `dist/` (ESM + `.d.ts`) for publishing and rewrites the relative imports to full file names, so the package loads in plain Node and in test runners as well as bundlers (`yarn check:dist` loads every module to prove it).
- Tests live next to the code and run with the root Jest (`yarn test`).
- Peer dependencies: `@block52/poker-vm-sdk`, and `@block52/ui-sdk` for the shared guards and helpers. Core imports only its `@block52/ui-sdk/helpers` subpath, which has no React or motion peer; the package root (the component library) is off limits.

## Adding a module
It belongs here if it is pure (no `window`/`document`/`localStorage`/`import.meta`/React) and everything it imports is also here, `@block52/ui-sdk/helpers` or an npm package. Move it with `git mv` into `packages/core/src/<same path>` and rewrite importers to the package path.

Tracking issue: block52/ui#1001. The bus (`bus/`) is here; it takes the local address and reduced-motion preference by injection (`getLocalAddress`, `getReducedMotion`). `purity.test.ts` fails the build if React, app imports or browser storage creep in. Next: the desktop adoption.

## Releasing
Publishing is done by CI (`.github/workflows/core-publish.yml`), never from a laptop.

1. Bump `version` in `packages/core/package.json` through a PR.
2. Publish a GitHub release tagged `core-vX.Y.Z` on that commit: `gh release create core-v0.1.0 --target <full commit sha> --latest=false --title "poker-ui-core 0.1.0" --notes "…"`.
3. The workflow tests and builds the package, attaches the packed tarball to the release, then publishes to npm with Trusted Publishing (no token). The npm step needs a trusted publisher set for the package on npmjs.com (repository `block52/ui`, workflow `core-publish.yml`); until it is, that step fails and the release tarball is the way to install.
