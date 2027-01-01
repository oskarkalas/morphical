# Targets: React, Angular, SwiftUI, Compose, React Native and Figma

How the build (process B in [generation-flow.md](generation-flow.md)) produces code from tokens and specs.
All targets are **reference targets** (D6): they verify that the context is enough, and they are not released. A
project generates its own components following the same contract. Figma is optional (D7). All 34 MVP components and the
first phase 1 components pass on React, SwiftUI, Compose and React Native without debt (Status table). Angular, a
second stack on the web, shares the React DOM contract, CSS and WAI-ARIA semantics and has all 34 MVP components and
the first phase 1 components without debt.

**Paused targets.** A profile with `status: paused` (SwiftUI and Compose since 2026-12-14) stays a reference target: its
existing components are generated, stamped and tested as before, but new components are not written for it yet. The
generator lists them as *deferred*, not missing, and ☑ in the catalog counts only active targets. A change to an
existing spec does not reach a paused target either: its implementations that become stale are reported by `generate`
and `verify` as *stale (deferred)*, which does not fail `npm run check`, and are regenerated in the catch-up block. The author paused
SwiftUI and Compose so the rest of the catalog reaches React, React Native and Angular first; both catch up in a block at
the end, generated from the then-final specs. This document describes the shared contract, the platforms are in [targets/](#platforms).
The generator is in `tools/generate/`, the output in `packages/`.

## What the template does and what the LLM does (D1)

| Output | Who | Where | Commit |
|---|---|---|---|
| Tokens as CSS variables | template | `packages/react/src/generated/tokens.css` | no (gitignore) |
| Tokens as Swift constants | template | `packages/swiftui/Sources/Morphical/Generated/MorphicalTokens.swift` | no |
| Component CSS from the `visual` section | template | `packages/react/src/generated/<Name>.css` | no |
| Component contract (prop types, defaults, states, classes) | template | `packages/react/src/generated/<Name>.contract.ts` | no |
| Tests from conformance scenarios | template | `packages/react/test/conformance/<ID>.<Name>.test.tsx` | no |
| Package index | template | `packages/react/src/index.ts` | no |
| SwiftUI contract (props, states, style, slots, events) | template | `packages/swiftui/Sources/Morphical/Generated/Morphical<Name>Contract.swift` | no |
| Host registry and XCUITests | template | `packages/swiftui/Conformance/{Host,UITests}/Generated/` | no |
| SwiftUI component | LLM | `packages/swiftui/Sources/Morphical/Components/<Name>.swift` | yes |
| SwiftUI fixture | LLM | `packages/swiftui/Conformance/Host/Fixtures/<Name>Fixture.swift` | yes |
| Compose tokens, icons and contracts | template | `packages/compose/morphical/src/main/kotlin/dev/morphical/generated/` | no |
| Compose conformance tests | template | `packages/compose/morphical/src/test/kotlin/dev/morphical/conformance/generated/` | no |
| Compose component | LLM | `packages/compose/morphical/src/main/kotlin/dev/morphical/components/<Name>.kt` | yes |
| Compose fixture | LLM | `packages/compose/morphical/src/test/kotlin/dev/morphical/conformance/fixtures/<Name>Fixture.kt` | yes |
| React Native tokens, icons, contracts and index | template | `packages/react-native/src/generated/`, `packages/react-native/src/index.ts` | no |
| React Native conformance tests | template | `packages/react-native/test/conformance/` | no |
| React Native component, behaviors, fixture | LLM | `packages/react-native/src/{components,behaviors,fixtures}/` | yes |
| Angular tokens and component CSS (the same as React), contracts, index | template | `packages/angular/src/generated/`, `packages/angular/src/index.ts` | no |
| Angular conformance tests | template | `packages/angular/test/conformance/` | no |
| Angular component, behaviors, fixture | LLM | `packages/angular/src/{components,behaviors,fixtures}/` | yes |
| Component logic | LLM | `packages/react/src/components/<Name>.tsx` (+ optionally `<Name>.css`) | yes |
| Behavior hooks (BHV) shared by components | LLM | `packages/react/src/behaviors/<camelName>.ts` or `.tsx` (`usePresence`, `useControllableState`, `Portal`, `usePositioning`, …) | yes |
| Scenario fixtures | LLM | `packages/react/src/fixtures/<Name>.fixture.tsx` | yes |
| Runtime support and harness | by hand (part of the generator) | `packages/react/src/runtime.ts`, `packages/react/test/harness.tsx`, `packages/react/test/embed-ok.html` (the page Embed loads in tests), `packages/swiftui/Sources/Morphical/Support.swift`, `packages/swiftui/Conformance/` (project, host, harness), `packages/compose/` (Gradle, `Support.kt`, `conformance/Harness.kt`), `packages/react-native/src/runtime.ts`, `packages/react-native/test/harness.tsx`, `packages/angular/src/runtime.ts`, `packages/angular/test/{harness,providers}.ts` | yes |

Template output does not need to be committed, because it is recreated and always the same (`npm run generate`).
LLM output is committed: it is not deterministic and expensive to produce.

Manual edits of generated code are forbidden (D3), including the LLM part. When a component does not work, fix the spec
(or the harness or template, when the error is there) and regenerate the component.

## Input and output hash (D12)

Every LLM file starts with a header:

```
// @morphical-generated ACT-01 Button 0.2.0 inputs:3af9aecebb60810c output:8c1d0f42a7b95e13
```

`inputs` is a hash of the component's own spec, the **interface** of each direct dependency (`interfaceOf` in
`tools/generate/lib.mjs`: props or options, events, parts with role and composition, states, accessibility role, adapters,
invariants or rules) and the generator contract version (`CONTRACT_VERSION`). A change inside a dependency that is not part
of its interface (`visual`, scenarios, descriptions, `rationale`, change rules, platform hints, fixture) makes only the
dependency stale, not the components built on it. A dependency whose interface changes makes its direct dependents stale;
they change their own interface only if their manifest changes too. Dependencies without a spec (FND) are tokens, the hash
does not include them, because they reach the component only through CSS variables.

`output` is a hash of the file itself, with its own output value blanked out. It proves the file was not edited after it
was generated and reviewed (D3, D12).

All LLM files have the header: components and their CSS, behavior hooks (`src/behaviors/`, the id is a BHV) and fixtures,
SwiftUI and Compose components, behaviors and fixtures, and Figma builders.
`npm run generate` reports current implementations, stale ones (the input hash in the header of any of these files does
not match, a manifest or a dependency interface changed) and missing components. `npm run test:react` and
`npm run test:swift` run with `--strict`: a stale file is an error.

**Stamping.** A new file is written with `inputs:HASH` in the header and `npm run stamp` fills in the input hash and the
output hash. After a manifest change the affected files are regenerated as a patch (the model gets the existing file and the
manifest diff, so the diff stays minimal), reviewed and tested, then `npm run stamp -- --reviewed ID…` rewrites the version
in the header from the spec and fills in both hashes. It also covers a contract or dependency interface change that does not
change the code. `--reviewed` warns when a file outside the impact set was regenerated. It is not used without review: the
hash is the only safeguard that the implementation matches the spec. `--target react,angular` limits stamping to the
folders of these targets, so agents working on one target each do not stamp each other's unfinished files.
`--reviewed` never marks files of a paused target unless `--target` names it: their stale files stay deferred until the
catch-up block.

**Lockfile.** `stamp` records every LLM file in `morphical.lock.json` (repository or project root): ID, spec version,
input and output hash, the model (`--model` or `MORPHICAL_MODEL`) and the skill or prompt (`--via` or `MORPHICAL_VIA`)
that wrote it, the date, and the Morphical commit of the generator. The reference implementations in `packages/` are
recorded with `via: reference implementation (pre-D12)`.

**Verify.** `npm run verify` (part of `npm run check`) and `project.mjs verify <project>` fail on a file edited after
stamping, an unstamped file, a file missing from the lockfile or out of step with it, a stale file and a lockfile entry
without its file. In a project, run it in CI and in a pre-commit hook, and put the generated folders under CODEOWNERS of
whoever owns the design system.

**Inputs for the LLM** when generating a component: its spec, the dependency specs, the generated contract
(`<Name>.contract.ts`), the already generated dependency components and this document. The result must pass the tests
from conformance scenarios.

**In the project (D9)** the inputs come from the local copy of the manifests that generation transferred into the
project, not from the Morphical core. The input hash is computed the same way, only over the local set: when the project
changes the manifest of a component or its dependencies, the header shows which implementations need to be reviewed.
Transfer and checking are done by `tools/project.mjs` (section below).

## Adding many components at once

How a phase of the catalog is generated on several targets. Every check stays (full suites, mutation check, looking at the result); what
it saves is repeated reading and the same question answered on each target.

