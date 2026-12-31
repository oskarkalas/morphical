# Guide: from input to components in a project

How a project gets the Morphical context and how it keeps working with it, step by step. It applies to people and AI
tools alike. A skill or plugin for AI (D10) only walks through this procedure and adds nothing. Without one, follow
the same steps from this document. This guide is the source for the skills: when the procedure changes, the skills
are updated to match it, not the other way around.

Each step shows its support status:

- **✓ tool**: a command does the step;
- **◐ by the guide**: a person or an LLM does the step as described here, and a command verifies the result;
- **✗ missing**: there is no tool yet, a workaround is given. The overview is in [Support status](#support-status).

## Overview

```
 UI image ────┐
 Figma ───────┼─▶ seed.yaml ─┐
 conversation ┘              ├─▶ <project>/morphical/ ─▶ check ─▶ generation ─▶ tests
 Morphical catalog ───────────┤      (local context, D9)              ▲
 component conversation ─────┘                                       │
                                  change: manifest ─▶ check ─────────┘
```

**Wherever you start, every path ends at the same point:** `seed.yaml` and the local manifests in `<project>/morphical/`
that pass `check`. From there the procedure is the same for everyone.

**Confirmation points** (⏸ in the text): places that wait for human approval. An AI tool must not pass them on its own.

## 1. Preparation

- Node.js 20+ and the Morphical CLI. In a Node project install it as a dev dependency, elsewhere run it with `npx`
  or from a checkout (`node <morphical>/bin/morphical.mjs`):

  ```bash
  npm i -D morphical@0.8.0     # then: npx morphical <command>
  ```

  The project folder defaults to the current folder. All commands: [cli.md](cli.md). The commands below are written as `node <morphical>/tools/project.mjs …`,
  which is the same as `npx morphical …`.
- The target project (any stack). Commands run from its root.

## 2. Setting up the context in the project ✓

```bash
node <morphical>/tools/project.mjs export --to . --target react      # react, swiftui, compose, figma; several with commas
```

Without IDs, all manifests from the core are adopted. With IDs, only the selected components and their dependencies
(e.g. `ACT-01 FRM-06 OVL-07`). The list and status of components is in [CATALOG.md](../CATALOG.md), fully verified
ones are marked ☑; `npx morphical catalog [query]` shows it from the project, with ● for what is already there. Export
also adds a short Morphical block to the project's `AGENTS.md` and `CLAUDE.md` (only between its markers, `--no-agents`
skips it), so AI tools find the manifests and look in the catalog before writing a component of their own. Export creates `morphical/` with manifests, schemas, profiles, token recipes and a default seed.
It never overwrites anything already in the project (details in [targets.md](targets.md#manifests-in-the-project-d9-toolsprojectmjs)).

⏸ Choice of components and targets.

## 3. Brand: `morphical/seed.yaml`

The seed describes the brand with a few choices, and the recipes derive the rest. All keys and defaults are
in [tokens.md](tokens.md#seed). Three paths, same result:

### 3A. From an image ◐

An LLM reads an image with a UI sample and proposes a seed. It justifies each value by what it sees in the image:

| In the image | Seed key | How |
|---|---|---|
| Main brand color (primary buttons, links, active states) | `color.primary` | hex; `anchorStep: auto` when the color is very light or dark |
| Tone of gray surfaces and text (cool, warm, neutral) | `color.neutral` | grays tinted with the main color's hue: `{ chroma }` by tint strength; grays with a different hue (warm next to teal): hex of the gray |
| Error, success and warning elements, only when visible | `color.danger` / `success` / `warning` | hex, otherwise default |
| Body and heading typeface (serif, sans serif, geometric, …) | `typography.fontFamily.sans`, `.display` (headings, only when different) | the recognized typeface, or the closest freely available one |
| Second brand color (accent: highlights, badges, decoration) | `color.accent` | hex; a very light accent stays exact only in the palette (step 200 or similar), the solid background is darker for contrast |
| Body text size and heading size contrast | `baseSize`, `scaleRatio` | estimate, default 16 and 1.2 |
| Corner radius of buttons and cards | `shape` | sharp → `sharp`, slight → `soft`, strong → `round`, capsule → `pill` |
| Density (spacing, control height) | `density` | `compact` / `comfortable` / `spacious` |
| Shadows | `elevation` | none → `flat`, soft → `subtle`, strong → `pronounced` |
| Icons (stroke, fill) | `icons` | stroke width; the project's own drawings go into `morphical/icons/` ([icons.md](icons.md)) |

Motion and modes are not visible in an image: `motion` and `modes` are asked about (⏸) or stay at their defaults.
The image must be your own or one you have the right to use.

### 3B. From Figma ◐

An LLM reads the file's variables and styles (through Figma MCP: colors, typefaces, radii, shadows) and maps them with
the same table as for an image. Values the recipes cannot derive exactly (e.g. a specific gray) go to `overrides` as
direct token overrides. Automatic mapping from an arbitrary file ✗ does not exist yet. The reverse import only handles
a library generated by Morphical ([targets/figma.md](targets/figma.md), Reverse import).

### 3C. By conversation ◐

A short conversation. Each question has a default answer, so agreeing is enough:

1. Main brand color? (hex or a description, the LLM proposes a hex)
2. Grays neutral, cool, or warm? (`{ chroma }` tints them with the main color's hue, a hue other than the main color = hex)
3. Typeface? (a specific one, or a character: technical, friendly, elegant)
4. Shape: sharp, slightly rounded, rounded, capsule?
5. Density: compact (tools, tables), regular, airy (marketing)?
6. Motion: none, snappy, regular, expressive?
7. Modes: light, dark, high contrast? Text contrast AA or AAA?

### Token derivation and check ✓

```bash
node <morphical>/tools/derive-tokens.mjs --seed morphical/seed.yaml --recipes morphical/tokens/recipes.yaml \
  --specs morphical/components --out build/morphical-tokens
```

It prints the number of tokens and the WCAG contrast check for each mode. When contrast fails: `anchorStep: auto` on
that color, a different hue, or `overrides` (examples in [tokens.md](tokens.md#seed)). A visual token preview ✗ does
not exist yet, the values are in `build/morphical-tokens/<mode>.json`.

Modes (`modes`) decide which token sets are created and which ones code is generated for (light is required and is
the default everywhere). Without `highContrast`, remove the value `highContrast` from the `mode` prop (and the
`highContrast` state) in the local ThemeProvider (SYS-01) manifest, otherwise the implementation would refer to a mode
that is not in the tokens.

⏸ Seed and contrast check result.

## 4. Components from the catalog ✓

More components can be added at any time with the same export. Look in the catalog first; missing dependencies are
adopted too, existing files stay. A catalog item without a spec cannot be exported: export says so, and it becomes the
project's own manifest (step 5):

```bash
npx morphical catalog select                       # what exists, ● = already in the project
node <morphical>/tools/project.mjs export --to . SEL-05 DAT-06
node <morphical>/tools/project.mjs check .
```

## 5. Own component by conversation ◐

A component the catalog does not have. The conversation follows the manifest sections ([component-spec.md](component-spec.md)),
and the LLM writes a draft from the answers:

1. **Purpose:** what it is for, when to use it and when not (`summary`, `description`). Is it not an existing
   catalog component, or a change to one (then step 6)?
2. **Composition:** what it consists of (`anatomy`), which components and behaviors it uses (`dependsOn`). Export
   adds missing dependencies.
3. **Interface:** props and their defaults, variants, slots, events.
4. **States:** interaction (hover, pressed, focus), data (disabled, loading, invalid), combinations with variants.
5. **Accessibility:** roles and states from the abstract vocabulary (`a11yRole`, `a11yState`), name, keyboard, announcements.
6. **Appearance:** only token references (`"{…}"`) and the keywords `fill`, `hug`, `none`, no numbers or colors.
7. **Verification:** a conformance scenario for each behavior rule (`given`, `steps`, `expect`).

ID: category by purpose and a number 90–99 (e.g. `DAT-90`), file `morphical/components/<ID>.<kebab-name>.yaml`.

```bash
node <morphical>/tools/project.mjs check .
```

⏸ Manifest draft (review as for a core spec: anatomy, props, states, accessibility, scenarios).

`check` in the project verifies the schema, dependencies and cycles, but not internal references (parts and props in
scenarios) ✗. For now, go through those during review.

## 6. Changing a component (D9) ◐

A project-specific change to an adopted or own component:

1. The change goes into the manifest in `morphical/components/` first (new variant, prop, state, different behavior, scenario).
   Respect the guardrails (D11): read `invariants`, `mustNot` and `rationale` before changing anything. Entries with
   `change: fixed`, invariants, the scenarios that cover them, `mustNot` and `a11y` stay; extendable entries only grow.
   A new invariant needs a scenario that covers it. Bump the manifest `version`.
2. `check`: the component is now "modified", its guardrails are compared with the adopted original, and the input hash
   of the component changes (of its direct dependents too, if its interface changed).
3. If `check` rejects a guarded change, either drop it or, when it is deliberate, ⏸ ask the user and record it under
   `deviations` with their reason. Never add a deviation on your own.
4. ⏸ Manifest change.
5. `generate` regenerates the contract and tests and shows stale implementations: exactly the impact set. Regenerate only
   those, as a patch: give the model the existing file and the manifest diff (`git diff -- morphical/components/<file>`),
   and keep everything the diff does not touch. Run the tests, review, then
   `stamp . --target <t> --reviewed ID… --model <model> --via <skill or prompt>`.
6. `verify .`: nothing edited by hand, nothing stale.

What the manifest cannot express goes through an adapter (D13): declare it in the manifest under `adapters`, write the
implementation in your own folder (e.g. `custom/`) and point to it with `implementations`. Never put own code inside a
generated file. The app plugs the implementations in once near its root: `<MorphicalAdapters adapters={{ Icon: { iconArtwork } }}>`
(React, React Native) or `provideMorphicalAdapters({ Icon: { iconArtwork } })` (Angular); the type is `<Name>Adapters`
from the component's contract. Brand icons as SVG files need no adapter, they go into `morphical/icons/`
([icons.md](icons.md)); icons that exist only in code, the logo and image addresses (CDN, signed URLs) go this way.

The manifest in the Morphical core is never touched. Newer core versions come only as proposals:
`upgrade .` lists them, `upgrade . --apply` updates manifests the project did not change, and for changed ones it writes
the core version to `morphical/upgrade/`. Merge it into the local copy by review, run `check`, then `upgrade . --accept ID…`.
The schemas, platform profiles, token recipes and README of the folder follow the same rules (`--accept <file>`).

## 7. Code generation ✓ React, SwiftUI, Compose / ✗ Figma

The local context produces tokens in the platform format, component contracts and tests from scenarios (template,
deterministic) and component logic (the project's LLM), in the layer order printed by `check`. The template × LLM
split and the procedure per platform are in [targets.md](targets.md) and in [targets/](targets.md#platforms) (React, SwiftUI, Compose, Figma).

**Template:**

```bash
node <morphical>/tools/project.mjs generate . --target react --into packages/ui-react      # next time --into is not needed
node <morphical>/tools/project.mjs generate . --target swiftui --into packages/ui-swiftui
node <morphical>/tools/project.mjs generate . --target compose --into packages/ui-compose
```

It runs `check`, derives tokens from the project's seed and writes into the package folder the tokens in the platform
format, component contracts, tests from scenarios and generator parts (runtime support, test harness). On the first
run it also copies the package configuration (`package.json` and Vitest, `angular.json`, `Package.swift` and the Xcode
project, Gradle), which then belongs to the project. It lists current, stale and missing implementations, the test command and
what not to commit. The package layout is in the "In the project" sections of
[react](targets/react.md#in-the-project-d9), [angular](targets/angular.md#in-the-project-d9),
[swiftui](targets/swiftui.md#in-the-project-d9) and [compose](targets/compose.md#in-the-project-d9).

**Stack idioms.** A platform profile may list `idioms` (Angular does): API shapes the generated code can take so it
fits the project, such as where host attributes go, how named content is passed, how a controllable value is bound
and the selector. Morphical sets only the `default`. `check` lists the idioms in effect and the unset ones; before the
first generation the AI reads the project's existing code, picks an option per idiom and records it as `chosen` in
`morphical/platforms/<target>.yaml` (⏸ when the code does not make the choice clear). A single component can override
it in its manifest (`platforms.<target>.idioms`). Conformance tests pass with every option.

**Component logic** (the project's LLM): components, behavior hooks and fixtures in the package folders according to
the local manifest, the generated contract and the platform document. The reference implementations in Morphical's
`packages/` serve as a model. A new file starts with a header with `inputs:HASH`, and the hashes are filled in by:

```bash
node <morphical>/tools/project.mjs stamp . --target react --model <model id> --via <skill or prompt>
```

`stamp` writes the input and output hash into the header and records the file, model and skill in `morphical.lock.json`
(D12). From then on the file is a build output: it changes only by regeneration from the manifest.

Figma from the local set ✗ not yet (the Figma library is built from the core, [targets/figma.md](targets/figma.md)).

## 8. Verification ✓

- `check` after every manifest change.
- `generate --strict` fails when an implementation is stale (its manifest or the interface of a direct dependency
  changed). After review and update: `stamp . --reviewed ID…`.
- `verify .` in CI and in a pre-commit hook: fails on a file edited after stamping, an unstamped or missing file and a
  stale one. Put the generated folders under CODEOWNERS of the design system owner.
- Conformance tests from scenarios in the project (for React, Vitest in the browser). A component is done when they pass.

## Support status

What the guide currently handles only by the guide and what still needs to be added, in order of priority:

| Gap | Step | Impact |
|---|---|---|
| Figma library from the local set (React, SwiftUI and Compose code done) | 7 | project changes do not reach its Figma library |
| Internal reference check in the project (share logic with `validate.mjs`) | 5, 6 | hand-written manifests are verified only by review |
| Token preview (swatches of colors, typefaces, shapes) | 3 | the seed is confirmed only from numbers |
| Mapping from an arbitrary Figma file to a seed | 3B | done today by an LLM following the table |
| Deriving a manifest from an existing project component | – | gradual migration of an existing project |

## For skill and plugin authors (D10)

- A skill walks through this procedure and calls no logic other than the commands given here. What is not here, the skill does not do.
- It starts with questions: where the user starts (image, Figma, conversation, catalog) and what they want (set up a
  project, add a component, own component, change). It then leads only through the relevant steps.
- At confirmation points (⏸) it waits for a human.
- The skill text does not depend on a particular AI tool. Add-ons for one tool (e.g. a hook that runs `check` after a
  change in `morphical/`) are extra convenience.
- When this procedure changes, the skill is updated to match it, not the other way around.

### Skills in this repository

In the `skills/` folder (`SKILL.md` format, in English because other projects read them):

| Skill | What it does | Source |
|---|---|---|
| `morphical` | guide: two opening questions, steps 2–8 of this document, confirmation points | `docs/guide.md` |
| `morphical-react`, `morphical-swiftui`, `morphical-compose`, `morphical-react-native`, `morphical-angular` | writing and changing components for the platform, verification with tests | `docs/targets/<platform>.md` |
| `morphical-new-target` | a new platform or stack in Morphical (profile, generator, harness), until it passes conformance | `docs/targets.md` |

A skill finds Morphical two folders above its file (`skills/<name>/SKILL.md`), otherwise in `$MORPHICAL_HOME`, or it asks.

**The Claude Code plugin** is the whole repository (`.claude-plugin/plugin.json`, `marketplace.json`): the skills and
the MCP server (`tools/mcp-launch.mjs`, [mcp.md](mcp.md)), and the hook `hooks/check-manifest.mjs`, which runs `check` after a change to a manifest, seed or profile in
`<project>/morphical/` and returns the result to the agent (on error it asks the agent to fix it). In the Morphical core
the hook does nothing. Installation:

```
/plugin marketplace add oskarkalas/morphical          # or a path to a local checkout
/plugin install morphical@morphical
```

The plugin needs the tool dependencies in the repository root (`npm install --omit=dev --workspaces=false`).
Plugin check: `claude plugin validate .`. A platform skill is created only from a target that has passed conformance.
