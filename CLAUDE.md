# Morphical

A platform-agnostic design system as a context maintainer (D6): YAML component manifests, tokens and conformance kits that projects use to generate UI on any platform. React, SwiftUI, Compose, React Native and Figma are reference targets; Angular is being added (MVP complete).
All repository content (code, specs, docs, changelog, commit messages) is in English.

## Layout

- `core/schema/` – JSON Schema (2020-12) for components, behaviors and the seed
- `core/components/<ID>.<kebab-name>.yaml` – component specs (PRI, TYP, ACT, …)
- `core/behaviors/<ID>.<kebab-name>.yaml` – headless behaviors (BHV)
- `core/tokens/recipes.yaml` – recipes deriving tokens from the seed
- `brand/seed.yaml` – brand input
- `bin/morphical.mjs` – CLI of the installable package (`npm i -D morphical`, `npx morphical <command>`): project commands, `catalog`, `tokens`, `badge`, `openui`; `files` in `package.json` decides what ships (no reference implementations)
- `core/icons/` – `catalog.yaml` (icon names, meaning, mirroring, `usedBy`) and `default.json`, the default drawings vendored from lucide (`npm run icons:vendor`); `tools/icon-set.mjs` puts a project's `morphical/icons/*.svg` over them (`docs/icons.md`)
- `core/illustrations/basic.json` – basic set of Illustration (MED-08), shapes in token colors; the generator checks it and writes `generated/illustrations.ts`
- `core/data/calling-codes.json` – calling codes and trunk prefixes by country for PhoneInput (`tools/vendor-calling-codes.mjs`)
- `core/data/time-zones.json` – names of the IANA time zones and their older names for TimeZoneSelect, without offsets (`tools/vendor-time-zones.mjs`); the generator writes them into `src/generated/timeZones.ts`
- `core/data/emoji.json` – emoji by category with names, key words and skin tones for EmojiPicker (`tools/vendor-emoji.mjs`); `core/data/address-formats.json` – order, needed fields and
  names of the parts of an address by country for AddressInput (`tools/vendor-address-formats.mjs`); `tools/generate/glyph-data.mjs` writes them and the words of icons into `src/generated/`
