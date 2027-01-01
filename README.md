# Morphical

**The source of truth for AI coding agents that build UI components.** Connect your agent (Claude Code or any tool
that can run commands) to Morphical, and it builds your component library from a platform-agnostic description instead
of guessing: what each component is, its props, states and accessibility, its look in design tokens, how it must
behave, and what must never change. The agent generates the components in your stack (web, iOS, Android, Figma or
anything else), and a conformance test kit proves they match.

Morphical was called **Morfical** until December 2026; the website moved from morfical.com to
[morphical.io](https://morphical.io).

Morphical is an open source **AI UI specification**, not a component library
([what that means](https://morphical.io/docs/concepts/ai-ui-specification/)). It ships **context** that the agent
follows, and a CLI that brings it into your project ([install](docs/cli.md)):

- **Manifests:** YAML specs of components and behaviors (anatomy, props, states, a11y, dependencies, test scenarios).
- **Tokens:** a brand seed and recipes that derive the palette, typography, spacing and more for light, dark and
  high-contrast modes (with a WCAG contrast check).
- **Contracts and a conformance kit:** prop and state types for the target platform and scenarios translated
  into its tests.
- **Platform profiles:** what a platform supports (keyboard, pointer, screen reader) and how roles and states
  map onto it.

The manifests travel with the generated components. Each project keeps its own copy, evolves it together with its
components and uses it as the source of truth for its AI tools. Morphical is the starting catalog, not a dependency.

Website and documentation: [morphical.io](https://morphical.io) (a page per component and behavior, the
[library overview](https://morphical.io/docs/library/) and a [glossary](https://morphical.io/docs/glossary/)).

> Czech version of this README: [`README.cs.md`](README.cs.md).

## How it works

```
UI sample (image) ─▶ brand seed + tokens ─┬─▶ [optional] Figma library ─▶ layouts, screens
                                          │        │ look                 ▲ edits back (review diff)
Morphical manifests ───────────────────────┴─▶ components in your project's code (web, iOS, Android, …)
                                              behavior, props, states, a11y from the manifests
```

1. **Brand:** a `seed.yaml` (colors, type, shape, density, motion) is written from a UI sample or an existing brand.
   Tokens for all modes are derived from it.
2. **Generation:** Morphical templates deterministically produce tokens, contracts and tests for the target platform.
   The component logic is written by the project's LLM from the spec and the contract.
3. **Verification:** conformance tests built from the spec scenarios check behavior, accessibility and token binding.
   A component is done when it passes.
4. **Guardrails:** a manifest also says what must never change: `invariants` verified by scenarios, `mustNot`
   prohibitions, `rationale` and change rules (`fixed`, `extendable`, `overridable`). The generated code is a build
   output: its header and the lockfile carry hashes of the manifest it came from and of the reviewed file, and
   `verify` fails on any hand edit. Only components whose manifest or dependency interface changed are regenerated.
5. **Figma (optional):** the same context produces a component library in Figma. Designers compose layouts from it,
   and visual edits come back as a review diff of tokens. The whole flow works without Figma too.

A manifest excerpt ([`core/components/ACT-01.button.yaml`](core/components/ACT-01.button.yaml), shortened):

```yaml
id: ACT-01
name: Button
dependsOn: [PRI-12, PRI-15, FBK-08, FND-01, …]
anatomy:
  root: { role: control, composes: PRI-12 }
  spinner: { role: indicator, composes: FBK-08, a11yHidden: true }
invariants:
  - id: blocked-when-unavailable
    rule: onPress never fires while disabled or loading.
mustNot:
  - Use the platform's native disabled state while loading, it drops focus.
conformance:
  - id: loading-keeps-focus
    covers: [loading-keeps-focus, blocked-when-unavailable]
    steps:
      - { do: setProps, props: { loading: true } }
      - { expect: focused }
      - { do: keyDown, key: Enter }
      - { expect: event, name: onPress, times: 0 }
```

Specs contain no concrete numbers or colors, only token references (`"{color.intent.primary.solid.bg}"`).
Accessibility is described with an abstract vocabulary (role `button`, state `expanded`); the platform profile
translates it to the web, iOS or Android.

## Status

- **MVP (57 catalog items):** all have a spec and pass conformance tests with no debt. Phases 1 and 2 are complete and phase 3 is under way:
  **245 components** on the active targets. SwiftUI and Compose are paused since 2026-12-14 (they keep their components
  and catch up at the end of the catalog):

  | Target | Tests | Components, scenarios |
  |---|---|---|
  | React (web) | Vitest in Chromium | 245, 1747/1747 |
  | Angular 22 (web) | Vitest in Chromium (Angular unit-test builder) | 245, 1747/1747 |
  | React Native (iOS, Android) | Jest, React Native Testing Library | 245, 1011 full, 123 partial, 18 N/A, 591 untestable without a device |
  | SwiftUI (iOS 18+), paused | XCUITest on the simulator | 38, 94 full, 13 partial, the rest N/A per the iOS profile |
  | Compose (Android), paused | Robolectric on the JVM | 39, 169 full, 15 partial, 2 N/A |
  | Figma | visual scenario checks | 211 components (all with a look of their own), 231/234, 3 skipped |

- The full catalog (324 items in phases MVP to 3) is in [`CATALOG.md`](CATALOG.md).
- The reference implementations in `packages/` prove the context is sufficient. They are not published as packages.
- Version `0.x`: specs are in `draft` state and may change without notice.

## Repository layout

| Path | Contents |
|---|---|
| `core/schema/` | JSON Schema for components, behaviors, the seed and platform profiles |
| `core/components/` | component specs (`<ID>.<name>.yaml`) |
| `core/behaviors/` | headless behaviors (interaction, focus, collections, presence, …) |
| `core/platforms/` | platform profiles (capabilities, role and state mapping) |
| `core/tokens/recipes.yaml` | recipes deriving tokens from the seed |
| `brand/seed.yaml` | brand input |
| `tools/` | validator, token derivation, target generator, test runners |
| `packages/react`, `packages/angular`, `packages/swiftui`, `packages/compose`, `packages/react-native` | reference implementations and test harnesses |
| `docs/` | documentation (see below) |

## Getting started

You need Node.js 20+. Per target you also need: Chromium via Playwright (React, Angular), Xcode with an iOS simulator
(SwiftUI), JDK 17 and the Android SDK with `platforms;android-37.1` (Compose).

```bash
npm install
npm run check          # validate specs, derive tokens, generate targets, verify stamped code (before every commit)
```

| Command | What it does |
|---|---|
| `npm run validate` | validates specs: schema, references, dependencies, cycles |
| `npm run tokens` | derives tokens from the seed and checks WCAG contrast |
| `npm run generate` | tokens, contracts and tests for targets; reports stale implementations |
| `npm run stamp` / `npm run verify` | writes input and output hashes into LLM file headers and `morphical.lock.json` / fails on hand edits, unstamped or stale files |
| `npm run test:react` | web conformance tests in Chromium |
| `npm run test:swift` | iOS conformance tests (XCUITest) |
| `npm run check:swift` | Swift output type check only |
| `npm run test:compose` | Android conformance tests (Robolectric) |
| `npm run test:react-native` | React Native conformance tests (Jest, React Native Testing Library) |
| `npm run test:angular` | Angular conformance tests in Chromium (needs `npm ci --prefix packages/angular`) |
| `npm run test:angular:idioms` | the same Angular suite with non-default stack idioms |
| `npm run test:one -- <ID…>` | conformance tests of selected components on React, React Native and Angular, with a short report (`--target`) |
| `npm run notes -- <ID…>` | notes on implementing these components on React, React Native and Angular (`--target`) |
| `npm run figma:import` | review diff of visual edits from Figma (`--apply` writes them into the seed) |
| `npm run project -- export --to <dir> [ID…]` | copies manifests (with dependencies), schemas, profiles and the seed into `<dir>/morphical/` without overwriting |
| `npm run project -- check <dir>` | checks a project's local manifests: schema, dependencies, cycles, what the project changed |
| `npm run project -- generate <dir> --into <pkg>` | generates tokens, contracts and tests from the project's local manifests (`--target react`, `angular`, `react-native`, `swiftui`, `compose`) |
| `npm run project -- stamp <dir>` | writes input and output hashes into the project's component file headers and its lockfile (`--model`, `--via`) |
| `npm run project -- verify <dir>` | for CI and pre-commit: fails on generated code edited by hand, unstamped or stale |
| `npm run project -- upgrade <dir>` | compares the project's manifests with the current core: updates unchanged ones (`--apply`), proposes changes to modified ones for review |
| `npm run docs:data` | exports specs, catalog and conformance results as one JSON for the documentation website (`build/docs/`) |
| `npm run openui` | exports the component manifests to an OpenUI spec file (`build/openui/openui.yaml`, props and events only); projects use `npx morphical openui` |
| `npm run badge` | builds the "Built with Morphical" badges: hosted SVGs, every snippet as JSON and a preview (`build/badge/`); projects use `npx morphical badge` |

Generated output goes to `build/`, conformance results per target to `build/conformance/<target>.json`.

## Working with it

### Install the CLI in your project

```bash
npm i -D morphical@0.8.0          # or without installing: npx morphical@0.8.0 <command>
npx morphical catalog button                  # what Morphical offers, ● = already in your project
npx morphical export --target react ACT-01    # manifests with dependencies into morphical/, a pointer in AGENTS.md and CLAUDE.md
npx morphical check                           # local manifests and their guardrails
npx morphical generate --target react --into ui
npx morphical verify                          # in CI: no hand-edited or stale generated code
```

The package carries the manifests, schemas, platform profiles, token recipes, the catalog, the guide and the skills, so
an AI tool in your project finds new specs in `node_modules/morphical` and the CLI. Projects without Node can run
`node <checkout>/bin/morphical.mjs` the same way. Installation, every command and the everyday tasks are described in
[docs/cli.md](docs/cli.md) (also at [morphical.io/docs/cli](https://morphical.io/docs/cli/)).

### Use Morphical in your project

0. Follow the step-by-step [guide](docs/guide.md). An AI skill or plugin can walk you through it, but is not required.
1. Adjust `brand/seed.yaml` to your brand (or derive it from a UI sample) and run `npm run tokens`.
2. Pick a target. If a profile exists (`core/platforms/`), use its contracts and tests. For a new platform write
   a profile and the scenario translation. The spec schema does not change.
3. Let an LLM write the components from the spec, the contract and the guide in [`docs/targets.md`](docs/targets.md),
   in dependency order (layers from `build/graph.json`).
4. Run the conformance tests. Failures are fixed in the spec, the tokens or the harness, never by hand-editing
   generated code.
5. Keep the manifests. Generation copies each component's manifest (and those of its dependencies) into your
   project. From then on that local copy is the source of truth for your project and its AI tools: a project-specific
   change goes into the local manifest first, then into the code and the tests. The original manifest in Morphical
   is not consulted again, so your context evolves with your project while keeping the dependencies between
   components ([decision D9](docs/generation-flow.md#manifests-in-the-project-d9)). `check` guards what the manifest
   marks as fixed and its invariants ([D11–D13](docs/generation-flow.md#manifest-as-source-ai-as-compiler-d11d13)).

### Add or change a component

1. Read [`docs/component-spec.md`](docs/component-spec.md) and the sample spec `ACT-01.button.yaml`.
2. Write the spec in `core/components/` (only once all its dependencies have a spec) and run `npm run validate`.
3. `npm run generate` produces contracts and tests. An LLM writes the implementation. Stamp new files with
   their hashes (`npm run stamp -- --model <id> --via <skill>`); `npm run verify` must be clean.
4. Run the target tests. Once they pass everywhere, mark the item ☑ in `CATALOG.md`.
5. Every change updates `docs/` and [`CHANGELOG.md`](CHANGELOG.md).

## Rules

- **Generated output is never edited by hand.** Changes go through the spec or the seed and tokens; harness and
  template bugs are fixed there and the component is regenerated.
- **Specs contain no platform details.** Platform differences belong in profiles, a platform-specific mechanism
  only in `platforms.<target>` of a spec.
- **A scenario that does not apply on a platform counts as passed.** An untranslated scenario is debt and blocks
  a component from being done.
- **Figma is optional.** Nothing in the context or the tools depends on it.

## Documentation

- [`docs/guide.md`](docs/guide.md): step-by-step guide from an image, Figma or a conversation to components in your project
- [`docs/generation-flow.md`](docs/generation-flow.md): decisions D1–D10, how specs and the context are built
- [`docs/component-spec.md`](docs/component-spec.md): writing component and behavior specs, accessibility vocabulary
- [`docs/tokens.md`](docs/tokens.md): seed, recipes and token modes
- [`docs/icons.md`](docs/icons.md): the icon catalog and a project's own icons
- [`docs/targets.md`](docs/targets.md): generator contract, platform profiles, status; per platform in [`docs/targets/`](docs/targets/) (React, Angular, SwiftUI, Compose, React Native, Figma)
- [`docs/review-mvp.md`](docs/review-mvp.md): findings from the MVP spec review
- [`docs/brand.md`](docs/brand.md): using the name and the mark, the "Built with Morphical" badge
- [`docs/mcp.md`](docs/mcp.md): the MCP server for AI clients (`npx morphical mcp`, read only)

## AI guide (optional)

The process works with any AI tool or none: it is in [`docs/guide.md`](docs/guide.md) and the tools. The `skills/`
folder adds guide skills (`SKILL.md` format): `morphical` walks you from an image, a Figma file or a conversation to
verified components, `morphical-react`, `morphical-swiftui`, `morphical-compose`, `morphical-react-native` and `morphical-angular` write code for one platform,
`morphical-new-target` adds a platform. Any AI client that speaks MCP can use the read-only Morphical MCP server
(`npx morphical mcp`, [`docs/mcp.md`](docs/mcp.md)): catalog, manifests, the context for one component on one target,
`check` and `verify` as data. In Claude Code the repository is also a plugin with these skills, the MCP server and a hook
that checks your project's manifests after every edit:

```
/plugin marketplace add oskarkalas/morphical
/plugin install morphical@morphical
```

## Contributing

Contributions are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) first: every commit needs a DCO sign-off
(`git commit -s`).

## Support

Morphical is free and open source. If it saves you time, you can support its development:

[![Sponsor on GitHub](https://img.shields.io/badge/Sponsor-GitHub-ea4aaa?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/oskarkalas)

## License

Code, specs, tokens and documentation are licensed under the [Apache License 2.0](LICENSE).
The name "Morphical" and its logo are not covered by the license, see [`NOTICE`](NOTICE).