1. **Shared parts first.** Algorithms without a DOM (`src/behaviors/`, the same file in every package) are written and tested once.
2. **One target leads.** The hardest components, those with a new kind of interaction or layout, go to React first. What is unclear or
   wrong in a spec shows there, and the spec is corrected before the other targets start.
3. **Small batches.** One agent takes three or four related components, tests and stamps them and ends with a short report. The next batch
   starts with a fresh context and gets that report, not the conversation.
4. **Only the context that is needed.** The platform document, the specs of the batch and `npm run notes -- <ID>… --target <target>`.
   A new fact about one component goes to `<target>-notes.md`, a rule for every component to `<target>.md`.
5. **A fault that repeats goes to the generator.** When the second component works around the same thing in its own CSS or code, fix it in
   `tools/generate/`.
6. **Full suites once, at the end**, with nothing else running; during the work only `npm run test:one`.
   `npm run generate` rewrites the tests of every target, also with `--target`, so a suite must not run while an agent still generates.

## Manifests in the project (D9): `tools/project.mjs`

```bash
node tools/project.mjs export --to <project> [--target react,swiftui] [ID…]   # npm run project -- export …
node tools/project.mjs check <project> [--json]
node tools/project.mjs upgrade <project> [ID…] [--apply] [--accept ID…]
```

**Export** copies into `<project>/morphical/` the manifests of the given components and all their dependencies (without
IDs, all specs). It does not copy FND dependencies, the token recipes cover those.

```
<project>/morphical/
  README.md              rules for the project's people and AI tools (in English)
  manifest.json          origin of each manifest (ID, version, file hash, Morphical commit), contract version,
                         targets, export history
  origin/                read-only snapshots of the adopted manifests (guardrails D11, upgrade D13)
  upgrade/               proposals from a newer core, only after upgrade (D13)
  components/, behaviors/  manifests (same file names as in core/)
  schema/                JSON Schema (component, behavior, platform, seed)
  platforms/             _capabilities.yaml and profiles of the chosen targets (--target)
  tokens/recipes.yaml    token derivation recipes
  seed.yaml              brand seed (default from brand/seed.yaml, the project changes it)
```

- **It overwrites nothing.** A file already in the project stays, even if it has changed in Morphical in the meantime
  (listed as "kept"). A repeated export only adds new components and missing dependencies. Origin is recorded only for
  newly added manifests.
- `manifest.json` is for information only, nothing is pulled based on it (D9). The snapshot in `origin/` is written with
  each new manifest, and filled in for older exports while the core still has the same file.

**The check** (`check`) runs over the local set and the schemas from `morphical/schema/`:

- schema and file name (`<ID>.<kebab-name>.yaml`), duplicate IDs;
- dependencies: each is in the project, or `tokens/recipes.yaml` covers it (FND); missing ones are listed with the export command;
- cycles and generation order layers;
- status of each manifest by the hash in `manifest.json`: **adopted** (unchanged), **modified** (the project changed it),
  **own** (a project component);
- the input hash of each component (same computation as `inputHash`, `hashInputs` in `tools/generate/lib.mjs`, with the
  contract version from `manifest.json`) and its interface hash (`--json`). For an unchanged set it matches the core;
- invariants (rules of a behavior): each is verified by a scenario, and `covers` names only existing ones;
- **guardrails (D11)** of every modified manifest against its snapshot in `origin/`: fixed entries unchanged, extendable
  ones only extended, invariants, the scenarios that verify them, `mustNot` and `a11y` only extended. A guarded change
  needs a `deviations` entry with the path and a reason; an unused deviation and a modified manifest that keeps the
  adopted version are warnings;
- **adapters (D13):** each implementation exists and is not a generated file; the adapters in use are listed.

The check is simpler than `validate.mjs`: the project has no catalog, so it does not check phases, names against the
catalog or internal spec references (parts, props in scenarios). That remains with the validation in the core, where the manifest came from.

**The project's own components** have an ID from a category in the schema with a number 90–99 (e.g. `DAT-90`), so they
never collide with the Morphical catalog (the highest number in the catalog today is 26).

**Project tokens** are derived from the local seed (paths are relative to the folder the command runs from):

```bash
node <morphical>/tools/derive-tokens.mjs --seed morphical/seed.yaml --recipes morphical/tokens/recipes.yaml \
  --specs morphical/components --out build/morphical-tokens
```

**Generation** (`generate`) and **hash** (`stamp`) over the local set:

```bash
node tools/project.mjs generate <project> [--target react] [--into <package folder>] [--strict]
node tools/project.mjs stamp <project> [--reviewed ID…] [--model <id>] [--via <skill or prompt>]
node tools/project.mjs verify <project>
```