- `tools/validate.mjs`, `tools/derive-tokens.mjs` – validator and token derivation
- `tools/project.mjs` – manifests in the project (D9): `export` into `<project>/morphical/` (overwrites nothing), `check` of the local set, `generate` template parts from the local set (React, SwiftUI, Compose; through `configure` in `tools/generate/lib.mjs`), `stamp` hashes and lockfile in the project, `verify`, `upgrade` (proposals from the core into `morphical/upgrade/`)
- `tools/project-lib.mjs` – the project tools as functions that return data (catalog, check, guardrails, verify, component context), shared by `tools/project.mjs` and the MCP server
- `tools/mcp.mjs` – read-only MCP server behind `npx morphical mcp` (stdio; tools catalog, get_component, get_context, check, verify, get_doc; `docs/mcp.md`), `tools/mcp-common.mjs` its tool definitions without Node imports, `tools/mcp-launch.mjs` starts it for the plugin, `tools/test-mcp.mjs` tests it
- `tools/release-check.mjs` (guard of `npm publish`: clean checkout of the release tag), `tools/test-package.mjs` (installs the packed archive into an empty project)
- `tools/openui.mjs` – lossy export of the manifests (core or `<project>/morphical/components`) to an OpenUI spec file `openui.yaml` (`docs/targets.md`, Export formats)
- `tools/target-notes.mjs` – prints the notes of `docs/targets/<target>-notes.md` that concern given components (`npm run notes`)
- `tools/docs-data.mjs` – data export for the documentation website (`npm run docs:data`)
- `tools/badge/` – "Built with Morphical" badge (`docs/brand.md`): `badge.mjs` options and renderers per stack (no Node imports, the website can import it), `mark.mjs` the butterfly outline (generated, `--import-mark`), `build.mjs` (`npm run badge` → `build/badge/`), `cli.mjs` behind `morphical badge`
- `tools/generate/` – target generator (tokens → CSS/Swift, spec → CSS, contracts and tests for React)
- `packages/react/` – React package: `src/components/` (LLM, committed, header with the input hash), `src/generated/` and `test/conformance/` (template, gitignored), `test/harness.tsx`
- `packages/swiftui/` – Swift Package (iOS 18), components, host and XCUITests in `Conformance/`
- `packages/compose/` – Gradle project for Android: `morphical/src/main/kotlin/dev/morphical/components/` (LLM), `generated/` and tests `conformance/generated/` (template, gitignored), `Support.kt` and `Harness.kt` by hand
- `packages/angular/` – Angular 22 package (own `package-lock.json`, not a workspace: Angular needs TypeScript 6.0): `src/components/`, `src/behaviors/`, `src/fixtures/` (LLM), `src/generated/` (the same token and component CSS as React, contracts), `src/index.ts` and `test/conformance/` (template, gitignored), `src/runtime.ts`, `test/harness.ts` and `test/providers.ts` by hand; `angular.json` runs the tests through `@angular/build:unit-test`
- `packages/react-native/` – React Native package (own `package-lock.json`, not a workspace): `src/components/`, `src/behaviors/`, `src/fixtures/` (LLM), `src/generated/` and `test/conformance/` (template, gitignored), `src/runtime.ts` and `test/harness.tsx` by hand
- `build/` – output (gitignored, do not edit)
- `.github/workflows/check.yml` – CI in parallel jobs: `npm run check` with `test:mcp`, `test:qr`, `test:icons`, `test:notes` and `test:package`; `test:react`; `test:react-native`; `test:angular` and its two idiom variants; on push, pull request and `v*` tags
- Versioning and the release checklist are in `CONTRIBUTING.md` (Versioning and releases); releases are git tags `vX.Y.Z` with a GitHub Release, docs pin the install to the latest tag
- `README.md` (English) and `README.cs.md` (Czech translation) – introduction for visitors (what it is, the flow, status, commands); when
  the status or commands change, update both versions
- `CONTRIBUTING.md` – how to contribute, DCO sign-off (`git commit -s`); `LICENSE` (Apache 2.0) and `NOTICE`
  (name and logo outside the license)
- `CATALOG.md` – catalog of all components with ID, dependencies, phase and state (☐ ◐ ☑); read by the validator
- `CHANGELOG.md` – history of changes (section `[Unreleased]` for uncommitted ones)
- `skills/<name>/SKILL.md` – optional guide skills (D10): `morphical` (based on `docs/guide.md`),
  `morphical-react|swiftui|compose|react-native|angular` (based on `docs/targets/<platform>.md`), `morphical-new-target`; update them when the source changes
- `.claude-plugin/` (Claude Code plugin and marketplace, icon; declares the MCP server through `tools/mcp-launch.mjs`) and `hooks/` (plugin hook: `check` after a change in
  `<project>/morphical/`); check with `claude plugin validate .`. The maintainer's local development hook is separate in `.claude/hooks/`