`generate` runs `check`, derives tokens from the project's seed into `morphical/build/tokens/`, switches the generator to
the local set (`configure` in `tools/generate/lib.mjs`: manifests, profiles, tokens, contract version from
`manifest.json`, output into the project) and runs the template part of the target. Scenario results go to
`morphical/build/conformance/`. The package folder (`--into`) is saved in `manifest.json`. Targets `react`, `swiftui`,
`compose`, `react-native` and `angular` (the `TARGETS` table in `tools/project.mjs`): on the first run, the package
configuration is copied into the package too (`package.json` and Vitest or Jest, `angular.json` and the tsconfigs,
`Package.swift` and the Xcode project, Gradle), which then belongs to the project. Generator parts (runtime support,
harness) are copied on every run.
The package layout is in the "In the project" sections of [react](targets/react.md#in-the-project-d9),
[angular](targets/angular.md#in-the-project-d9), [swiftui](targets/swiftui.md#in-the-project-d9) and
[compose](targets/compose.md#in-the-project-d9).
`stamp` fills in the hashes from the local set into the headers of the project's LLM files and writes `morphical.lock.json`
in the project root, just like `npm run stamp` in the core; `verify` checks them for all generated targets.

**Upgrade** (`upgrade`, D13) compares each adopted manifest with the current core. Manifests the project did not change are
updated together with their snapshot with `--apply`. For a changed one it writes the core version to
`morphical/upgrade/` and prints the size of the core change (origin → core); the project merges it into its copy by review,
runs `check`, and `--accept ID…` makes the core version the new origin. New core dependencies are listed with the export
command. It never overwrites a modified manifest.

Verified on a project with an export of the whole set and reference implementations of all three targets: `generate`
34/34 current on each, the generated SwiftUI and Compose contracts and tests identical to the core. Tests in the
project: React 161/161 in Chromium, Compose 161 (2 skipped N/A, 0 failures), SwiftUI 139 XCUITests (47 skipped N/A and
untestable), 0 failures after retry (see Pitfalls in [targets/swiftui.md](targets/swiftui.md#pitfalls)). A change to the
PRI-12 manifest in the project marked its implementation and all 11 dependent components as stale, a change to PRI-15
13 components on Compose; `stamp --reviewed` returned them to current.

## Platform profiles and conformance results (D8)

Each target has a profile `core/platforms/<id>.yaml` (schema `core/schema/platform.schema.json`). The `id` key is also
the `platforms.<id>` key in the spec and the value in the scenario exclusion `platforms.exclude`. A new target = a new
profile, the spec schema does not change.

| Profile | Platform | Status | Verification |
|---|---|---|---|
| `react` | web | reference | Vitest browser mode (Chromium) |
| `swiftui` | ios | reference | XCUITest (iOS simulator) |
| `compose` | android | reference | Compose UI test on the JVM (Robolectric) |
| `react-native` | mobile (iOS and Android) | reference | Jest + React Native Testing Library in Node |
| `angular` | web (a second stack, the semantics of `react`) | reference | Vitest browser mode (Chromium) through the Angular unit-test builder |
| `figma` | design | reference, optional (D7) | Plugin API, `figmaScenarios` |

A profile contains:

- **`capabilities`:** capabilities from `core/platforms/_capabilities.yaml` (`keyboard`, `pointer`, `touch`, `announcements`,
  `viewport`, `scrolling`, `geometry`, `adapters`, `fileDrop`, `filePicker`, `dragging`, `pasting`, `secondaryPointer`). For each capability, the file says which actions and expectations
  require it; `adapters` is required by a scenario's `adapters` list (SwiftUI and Compose: unsupported until block S).
  The value is `supported` (default), `unsupported` (the platform does not have it), `outOfScope` (it has it, but it is
  not tested; e.g. keyboard on iOS), and `testable: false` when the platform has it but the test tool does not (pointer in XCUITest).
- **`semantics`:** translation of abstract roles (`a11yRole`) and states (`a11yState`) from the spec to the target: web `expanded` →
  `aria-expanded`, iOS `disabled` → `isEnabled`, Android `checked` → `ToggleableState`. The value is the counterpart on
  the target (a string or a list of acceptable ones), `{ na: reason }` = the platform does not have the concept,
  `{ untestable: reason }` = it has it, the tool cannot verify it. A missing entry = untranslated; the validator reports
  it as debt for a reference target. A profile may promise only translations the target's harness can really verify
  (the harness rejects an unknown key with an error).
- **`conventions`** (optional): platform conventions that change the meaning of scenario steps. So far `pressFocus: { na: reason }`:
  on the platform, a touch or mouse press does not focus (Android in touch mode). The expectation `focused: true` on an
  element that was pressed in the same scenario (since the last keyboard or `focus` step) is then N/A with this reason.
  It applies to focus after a press and to focus returning to a previously pressed trigger after closing (Select after
  selection by press). Focus on a different element (a field in a panel after opening by press) is still verified.

- **`idioms`** (optional): stack idioms, API-shape choices a project makes so the generated code fits its own
  architecture (Angular: `hostAttributes`, `namedContent`, `controllableValues`, `selector`). Each idiom has a
  `description`, a `default`, its `options` (or `fields` for a composite value, such as the selector's `kind` and
  `prefix`) and `optionNotes`. The core profile sets only `default`; a project records `chosen` in its copy
  (`morphical/platforms/<id>.yaml`), and one component can override it in `platforms.<id>.idioms`. Resolution
  (`tools/generate/idioms.mjs`, shared by the validator, `project.mjs check` and the generators): component override →
  `chosen` → (unset: the generating AI infers it from the project's code and records `chosen`) → `default`; a composite
  idiom merges field by field. An idiom changes only the API of the generated contract, never the DOM contract or the
  scenarios: the conformance tests pass with every option, and the reference package proves it
  (`npm run test:angular:idioms`). The validator rejects `chosen` in a core profile.

**Scenario result** (`buildScenario` in `tools/generate/lib.mjs`, shared by all targets):

| Result | When | For ☑ |
|---|---|---|
| full | all steps translated and running | passed |
| partial | running, some expectation dropped out as N/A or untestable (note in the test) | passed |
| debt | running, but some expectation has no translation | **blocks** |
| N/A | exclusion `platforms.exclude`, prop in `unsupportedProps`, or the action requires a capability the platform does not have or that is out of scope | passed |
| untestable | the action requires a capability the test tool cannot handle | passed |
| untranslated | the action has no translation, or no expectation can be verified because of a missing translation | **blocks** |

An action that cannot be performed excludes the whole scenario (N/A takes precedence over the others). A scenario that
is not run appears in tests as skipped with a reason (`test.skip`, `XCTSkip`, `assumeTrue`), so it stays visible.
`npm run generate` prints counts per target and how many components are ready for ☑; details per scenario are in `build/conformance/<target>.json`.

Use the exclusion `platforms.exclude` in a scenario only for intentionally different component behavior on a target.
Common platform differences (keyboard, pointer, announcements) are handled by the profile.

## Export formats

Besides targets, the manifests can be exported to formats other tools read. An export is not a target: it has no profile,
no generated code and no conformance, and the manifests stay the source of truth.

- **OpenUI** (`tools/openui.mjs`, `npx morphical openui`, `npm run openui`): the [OpenUI specification](https://openuispec.org)
  (draft-01), one `openui.yaml` or `openui.json` with the library's components and their props. Not to be confused
  with OpenUI by Thesys (openui.com), a runtime for generative UI. Mapping: `summary` →
  `description` (with the ID and spec version), props → props (`enum` → `string` + `enum`, `integer` → `number`, `list` →
  `array` + `items`, `icon` → `string`, `node` → `node`), `events` → props of type `function` (payload in the description), required props →
  `example`. Everything else is dropped because the format has no place for it. YAML is written in 1.1 style so values
  like `off` stay strings. Details and options in [`cli.md`](cli.md#openui).

## Platforms

The procedure for each target (tokens in the platform format, component contract, behaviors, translation of scenarios
into tests, harness and pitfalls) is in separate documents:

| Target | Document | Profile | Tests |
|---|---|---|---|
| React (web) | [targets/react.md](targets/react.md) | `react` | `npm run test:react` |
| SwiftUI (iOS) | [targets/swiftui.md](targets/swiftui.md) | `swiftui` | `npm run test:swift` |
| Compose (Android) | [targets/compose.md](targets/compose.md) | `compose` | `npm run test:compose` |
| React Native (iOS and Android) | [targets/react-native.md](targets/react-native.md) | `react-native` | `npm run test:react-native` |
| Angular (web) | [targets/angular.md](targets/angular.md) | `angular` | `npm run test:angular` |
| Figma | [targets/figma.md](targets/figma.md) | `figma` | scenario check in Figma |

For work on a few components, `npm run test:one -- <ID|Name>… [--target react,react-native,angular]`
(`tools/test-one.mjs`) regenerates the template part of the chosen targets only (so runs for different targets can go
in parallel), type checks and runs only the conformance tests of those components, through each runner's JSON reporter, and prints one line per component and target, and for a failure only the test name and the first
lines of its message. It keeps the write-test-fix loop short (in time and in an LLM's context); the full suites above
still run before a commit. It also fails when the
runner reports errors outside the tests (an unhandled rejection, an error in an Angular effect).

Each platform document is also the source for the platform skill (D10). A new target = a new profile
in `core/platforms/` and a new document in `docs/targets/`.

**React Native** has all 34 MVP components (113 scenarios run, 53 untestable without a device: keyboard, focus,
typing, layout; see [targets/react-native.md](targets/react-native.md)). **Angular** (22.3, the next reference target, started 2026-12-14) is a stack on the web, not a new platform. Its profile
`angular.yaml` has `platform: web` and the same `semantics` as `react.yaml` (keep the two identical); the DOM contract
(classes, data attributes, root elements), the token CSS and the component CSS are the React ones, generated by the same
functions, and the generated tests are the React tests with the same harness API. Only the component form (standalone
components extending a generated `<Name>Contract` directive with signal inputs) and the mounting in the harness differ,
see [targets/angular.md](targets/angular.md). Morphical grew out of an Angular component library whose specs set
guardrails for AI development, so Angular is the natural proof that the context works beyond the first web stack. Session
A1 added the target and the layout and text primitives (Box, Stack, Inline, Center, Spacer, Text, VisuallyHidden); A2
brought it to 28 components with the first behaviors (Interactions, ControllableState, Presence: 118 scenarios, no debt);
A3 adds Tooltip, IconButton, CloseButton, Collapsible, Tabs and Popover with Portal, Positioning, DismissableLayer,
FocusScope and RovingFocus, then Listbox, Overlay, Alert, Dialog and Select with Typeahead, CollectionSelection and
ScrollLock: the MVP is complete on Angular. Session D4 (2026-12-22) brought the three active targets to 72 components: React 72/72 components with 380 scenarios full, Angular 72/72 with 380 full, React Native 72/72 with 231 full, 15 partial, 2 N/A and 132 untestable in Node. Session D5 (2026-12-15) brought them to 83 components: React 83/83 with 453 scenarios full, Angular 83/83 with 453 full, React Native 83/83 with 287 full, 18 partial, 2 N/A and 142 untestable in Node; the D5 Figma builders are ready and go into the library in D11 with D2–D4. Session D6 (2026-12-16) brought them to 89 components with forms, files and localization (Form, NumberInput, FileUpload, FormattedNumber, FormattedDate, LocaleProvider; behaviors FormValidation and I18n): React 89/89 with 492 scenarios full, Angular 89/89 with 492 full, React Native 89/89 with 310 full, 20 partial, 6 N/A and 152 untestable in Node; the Figma builders for NumberInput and FileUpload are a new group 8. Session D7 (2026-12-17) brought them to 97 components with menus and overlays (Menu, MenuButton, Breadcrumbs, AlertDialog, Drawer, Toast, ToastProvider, OverlayProvider), session D8 (2026-12-17) to 101 (Combobox, Accordion, ItemList, Table) and session D9 (2026-12-17) to 104 with dates (Calendar, DateField, DatePicker) and session D10 (2026-12-19) to 110 with the app frame (TopBar, SideNav, BottomNav, PageHeader, AppShell, Page). Session E1 (2026-12-21) brought them to 117 with text, progress and data (Blockquote, Mark, RelativeTime, ProgressCircle, Meter, Sparkline, Figure): React 117/117 with 704 scenarios full, Angular 117/117 with 704 full, React Native 117/117 with 437 full, 33 partial, 7 N/A and 223 untestable in Node (SkipLink is web only; AppShell's resize, scroll and keyboard scenarios need a device). Session E2 (2026-12-28) brought them to 120 with dragging, resizing and long lists (SplitView, SortableList, VirtualList and the behaviors DragDrop, Sortable, Resizable, Virtualization, InfiniteLoading): React 120/120 with 740 scenarios full, Angular 120/120 with 740 full, React Native 120/120 with 454 full, 36 partial, 7 N/A and 239 untestable in Node (real drags and scrolling need a device). Session E3 (2026-12-28) brought them to 131 with actions, results and loading (SplitButton, FAB, Toolbar, ActionBar, ConfirmButton, Snackbar, LoadingOverlay, ResultPage, InlineConfirmation, SuspenseFallback, DensityProvider and the behavior OverflowDetection): React 131/131 with 815 scenarios full, Angular 131/131 with 815 full, React Native 131 with 499 full, 38 partial, 7 N/A and 267 untestable in Node (keyboard, hover and overflow need a device). Session E4 (2026-12-28) added eight form components (PinInput, MaskedInput, PhoneInput, CurrencyInput, TagsInput, InlineEdit, ImageUpload, MultiSelect): React 139/139 with 907 scenarios full, Angular 139/139 with 907 full, React Native 139 with 551 full, 43 partial, 10 N/A and 299 untestable in Node. Session E5 (2026-12-28) brought them to 147 components with choices, previews and sheets (ChoiceCard, RangeSlider, Rating, ColorSwatch, HoverCard, ContextMenu, BottomSheet, Lightbox; the behavior Gestures without pinch): React 147/147 with 986 scenarios full, Angular 147/147 with 986 full, React Native 147/147 with 594 full, 45 partial, 14 N/A and 329 untestable in Node. Session E6 (2026-12-29) brought them to 153 components with ranges, times and months (RangeCalendar, TimeField, DateRangePicker, TimePicker, DateTimePicker, MonthPicker): React 153/153 with 1053 scenarios full, Angular 153/153 with 1053 full, React Native 153/153 with 632 full, 55 partial, 14 N/A and 348 untestable in Node. Session E7 (2026-12-29) brought them to 161 with navigation (NavigationRail, NavigationMenu, ScrollSpy, TableOfContents, LinkList, Wizard, CommandPalette, Footer): React and Angular 1115 scenarios full, React Native 665 full, 57 partial, 14 N/A and 375 untestable in Node. Session E8 (2026-12-30) brought them to 170 with text and data (Prose, CodeBlock, Markdown, AvatarGroup, Stat, Feed, Timeline, TreeView, UserCard): React 170/170 and Angular 170/170 with 1184 scenarios full, React Native 170/170 with 704 full, 67 partial, 15 N/A and 394 untestable in Node. Session E9 (2026-12-30) brought them to 173 with working with records (DataGrid, FilterBar, MasterDetail; ItemList marks the open row): React 173/173 and Angular 173/173 with 1229 scenarios full, React Native 173/173 with 723 full, 69 partial, 15 N/A and 418 untestable in Node. Session E10 (2026-12-30) brought them to 183 with charts and media (ChartContainer, ChartLegend, ChartTooltip, LineChart, AreaChart, BarChart, PieChart, Carousel, ImageGallery, Illustration): React 183/183 and Angular 183/183 with 1299 scenarios full, React Native 183/183 with 768 full, 72 partial, 16 N/A and 439 untestable in Node. Session E11 (2026-12-30) brought them to 196 with AI components and the first screen patterns (PromptInput, StreamingMessage, SuggestionChips, ResponseFeedback, Login, SignUp, ResetPassword, SettingsPage, DataTablePage, DetailPage, RecordForm, ErrorPage, DestructiveConfirmation): React 196/196 and Angular 196/196 with 1396 scenarios full, React Native 196/196 with 817 full, 87 partial, 17 N/A and 471 untestable in Node. Session F1 (2026-12-30), the first of phase 3, brought them to 209 (Abbreviation, ShareButton, DurationInput, Countdown, Embed, QRCode, Animation, Masonry, DeviceFrame, OfflineIndicator, TypingIndicator, Coachmark, FullscreenView): React 209/209 and Angular 209/209 with 1467 scenarios full, React Native 209/209 with 861 full, 93 partial, 17 N/A and 492 untestable in Node. Session F2 (2026-12-31) brought them to 220 (LinkButton, Hero, FeatureGrid, Testimonial, LogoCloud, CTASection, FAQ, NewsletterSignup, Price, QuantityStepper, AnnouncementBar, and Accordion 0.2.0): React 220/220 and Angular 220/220 with 1527 scenarios full, React Native 220/220 with 896 full, 101 partial, 17 N/A and 509 untestable in Node.Session F3 (2026-12-31) brought them to 229 (TreeSelect, Cascader, TransferList, TimeZoneSelect, PricingTable, ProductCard, CartItem, CookieConsent, MiniCart, and TreeView 0.2.0): React 229/229 and Angular 229/229 with 1597 scenarios full, React Native 229/229 with 938 full, 106 partial, 17 N/A and 532 untestable in Node. Sessions F4 to F6 (2027-01-01) brought them to 258, among them the components of conversations and of AI answers (MessageList, Composer, CommentThread, Citation, ToolCallView): React 258/258 and Angular 258/258 with 1820 scenarios full, React Native 258/258 with 1057 full, 133 partial, 18 N/A and 608 untestable in Node. The Figma library was rebuilt from scratch in a new file in D11 and covers every component with a look of its own (groups 1–61, 224 components). SwiftUI and Compose are paused at 39 components (44 deferred to the S block, plus Listbox, Select, Tabs and the collection behavior stale after the list prop type); the table below lists their deferred rows as such. Still open: whether the web profile splits into a platform (web semantics, shared by React and
Angular) and stacks, instead of two profiles with the same semantics.

## Status

Scenarios run out of those applicable on the target (counts from `build/conformance/<target>.json`, D8). ✓ = ready for ☑ (no debt),
◐ = some scenario has an untranslated expectation. N/A and untestable count as passed for ☑.

| Component | React | Angular | SwiftUI | Compose | React Native | Figma |
|---|---|---|---|---|---|---|
| PRI-12 Pressable | ✓ 7/7 | ✓ 7/7 | ✓ 1/7 (3 N/A, 3 untest.) | ✓ 7/7 | ✓ 4/7 (3 untest.) | – (no appearance) |
| PRI-15 Icon | ✓ 6/6 | ✓ 6/6 | ✓ 3/6 (2 N/A, 1 untest.) | ✓ 4/6 (2 N/A) | ✓ 6/6 | ✓ 2/2 |
| FBK-08 Spinner | ✓ 3/3 | ✓ 3/3 | ✓ 2/3 (1 N/A) | ✓ 3/3 | ✓ 2/3 (1 untest.) | ✓ 1/1 |
| ACT-01 Button | ✓ 7/7 | ✓ 7/7 | ✓ 3/7 (4 N/A) | ✓ 7/7 (1 partial) | ✓ 3/7 (4 untest.) | ✓ 1/1 (216 variants) |
| PRI-01 Box | ✓ 5/5 | ✓ 5/5 | ✓ 4/5 (1 N/A) | ✓ 5/5 | ✓ 4/5 (1 untest.) | – (auto layout) |
| PRI-02 Stack | ✓ 3/3 | ✓ 3/3 | ✓ 3/3 | ✓ 3/3 | ✓ 3/3 | – (auto layout) |
| PRI-03 Inline | ✓ 2/2 | ✓ 2/2 | ✓ 2/2 | ✓ 2/2 | ✓ 2/2 | – (auto layout) |
| PRI-07 Divider | ✓ 4/4 | ✓ 4/4 | ✓ 3/4 (1 partial, 1 untest.) | ✓ 3/4 (1 N/A) | ✓ 4/4 (1 partial) | ✓ 2/2 |
| PRI-10 Surface | ✓ 4/4 | ✓ 4/4 | ✓ 4/4 | ✓ 4/4 | ✓ 4/4 | ✓ 2/2 (`padding` outside Figma) |
| PRI-13 Slot | ✓ 2/2 | ✓ 2/2 | modifier, no scenarios | ✓ 2/2 (1 partial) | ✓ 2/2 | – (no appearance) |
| PRI-14 VisuallyHidden | ✓ 3/3 | ✓ 3/3 | ✓ 1/3 (2 N/A) | ✓ 3/3 | ✓ 1/3 (2 untest.) | – (no appearance) |
| TYP-01 Text | ✓ 4/4 | ✓ 4/4 | ✓ 3/4 (1 N/A) | ✓ 4/4 | ✓ 3/4 (1 untest.) | – (text styles) |
| TYP-02 Heading | ✓ 4/4 | ✓ 4/4 | ✓ 4/4 (2 partial) | ✓ 4/4 (2 partial) | ✓ 4/4 (2 partial) | – (text styles) |
| TYP-04 Label | ✓ 4/4 | ✓ 4/4 | ✓ 1/4 (3 N/A) | ✓ 4/4 | ✓ 3/4 (1 untest.) | ✓ 1/1 |
| TYP-05 Link | ✓ 6/6 | ✓ 6/6 | ✓ 3/6 (3 N/A) | ✓ 6/6 (1 partial) | ✓ 4/6 (2 untest.) | ✓ 1/1 |
| FRM-03 HelperText | ✓ 3/3 | ✓ 3/3 | ✓ 2/3 (1 N/A) | ✓ 3/3 | ✓ 2/3 (1 untest.) | ✓ 2/2 |
| FRM-04 ErrorMessage | ✓ 3/3 | ✓ 3/3 | ✓ 1/3 (1 N/A, 1 untest.) | ✓ 3/3 | ✓ 2/3 (1 untest.) | ✓ 1/1 |
| SEL-01 Checkbox | ✓ 6/6 | ✓ 6/6 | ✓ 4/6 (2 N/A) | ✓ 6/6 | ✓ 4/6 (2 untest.) | ✓ 1/1 |
| PRI-17 Transition | ✓ 3/3 | ✓ 3/3 | ✓ 3/3 | ✓ 3/3 | ✓ 3/3 | – (no appearance) |
| OVL-06 Overlay | ✓ 3/3 | ✓ 3/3 | ✓ 2/3 (1 N/A) | ✓ 3/3 | ✓ 2/3 (1 untest.) | ✓ 1/1 |
| DAT-14 Collapsible | ✓ 5/5 | ✓ 5/5 | ✓ 3/5 (2 partial, 2 N/A) | ✓ 5/5 (1 partial) | ✓ 4/5 (1 partial, 1 untest.) | ✓ no scenarios |
| DAT-06 Card | ✓ 6/6 | ✓ 6/6 | ✓ 4/6 (1 partial, 2 N/A) | ✓ 6/6 (1 partial) | ✓ 4/6 (1 partial, 2 untest.) | ✓ 1/1 |
| FRM-02 FormField | ✓ 6/6 | ✓ 6/6 | ✓ 4/6 (1 partial, 2 N/A) | ✓ 5/6 (1 N/A) | ✓ 4/6 (1 partial, 1 N/A, 1 untest.) | ✓ 1/1 |
| FRM-06 TextField | ✓ 7/7 | ✓ 7/7 | ✓ 3/7 (4 N/A) | ✓ 7/7 (1 partial) | ✓ 3/7 (4 untest.) | ✓ 2/2 |
| NAV-05 Tabs | ✓ 9/9 | ✓ 9/9 | ✓ 4/9 (1 partial, 5 N/A) | ✓ 9/9 (2 partial) | ✓ 5/9 (4 untest.) | ✓ 1/1 (Tab + Tabs) |
| SEL-08 Listbox | ✓ 9/9 | ✓ 9/9 | ✓ 6/8 (1 partial, 2 N/A) | ✓ 8/8 (1 partial) | ✓ 7/9 (1 partial, 2 untest.) | ✓ 1/1 (Option + Listbox) |
| SYS-01 ThemeProvider | ✓ 3/3 | ✓ 3/3 | ✓ 2/3 (1 N/A) | ✓ 3/3 | ✓ 2/3 (1 untest.) | – (variable modes) |
| OVL-02 Tooltip | ✓ 7/7 | ✓ 7/7 | ✓ 1/7 (5 N/A, 1 untest.) | ✓ 7/7 (1 partial) | ✓ 3/7 (4 untest.) | ✓ 1/1 |
| ACT-02 IconButton | ✓ 5/5 | ✓ 5/5 | ✓ 3/5 (2 N/A) | ✓ 5/5 (1 partial) | ✓ 3/5 (2 untest.) | ✓ 1/1 |
| ACT-09 CloseButton | ✓ 4/4 | ✓ 4/4 | ✓ 4/4 | ✓ 4/4 | ✓ 4/4 | ✓ 1/1 |
| FBK-01 Alert | ✓ 4/4 | ✓ 4/4 | ✓ 3/4 (1 partial, 1 untest.) | ✓ 4/4 | ✓ 4/4 | ✓ 1/1 |
| OVL-01 Popover | ✓ 8/8 | ✓ 8/8 | ✓ 5/8 (1 partial, 3 N/A) | ✓ 8/8 | ✓ 5/8 (1 partial, 3 untest.) | ✓ 1/1 |
| OVL-07 Dialog | ✓ 8/8 | ✓ 8/8 | ✓ 1/8 (1 partial, 7 N/A) | ✓ 8/8 (1 partial) | ✓ 3/8 (1 partial, 5 untest.) | ✓ 1/1 |
| SEL-05 Select | ✓ 7/7 | ✓ 7/7 | ✓ 2/7 (1 partial, 5 N/A) | ✓ 7/7 (1 partial) | ✓ 3/7 (1 partial, 4 untest.) | ✓ 1/1 |
| PRI-05 Center | ✓ 5/5 | ✓ 5/5 | ✓ 4/5 (1 N/A) | ✓ 5/5 | ✓ 4/5 (1 untest.) | – (auto layout) |
| PRI-06 Spacer | ✓ 3/3 | ✓ 3/3 | ✓ 1/3 (1 N/A, 1 untest.) | ✓ 3/3 | ✓ 2/3 (1 untest.) | – (auto layout) |
| TYP-03 Paragraph | ✓ 4/4 | ✓ 4/4 | ✓ 3/4 (1 N/A) | ✓ 4/4 | ✓ 3/4 (1 untest.) | – (text styles) |
| TYP-06 Code | ✓ 3/3 | ✓ 3/3 | ✓ 2/3 (1 N/A) | ✓ 3/3 | ✓ 2/3 (1 untest.) | ✓ 1/1 |
| TYP-07 Kbd | ✓ 4/4 | ✓ 4/4 | ✓ 3/4 (1 N/A) | ✓ 4/4 | ✓ 3/4 (1 untest.) | ✓ 1/1 |
| PRI-09 Container | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 3/5 (2 untest.) | – (auto layout) |
| PRI-04 Grid | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 1/4 (3 untest.) | – (auto layout) |
| LAY-06 Sticky | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 2/4 (2 untest.) | – (no appearance) |
| TYP-09 List | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 untest.) | ✓ 1/1 |
| TYP-11 Truncate | ✓ 3/3 | ✓ 3/3 | deferred (paused) | deferred (paused) | ✓ 2/3 (1 untest.) | – (text layer) |
| DAT-08 DescriptionList | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 1/4 (3 untest.) | ✓ 1/1 |
| DAT-03 Badge | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 untest.) | ✓ 1/1 |
| FBK-14 StatusIndicator | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 3/4 (1 untest.) | ✓ 1/1 |
| FBK-05 ProgressBar | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 untest.) | ✓ 0/1 (1 skipped: `value` is a preview value) |
| FBK-09 Skeleton | ✓ 3/3 | ✓ 3/3 | deferred (paused) | deferred (paused) | ✓ 2/3 (1 untest.) | ✓ 2/2 |
| MED-12 Logo | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 untest.) | ✓ 1/1 |
| PRI-08 AspectRatio | ✓ 3/3 | ✓ 3/3 | deferred (paused) | deferred (paused) | ✓ 1/3 (2 untest.) | – (auto layout) |
| PRI-16 Image | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 8/9 (1 partial, 1 untest.) | ✓ 1/1 |
| DAT-01 Avatar | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 8/9 (1 partial, 1 untest.) | ✓ 2/2 |
| ACT-03 ButtonGroup | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 2/5 (3 untest.) | ✓ 1/1 |
| ACT-04 ToggleButton | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 5/7 (2 untest.) | ✓ 2/2 |
| SEL-04 Switch | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 6/8 (2 untest.) | ✓ 2/2 |
| SEL-11 FilterChip | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 5/7 (2 untest.) | ✓ 2/2 |
| DAT-04 Tag | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 3/4 (1 untest.) | ✓ 2/2 |
| FRM-05 Fieldset | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 4/6 (2 untest.) | ✓ 1/1 |
| FRM-08 TextArea | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 3/9 (6 untest.) | ✓ 2/2 |
| SEL-06 NativeSelect | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 3/5 (1 partial, 1 N/A, 1 untest.) | ✓ 1/1 |
| SEL-02 CheckboxGroup | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 6/8 (1 partial, 2 untest.) | ✓ 2/2 |
| SEL-03 RadioGroup | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 6/10 (4 untest.) | ✓ 1/1 (Radio + RadioGroup) |
| ACT-05 ToggleGroup | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 6/9 (3 untest.) | ✓ 1/1 |
| SEL-10 SegmentedControl | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 untest.) | ✓ 1/1 (Segment + SegmentedControl) |
| FRM-07 InputGroup | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 2/6 (4 untest.) | ✓ 1/1 |
| FRM-09 PasswordInput | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 6/8 (2 untest.) | ✓ 2/2 |
| FRM-11 SearchInput | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 4/7 (1 partial, 3 untest.) | ✓ 1/1 |
| SEL-13 Slider | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 2/7 (5 untest.) | ✓ 1/1 |
| DAT-05 RemovableChip | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 3/6 (3 untest.) | ✓ 1/1 |
| PRI-11 ScrollArea | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 1/4 (3 untest.) | – (no appearance) |
| PRI-18 Show | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 0/4 (4 untest.) | – (no appearance) |
| ACT-10 CopyButton | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 6/8 (2 untest.) | ✓ 1/1 |
| FBK-02 Banner | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 5/5 | ✓ 1/1 |
| FBK-11 EmptyState | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 7/7 (1 partial) | ✓ 3/3 |
| FBK-12 ErrorState | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 6/7 (1 partial, 1 untest.) | ✓ 1/1 |
| SYS-03 ErrorBoundary | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 6/6 | – (no appearance) |
| NAV-16 SkipLink | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | – (web only) | ✓ 1/1 |
| NAV-18 BackButton | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 untest.) | ✓ 1/1 |
| NAV-10 NavItem | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 6/9 (3 untest.) | ✓ 2/2 |
| NAV-08 Stepper | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 5/6 (1 untest.) | ✓ 2/2 |
| NAV-07 Pagination | ✓ 11/11 | ✓ 11/11 | deferred (paused) | deferred (paused) | ✓ 10/11 (1 untest.) | ✓ 1/1 |
| LAY-03 Section | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 partial, 1 untest.) | ✓ 1/1 |
| TYP-13 FormattedNumber | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 6/6 | – (text layer) |
| TYP-14 FormattedDate | ✓ 3/3 | ✓ 3/3 | deferred (paused) | deferred (paused) | ✓ 3/3 | – (text layer) |
| SYS-02 LocaleProvider | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 3/4 (1 untest.) | – (no appearance) |
| FRM-01 Form | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 4/7 (2 partial, 3 untest.) | – (composed in layouts) |
| FRM-10 NumberInput | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 3/9 (6 untest.) | ✓ 1/1 |
| FRM-22 FileUpload | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 6/10 (4 N/A) | ✓ 1/1 |
| OVL-04 Menu | ✓ 20/20 | ✓ 20/20 | deferred (paused) | deferred (paused) | ✓ 11/20 (3 partial, 9 untest.) | ✓ 1/1 (MenuItem + Menu) |
| ACT-07 MenuButton | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 5/6 (2 partial, 1 untest.) | ✓ 1/1 |
| NAV-06 Breadcrumbs | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 6/6 | ✓ 1/1 |
| OVL-08 AlertDialog | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 5/8 (1 partial, 3 untest.) | ✓ 1/1 |
| OVL-09 Drawer | ✓ 11/11 | ✓ 11/11 | deferred (paused) | deferred (paused) | ✓ 3/11 (1 partial, 8 untest.) | ✓ 1/1 |
| FBK-03 Toast | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 7/9 (2 untest.) | ✓ 1/1 |
| SYS-05 ToastProvider | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 4/6 (2 untest.) | – (frame of Toast instances) |
| SYS-06 OverlayProvider | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 3/4 (1 untest.) | – (no appearance) |
| SEL-09 Combobox | ✓ 12/12 | ✓ 12/12 | deferred (paused) | deferred (paused) | ✓ 5/12 (7 untest.) | ✓ 1/1 |
| DAT-13 Accordion 0.2 | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 8/10 (2 partial, 2 untest.) | ✓ 1/1 |
| DAT-07 ItemList | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 8/9 (1 untest.) | ✓ 1/1 (ListItem + ItemList) |
| DAT-15 Table | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 6/8 (2 untest.) | ✓ 1/1 |
| DTM-01 Calendar | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 7/9 (2 untest.) | ✓ 1/1 (Day + Calendar) |
| DTM-03 DateField | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 3/8 (2 partial, 5 untest.) | ✓ 1/1 |
| DTM-05 DatePicker | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 6/7 (2 partial, 1 untest.) | ✓ 1/1 |
| NAV-01 TopBar | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 4/6 (2 untest.) | ✓ 1/1 |
| NAV-02 SideNav | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 7/8 (1 untest.) | ✓ 1/1 |
| NAV-04 BottomNav | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 5/7 (2 untest.) | ✓ 1/1 (Item set + BottomNav) |
| NAV-20 PageHeader | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 2/7 (1 partial, 5 untest.) | ✓ 1/1 |
| LAY-01 AppShell | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 1/10 (1 N/A, 8 untest.) | ✓ 1/1 (wide + narrow) |
| LAY-02 Page | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 1/4 (3 untest.) | ✓ 1/1 |
| TYP-08 Blockquote | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 untest.) | ✓ 1/1 |
| TYP-10 Mark | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 6/7 (1 untest.) | ✓ 1/1 |
| TYP-15 RelativeTime | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 5/6 (1 untest.) | – (text layer) |
| FBK-06 ProgressCircle | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 3/4 (1 untest.) | ✓ 1/1 |
| FBK-07 Meter | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 8/9 (1 untest.) | ✓ 1/1 |
| VIZ-08 Sparkline | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 7/8 (1 untest.) | ✓ 1/2 (1 skipped: `fullWidth` is a style only) |
| MED-10 Figure | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 4/6 (2 untest.) | ✓ 1/1 |
| LAY-04 SplitView | ✓ 11/11 | ✓ 11/11 | deferred (paused) | deferred (paused) | ✓ 5/11 (1 partial, 6 untest.) | ✓ 1/1 |
| DAT-21 SortableList | ✓ 14/14 | ✓ 14/14 | deferred (paused) | deferred (paused) | ✓ 8/14 (1 partial, 6 untest.) | ✓ 1/1 (Item set + SortableList) |
| DAT-20 VirtualList | ✓ 11/11 | ✓ 11/11 | deferred (paused) | deferred (paused) | ✓ 7/11 (1 partial, 4 untest.) | ✓ 1/1 (Footer set + VirtualList) |
| ACT-06 SplitButton | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 6/8 (1 partial, 2 untest.) | ✓ 1/1 |
| ACT-08 FAB | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 4/7 (3 untest.) | ✓ 1/1 |
| ACT-11 Toolbar | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 5/9 (4 untest.) | ✓ 1/1 |
| ACT-12 ActionBar | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 4/7 (3 untest.) | ✓ 1/1 |
| ACT-14 ConfirmButton | ✓ 11/11 | ✓ 11/11 | deferred (paused) | deferred (paused) | ✓ 6/11 (5 untest.) | ✓ 1/1 |
| FBK-04 Snackbar | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 3/5 (2 untest.) | ✓ 1/1 |
| FBK-10 LoadingOverlay | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 1/6 (5 untest.) | ✓ 1/1 |
| FBK-13 ResultPage | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 7/9 (1 partial, 2 untest.) | ✓ 2/2 |
| FBK-17 InlineConfirmation | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 untest.) | ✓ 1/1 |
| SYS-04 SuspenseFallback | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 5/5 | ✓ 1/1 |
| SYS-08 DensityProvider | ✓ 3/3 | ✓ 3/3 | deferred (paused) | deferred (paused) | ✓ 2/3 (1 untest.) | – (no appearance) |
| FRM-12 PinInput | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 6/10 (4 untest.) | ✓ 2/2 |
| FRM-13 MaskedInput | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 5/10 (5 untest.) | ✓ 1/1 |
| FRM-14 PhoneInput | ✓ 13/13 | ✓ 13/13 | deferred (paused) | deferred (paused) | ✓ 9/13 (4 untest.) | ✓ 1/1 |
| FRM-15 CurrencyInput | ✓ 11/11 | ✓ 11/11 | deferred (paused) | deferred (paused) | ✓ 5/11 (6 untest.) | ✓ 1/1 |
| FRM-16 TagsInput | ✓ 11/11 | ✓ 11/11 | deferred (paused) | deferred (paused) | ✓ 7/11 (4 untest.) | ✓ 1/1 |
| FRM-18 InlineEdit | ✓ 15/15 | ✓ 15/15 | deferred (paused) | deferred (paused) | ✓ 10/15 (3 partial, 5 untest.) | ✓ 1/1 |
| FRM-23 ImageUpload | ✓ 12/12 | ✓ 12/12 | deferred (paused) | deferred (paused) | ✓ 9/12 (1 partial, 3 N/A) | ✓ 2/2 |
| SEL-07 MultiSelect | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 6/10 (1 partial, 4 untest.) | ✓ 1/1 |
| SEL-12 ChoiceCard | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 7/9 (2 untest.) | ✓ 1/1 |
| SEL-14 RangeSlider | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 3/10 (7 untest.) | ✓ 1/1 |
| SEL-15 Rating | ✓ 11/11 | ✓ 11/11 | deferred (paused) | deferred (paused) | ✓ 8/11 (3 untest.) | ✓ 1/1 |
| SEL-19 ColorSwatch | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 7/8 (1 untest.) | ✓ 1/1 |
| OVL-03 HoverCard | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 6/9 (3 untest.) | ✓ 1/1 |
| OVL-05 ContextMenu | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 4/9 (4 N/A, 1 untest.) | ✓ (look checked by eye, no scenario) |
| OVL-10 BottomSheet | ✓ 13/13 | ✓ 13/13 | deferred (paused) | deferred (paused) | ✓ 5/13 (1 partial, 8 untest.) | ✓ 1/1 |
| OVL-11 Lightbox | ✓ 11/11 | ✓ 11/11 | deferred (paused) | deferred (paused) | ✓ 6/11 (1 partial, 5 untest.) | ✓ 1/1 |
| DTM-02 RangeCalendar | ✓ 14/14 | ✓ 14/14 | deferred (paused) | deferred (paused) | ✓ 11/14 (1 partial, 3 untest.) | ✓ 1/1 (RangeDay + RangeCalendar) |
| DTM-04 TimeField | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 4/10 (2 partial, 6 untest.) | ✓ 1/1 |
| DTM-06 DateRangePicker | ✓ 13/13 | ✓ 13/13 | deferred (paused) | deferred (paused) | ✓ 8/13 (4 partial, 5 untest.) | ✓ 1/1 |
| DTM-07 TimePicker | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 7/8 (3 partial, 1 untest.) | ✓ 1/1 |
| DTM-08 DateTimePicker | ✓ 11/11 | ✓ 11/11 | deferred (paused) | deferred (paused) | ✓ 9/11 (2 untest.) | ✓ 1/1 |
| DTM-09 MonthPicker | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 7/8 (1 untest.) | ✓ 1/1 (MonthPickerCell + MonthPicker) |
| LAY-08 Footer | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 3/6 (3 untest.) | ✓ 1/1 |
| NAV-03 NavigationRail | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 6/9 (3 untest.) | ✓ 1/1 (NavigationRail Item + NavigationRail) |
| NAV-09 Wizard | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 7/10 (2 partial, 3 untest.) | ✓ 1/1 |
| NAV-11 NavigationMenu | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 8/10 (2 untest.) | ✓ 1/1 (Button, Link + NavigationMenu) |
| NAV-14 TableOfContents | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 3/6 (3 untest.) | ✓ 1/1 (TableOfContents Link + TableOfContents) |
| NAV-15 ScrollSpy | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 0/4 (4 untest.) | no look |
| NAV-17 CommandPalette | ✓ 11/11 | ✓ 11/11 | deferred (paused) | deferred (paused) | ✓ 3/11 (8 untest.) | ✓ 1/1 (Command + CommandPalette) |
| NAV-19 LinkList | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 5/6 (1 untest.) | ✓ 1/1 |
| TYP-12 Prose | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 2/4 (2 untest.) | ✓ 1/1 |
| TYP-17 Markdown | ✓ 13/13 | ✓ 13/13 | deferred (paused) | deferred (paused) | ✓ 11/13 (1 partial, 1 N/A, 1 untest.) | no look |
| DAT-02 AvatarGroup | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 2/6 (1 partial, 4 untest.) | ✓ 1/1 |
| DAT-09 Stat | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 7/7 (1 partial) | ✓ 1/1 |
| DAT-10 Feed | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 3/5 (1 partial, 2 untest.) | ✓ 1/1 |
| DAT-11 Timeline | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 5/6 (1 partial, 1 untest.) | ✓ 1/1 (Timeline Item + Timeline) |
| DAT-12 TreeView | ✓ 15/15 | ✓ 15/15 | deferred (paused) | deferred (paused) | ✓ 11/15 (3 partial, 4 untest.) | ✓ 1/1 (TreeView Item + TreeView) |
| DAT-17 CodeBlock | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 8/10 (1 partial, 2 untest.) | ✓ 1/1 |
| COM-08 UserCard | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 4/7 (1 partial, 3 untest.) | ✓ 1/1 |
| DAT-16 DataGrid | ✓ 25/25 | ✓ 25/25 | deferred (paused) | deferred (paused) | ✓ 11/25 (2 partial, 14 untest.) | ✓ 1/1 |
| DAT-24 FilterBar | ✓ 11/11 | ✓ 11/11 | deferred (paused) | deferred (paused) | ✓ 8/11 (3 untest.) | ✓ 1/1 |
| LAY-05 MasterDetail | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 1/8 (7 untest.) | ✓ 1/1 |
| VIZ-01 ChartContainer | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 7/10 (3 untest.) | ✓ 1/1 |
| VIZ-02 LineChart | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 3/4 (1 untest.) | ✓ 1/1 |
| VIZ-03 AreaChart | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 2/4 (1 partial, 2 untest.) | ✓ 1/1 |
| VIZ-04 BarChart | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 1/6 (5 untest.) | ✓ 1/1 |
| VIZ-05 PieChart | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 partial, 1 untest.) | ✓ 1/1 |
| VIZ-09 ChartLegend | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 6/7 (1 untest.) | ✓ 1/1 |
| VIZ-10 ChartTooltip | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 4/6 (1 partial, 1 N/A, 1 untest.) | ✓ 1/1 |
| MED-03 Carousel | ✓ 15/15 | ✓ 15/15 | deferred (paused) | deferred (paused) | ✓ 11/15 (4 untest.) | ✓ 1/1 |
| MED-04 ImageGallery | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 4/6 (2 untest.) | ✓ 1/1 |
| MED-08 Illustration | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 6/7 (1 untest.) | ✓ 1/1 |
| AIX-01 PromptInput | ✓ 13/13 | ✓ 13/13 | deferred (paused) | deferred (paused) | ✓ 6/13 (2 partial, 1 N/A, 6 untest.) | ✓ 1/1 |
| AIX-02 StreamingMessage | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 6/7 (1 untest.) | ✓ 1/1 |
| AIX-03 SuggestionChips | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 4/7 (3 untest.) | ✓ 1/1 |
| AIX-07 ResponseFeedback | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 7/7 (1 partial) | ✓ 1/1 |
| PAT-01 Login | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 4/8 (2 partial, 4 untest.) | ✓ 1/1 |
| PAT-02 SignUp | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 3/6 (1 partial, 3 untest.) | ✓ 1/1 |
| PAT-03 ResetPassword | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 4/8 (1 partial, 4 untest.) | ✓ 1/1 |
| PAT-05 SettingsPage | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 7/9 (2 partial, 2 untest.) | ✓ 1/1 |
| PAT-07 DataTablePage | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 5/6 (1 partial, 1 untest.) | ✓ 1/1 |
| PAT-08 DetailPage | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 4/6 (1 partial, 2 untest.) | ✓ 1/1 |
| PAT-09 RecordForm | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 6/8 (1 partial, 2 untest.) | ✓ 1/1 |
| PAT-14 ErrorPage | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 5/5 (1 partial) | ✓ 1/1 |
| PAT-20 DestructiveConfirmation | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 3/7 (2 partial, 4 untest.) | ✓ 1/1 |
| TYP-16 Abbreviation | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 4/6 (2 untest.) | ✓ 1/1 |
| ACT-13 ShareButton | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 6/6 (1 partial) | ✓ 1/1 |
| DTM-10 DurationInput | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 3/10 (1 partial, 7 untest.) | ✓ 1/1 |
| DTM-13 Countdown | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 5/5 | – (a text) |
| MED-05 Embed | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 4/4 (2 partial) | ✓ 1/1 |
| MED-06 QRCode | ✓ 3/3 | ✓ 3/3 | deferred (paused) | deferred (paused) | ✓ 2/3 (1 untest.) | ✓ 1/1 |
| MED-09 Animation | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 6/6 | ✓ 1/1 |
| LAY-07 Masonry | ✓ 3/3 | ✓ 3/3 | deferred (paused) | deferred (paused) | ✓ 1/3 (2 untest.) | – (only a layout) |
| LAY-10 DeviceFrame | ✓ 3/3 | ✓ 3/3 | deferred (paused) | deferred (paused) | ✓ 1/3 (2 untest.) | ✓ 1/1 |
| FBK-16 OfflineIndicator | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 6/6 | ✓ 1/1 |
| COM-04 TypingIndicator | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 untest.) | ✓ 1/1 |
| OVL-13 Coachmark | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 4/7 (1 partial, 3 untest.) | ✓ 1/1 |
| OVL-14 FullscreenView | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 4/7 (1 partial, 3 untest.) | ✓ 1/1 |
| ACT-15 LinkButton | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 4/6 (2 untest.) | ✓ 1/1 |
| MKT-01 Hero | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 2/5 (1 partial, 3 untest.) | ✓ 1/1 |
| MKT-02 FeatureGrid | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 3/5 (1 partial, 2 untest.) | ✓ 1/1 |
| MKT-04 Testimonial | ✓ 3/3 | ✓ 3/3 | deferred (paused) | deferred (paused) | ✓ 3/3 (1 partial) | ✓ 1/1 |
| MKT-05 LogoCloud | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 4/6 (2 untest.) | ✓ 1/1 |
| MKT-06 CTASection | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 4/4 (1 partial) | ✓ 3/3 |
| MKT-07 FAQ | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 4/4 (1 partial) | ✓ 1/1 |
| MKT-08 NewsletterSignup | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 4/8 (2 partial, 4 untest.) | ✓ 1/1 |
| MKT-10 Price | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 6/6 (1 partial) | ✓ 1/1 |
| MKT-11 QuantityStepper | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 5/8 (3 untest.) | ✓ 1/1 |
| MKT-14 AnnouncementBar | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 3/4 (1 untest.) | ✓ 2/2 |
| SEL-16 TreeSelect | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 6/9 (1 partial, 3 untest.) | ✓ 1/1 |
| SEL-17 Cascader | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 2/10 (8 untest.) | ✓ 1/1 |
| SEL-18 TransferList | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 7/9 (2 partial, 2 untest.) | ✓ 1/1 |
| DTM-11 TimeZoneSelect | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 5/7 (1 partial, 2 untest.) | – (composed of Combobox) |
| MKT-03 PricingTable | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 7/8 (1 partial, 1 untest.) | ✓ 1/1 (PricingTable Plan + PricingTable) |
| MKT-09 ProductCard | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 untest.) | ✓ 1/1 |
| MKT-12 CartItem | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 6/7 (1 untest.) | ✓ 1/1 |
| MKT-13 CookieConsent | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 5/8 (3 untest.) | ✓ 1/1 |
| MKT-15 MiniCart | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 4/6 (2 untest.) | ✓ 1/1 |
| SEL-20 ColorPicker | ✓ 12/12 | ✓ 12/12 | deferred (paused) | deferred (paused) | ✓ 6/12 (6 untest.) | ✓ 1/1 (ColorPicker + ColorPicker Open) |
| SEL-21 EmojiPicker | ✓ 12/12 | ✓ 12/12 | deferred (paused) | deferred (paused) | ✓ 7/12 (1 partial, 5 untest.) | ✓ 1/1 (EmojiPicker Cell + EmojiPicker) |
| SEL-22 IconPicker | ✓ 11/11 | ✓ 11/11 | deferred (paused) | deferred (paused) | ✓ 6/11 (2 partial, 5 untest.) | ✓ 1/1 (IconPicker + IconPicker Open) |
| FRM-17 MentionInput | ✓ 11/11 | ✓ 11/11 | deferred (paused) | deferred (paused) | ✓ 1/11 (10 untest.) | ✓ 1/1 (MentionInput + MentionInput Open) |
| FRM-24 SignaturePad | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 7/10 (3 untest.) | ✓ 1/1 (SignaturePad + SignaturePad Typed) |
| FRM-25 AddressInput | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 6/10 (2 partial, 1 N/A, 3 untest.) | ✓ 1/1 |
| MED-11 ImageCropper | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 3/8 (5 untest.) | ✓ 1/1 |
| NAV-12 MegaMenu | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 5/8 (3 untest.) | ✓ 1/1 (MegaMenu Link + MegaMenu) |
| NAV-13 Menubar | ✓ 10/10 | ✓ 10/10 | deferred (paused) | deferred (paused) | ✓ 6/10 (4 untest.) | ✓ 1/1 (Menubar Entry + Menubar) |
| OVL-12 Tour | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 7/8 (2 partial, 1 untest.) | ✓ 1/1 (Tour + Tour Example) |
| FBK-15 NotificationCenter | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 7/7 (3 partial) | ✓ 1/1 (NotificationCenter Item + NotificationCenter) |
| DAT-18 DiffViewer | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 5/7 (2 partial, 2 untest.) | ✓ 1/1 |
| DAT-19 JSONViewer | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 8/9 (1 partial, 1 untest.) | ✓ 1/1 |
| DAT-23 PropertyPanel | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 5/7 (2 partial, 2 untest.) | ✓ 1/1 (PropertyPanel Row + PropertyPanel) |
| DAT-25 OrgChart | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 3/7 (1 partial, 4 untest.) | ✓ 1/1 (OrgChart Card + OrgChart) |
| DAT-26 ComparisonTable | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 5/7 (2 untest.) | ✓ 1/1 |
| COM-01 MessageBubble | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 5/5 | ✓ 1/1 |
| COM-02 MessageList | ✓ 9/9 | ✓ 9/9 | deferred (paused) | deferred (paused) | ✓ 6/9 (4 partial, 3 untest.) | ✓ 1/1 |
| COM-03 Composer | ✓ 6/6 | ✓ 6/6 | deferred (paused) | deferred (paused) | ✓ 1/6 (5 untest.) | ✓ 1/1 |
| COM-05 CommentThread | ✓ 7/7 | ✓ 7/7 | deferred (paused) | deferred (paused) | ✓ 5/7 (2 partial, 2 untest.) | ✓ 1/1 |
| COM-06 Reactions | ✓ 8/8 | ✓ 8/8 | deferred (paused) | deferred (paused) | ✓ 7/8 (1 partial, 1 untest.) | ✓ 1/1 (Reactions Item + Reactions) |
| COM-07 PresenceAvatars | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 untest.) | ✓ 1/1 |
| COM-09 ConversationList | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 partial, 1 untest.) | ✓ 1/1 (ConversationList Item + ConversationList) |
| AIX-04 Citation | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 3/5 (2 untest.) | ✓ 1/1 (Citation + Citation Preview) |
| AIX-05 ReasoningDisclosure | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 5/5 | ✓ 1/1 |
| AIX-06 ToolCallView | ✓ 5/5 | ✓ 5/5 | deferred (paused) | deferred (paused) | ✓ 4/5 (1 untest.) | ✓ 1/1 |
| AIX-08 ModelSelector | ✓ 3/3 | ✓ 3/3 | deferred (paused) | deferred (paused) | ✓ 3/3 (2 partial) | ✓ 1/1 |
| AIX-09 AIGeneratingState | ✓ 4/4 | ✓ 4/4 | deferred (paused) | deferred (paused) | ✓ 3/4 (1 untest.) | ✓ 1/1 |
| AIX-10 SourceCard | ✓ 3/3 | ✓ 3/3 | deferred (paused) | deferred (paused) | ✓ 3/3 | ✓ 1/1 |