- `docs/` – `brand.md` (trademark use and the badge), `icons.md` (icon catalog, a project's own icons), `mcp.md` (the MCP server), `cli.md` (installing and using the CLI, also published at morphical.io/docs/cli), `guide.md` (guide from input to components in the project, D10), `generation-flow.md` (decisions D1–D10, processes), `component-spec.md` (how to write a spec), `tokens.md`, `targets.md` (shared generator contract, profiles, status) and `targets/<platform>.md` (React, Angular, SwiftUI, Compose, React Native, Figma; source of the platform skills; notes by component of React, Angular and React Native in `targets/<platform>-notes.md`), `review-mvp.md` (findings from generation for review)

## Commands

- `npm run validate` – spec validation (schema, references, cycles)
- `npm run tokens` – token derivation + WCAG contrast check
- `npm run generate` – tokens and the template part of targets, reports stale implementations (input hash)
- `npm run check` – validation, tokens, generation and `verify`; run before every commit
- `npm run stamp [-- --reviewed ID…] [--target react,angular] [--model <id>] [--via <skill>]` / `npm run verify` – input and output hashes in LLM file headers and `morphical.lock.json` / check that nothing was edited after stamping and nothing is stale (D12)
- `npm run project -- export --to <project> [ID…]` / `check <project>` / `generate <project> --into <folder>` / `stamp <project>` / `verify <project>` / `upgrade <project>` – manifests in the project (D9): transfer, check with guardrails (D11), generation (`--target react|swiftui|compose`), hash and lockfile, verification (D12), core upgrade proposals (D13)
- `npm run test:mcp` – tests of the MCP server (in-memory client on a temporary exported project, `node --test`; also in CI)
- `npm run test:qr` – tests of the QR encoder behind QRCode (`src/behaviors/qr.ts`, the same code in all three packages)
- `npm run test:icons` – tests of the icon set: catalog, reader of a project's SVG files, a project with its own icons
- `npm run notes -- <ID|Name>… [--target react,angular,react-native] [--direct]` – notes on implementing these components and what they depend on, instead of reading a whole `docs/targets/<target>-notes.md`; `npm run test:notes` tests it
- `npm run test:package` – packs Morphical, installs it into an empty project and runs its commands on every platform
- `npm run openui [-- ID…] [--out <file>]` – OpenUI spec file from the core manifests into `build/openui/openui.yaml` (`npx morphical openui` in a project)
- `npm run badge` – badge SVGs, `badges.json` with every snippet and `preview.html` into `build/badge/` (contrast check)
- `npm run docs:data` – one JSON with specs, catalog and conformance results for the documentation website (`build/docs/morphical-docs.json`, read by `../morphical_web`); run `npm run generate` first
- `npm run test:react` – conformance tests in Chromium (generation with `--strict`, typecheck, Vitest browser mode)
- `npm run check:swift` – type check of the Swift output
- `npm run test:compose` – Compose conformance tests on the JVM (Robolectric); needs JDK 17 and the Android SDK with `platforms;android-37.1`
- `npm run test:react-native` – React Native conformance tests in Node (Jest, React Native Testing Library); needs `npm ci --prefix packages/react-native`
- `npm run test:angular` – Angular conformance tests in Chromium (generation with `--strict`, typecheck, `ng test` with Vitest browser mode); needs `npm ci --prefix packages/angular`
- `npm run test:angular:idioms` – the same suite with non-default stack idioms (`tools/test-angular-idioms.mjs`, profile `idioms`; `-- --variant N` repeats one of its variants)
- `npm run test:one -- <ID|Name>… [--target react,react-native,angular] [--no-typecheck] [--max-failures N]` – conformance tests of selected components only, with a short report (`tools/test-one.mjs`); for the write-test-fix loop, the full suites still run before a commit

## Rules

- Before writing a spec, read `docs/component-spec.md` and the sample spec (`ACT-01.button.yaml`, for behaviors an existing BHV).
- A spec can be written only once specs exist for all its dependencies (topological order from `CATALOG.md`).
- Specs contain no concrete numbers or colors, only token references `"{…}"` and the keywords `fill`, `hug`, `none`.
- Generated output is never edited by hand (D3); changes go through the spec, seed/tokens or `extensions/overrides`.
- After finishing a spec, update its state in `CATALOG.md` (◐ = spec done; ☑ only after conformance on all targets).
- **Every change or new thing = update `docs/`** in the same step: a new convention, a change to the schema, validator or tokens must be described in the relevant document. Fix outdated facts, do not just add to them.
- **Every change = an entry in `CHANGELOG.md`** in the `[Unreleased]` section (Added / Changed / Fixed / Removed). A release turns the section into a version (checklist in `CONTRIBUTING.md`).
  Enforced locally by the hook `.claude/hooks/check-changelog.sh` (blocks a commit without a changelog entry); `.claude/` is gitignored.

## Private notes

Maintainers keep their working context (decisions in progress, session notes, next steps) in `CLAUDE.local.md` next to
this file. It is gitignored and Claude Code loads it automatically together with this file.