Figma: the library was built from scratch in a new file from the current spec versions (2026-12-19 and 2026-12-20,
tokens, cover and groups 1 → 20; group 21 and the E1 token variables added 2026-12-21, group 22 and the `grip` icon, groups 23 to 28 with the E3 to E5 variables and the `pencil`, `star` and `starFilled` icons 2026-12-28, groups 29 and 30 with the `clock` icon, groups 31 and 32 with the E7 variables 2026-12-29, groups 33 and 34 with the E8 variables and the `trendingUp` and `trendingDown` icons and groups 35 to 38 with the E9 and E10 variables, the eight chart colors and the `play` and `pause` icons and groups 39 to 42 with the `send`, `stop`, `paperclip`, `thumbsUp`, `thumbsDown` and `refresh` icons and groups 43 to 45 with the F1 variables and the `share`, `link`, `mail`, `wifiOff` and `maximize` icons 2026-12-30, groups 46 to 48 with the F2 variables and groups 49 to 51 with the F3 variables and the `trash` and `cart` icons 2026-12-31, groups 52 to 54 with the F4 variables and groups 55 to 57 with the F5 variables and the `bell` icon, and groups 58 to 61 with the F6 variables and the `bellOff`, `smile` and `tool` icons 2027-01-01): 224 components in component sets (plus composites such as Tabs, Listbox, RadioGroup,
SegmentedControl, Menu, ItemList, SortableList, VirtualList, Calendar, RangeCalendar, MonthPicker the narrow AppShell, Timeline and TreeView, the six drawings of Illustration, 48 icons and `_Slot`), 0 bindings to nonexistent
variables. Of the 247 scenarios usable in Figma, 244 passed and none failed; the part tree check (`structure`) is empty
for all sets. Skipped: PRI-15 `tone` is neither an axis nor a property (an instance color override) and FBK-05
`value` (the library shows the preview value 40 %) and VIZ-08 `full-width` (`fullWidth` only changes a style, so the
set has no property for it). Components without a look of their own have no set (Show, Sticky, ScrollSpy, Markdown,
ScrollArea, Truncate, Form, the formatters and the providers; see [targets/figma.md](targets/figma.md)).
