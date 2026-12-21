# Generation flow

How a platform-agnostic description of components becomes a user interface on any platform.
This document is the basis for the design of `core/schema/component.schema.json` and the other schemas (see [CATALOG.md](../CATALOG.md)).

## What Morphical is (D6)

Morphical is a **context maintainer**, not a component library for distribution. It supplies what a project relies on
when it generates components itself (with its own LLM, in its own stack):

- **manifests:** component and behavior specs (anatomy, props, states, a11y, dependencies, scenarios), schemas;
- **tokens:** the brand seed, derivation recipes, output in platform formats;
- **contracts and conformance kit:** scenarios translated into tests for the given platform, platform capability profiles;
- **generation guide:** how to write a component in the target stack from a spec, staleness check through the input hash.

**The output can be anything that needs a software interface of this kind:** web, iOS, Android, desktop, a Figma
library or another tool. No platform is privileged in the context. React, SwiftUI, Compose (Android) and Figma
in this repo are **reference targets**: they prove that the context is enough to generate a working component, and they are not released.
Platform independence is verified on three independent code platforms (web, iOS, Android), all 34 MVP components.

### Flow in a project

```
UI sample (image) ─▶ brand seed + tokens ─┬─▶ [optional] Figma library ─▶ layouts, screens
                                          │          │ appearance             ▲ changes back (review diff)
Morphical manifests ───────────────────────┴─▶ components in project code (web, iOS, Android, …)
                                              function, props, states, a11y from manifests
```

- **With Figma:** manifests and tokens produce a complete component library, and the designer builds layouts from it.
  For code, the library is a guide and a check of appearance; function and properties follow the manifests.
- **Without Figma (D7):** code is created directly from manifests and tokens, and appearance is set by tokens and
  `visual` in the spec. Nothing in the context or the tools may depend on Figma.
- **Guide (D10):** the procedure from any input (image, Figma, conversation, catalog) to components is described step
  by step in [guide.md](guide.md). A skill or plugin for AI can walk through it, but it is not required.
- **Manifests go with the component into the project (D9):** generation also copies the manifests into the project.
  From then on they are the source of truth for the project and its AI tools and evolve with it, see below.

### Manifests in the project (D9)

When a component is generated, the project gets not only the code but also its **manifest** and the manifests of
everything it depends on (behaviors, primitives, platform profile, seed and tokens, conformance scenarios). The project
thus gets **its own local copy of the context**, which lives on with it:

```
Morphical (core)                        project
core/components/ACT-01.button.yaml ──▶ <project>/morphical/components/ACT-01.button.yaml ──▶ Button (code)
                    once, at generation                   │ source of truth for the project's AI tools
                                                          ▼
                                       manifest change ──▶ code change ──▶ tests from the local manifest
```

- **One-time adoption.** At generation, the local manifest is detached from the core. Further generation, changes
  and tests in the project read only the local copy. The original manifest in Morphical is never touched afterwards.
- **Source of truth for the project.** Local manifests guide AI tools (and people) in further development:
  what the component is, its props, states, accessibility, dependencies and how it is verified.
- **Individual development through the manifest.** A specific component change (new variant, prop, state, different
  behavior) is written to the local manifest first, then the code is updated accordingly and tests are regenerated from
  the manifest. Code and manifest do not drift apart (D3 also applies in the project: code does not change outside the manifest).
- **Dependencies remain.** The local manifest set holds the dependency graph between the project's components. The
  validator (schema, references, cycles) and the input hash work over the local set the same way as in the core, so a
  manifest change shows which dependent components need to be reviewed.
- **The project's own components** are written the same way: a new manifest in the local set (following the Morphical
  schema), then code and tests.
- **Origin is recorded.** Each adopted manifest records where it came from and in which version (ID, version, hash in
  the core), and a read-only snapshot of the adopted file stays in `morphical/origin/`. Nothing is pulled automatically;
  the snapshot is what the guardrails (D11) and upgrade proposals (D13) compare against.

The Morphical core thus remains the default catalog and the source of new components. The project takes from it, but
manages its own context. Transfer and checking of the local set is done by `tools/project.mjs` (`export`, `check`), procedure in [targets.md](targets.md).

### Manifest as source, AI as compiler (D11–D13)

The manifest is the source code, the model is the compiler, and the hashes with the conformance tests are the proof
that the translation holds. Morphical started as guardrails for AI development in an Angular library: when a model is asked
for a small change, it must not "improve" what it was not asked to touch. Three decisions make that enforceable.

**D11, guardrails in the manifest.** A manifest says not only what a component is, but what must never change:

- `invariants`: what always holds (CloseButton always has the close icon and a name). Each one must be verified by
  a scenario (`covers`), otherwise the validator rejects it: an invariant without a test cannot be locked.
- `mustNot`: explicit prohibitions ("do not add visible text next to the icon"). Models follow explicit prohibitions
  better than implicit assumptions.
- `rationale`: one sentence of why, on the component, invariants, props, states, parts and events, so a model decides an
  unclear request instead of guessing.
- `change: fixed | extendable | overridable` on props, events, states and parts: what a project may do with the
  entry in its copy. `extendable` is the default: the existing definition stays, additions are allowed.

In a project, `check` compares every changed manifest with its snapshot in `morphical/origin/`. A change to a fixed entry,
a removed or reworded invariant, a changed scenario that verifies an invariant, a removed `mustNot` entry or a narrowed
accessibility contract fails, unless the manifest records it under `deviations` with a reason. Behaviors use their
`rules` the same way. Syntax in [component-spec.md](component-spec.md#guardrails-d11).

**D12, generated code is a build output.** Code is not edited by hand, and that is enforced, not recommended:

- Each LLM file carries the hash of its inputs and of itself (`inputs:… output:…`). `stamp` writes both after review and
  records them in `morphical.lock.json` with the model and skill or prompt that wrote the file. `verify` (CI, pre-commit)
  fails on a file edited after stamping, an unstamped or missing file, and a stale one.
- The input hash covers the component's own manifest and only the **interface** of its direct dependencies (props,
  events, parts, states, role, adapters, invariants). A change inside a dependency (look, scenarios, descriptions) makes
  only the dependency stale. The impact set is exactly the components to regenerate; the rest is never touched, because
  a model could write it differently even when nothing changed.
- Regeneration is a patch: the model gets the existing file and the manifest diff, not an empty page, so the diff stays
  minimal. `stamp --reviewed` warns when a file outside the impact set was regenerated.

Full reproducibility of an LLM is not possible; the lockfile makes it traceable what wrote the code and from which
manifest state. Procedure in [targets.md](targets.md#input-and-output-hash-d12).

**D13, controlled escape hatch and upgrades.** What a manifest cannot express goes through `adapters`: named extension
points with a typed interface in the manifest, implemented in the project's own folder (e.g. `custom/`), never inside a
generated file. Conformance runs on the composed component, and `check` lists the adapters in use: recurring ones show
what the manifest or the core is missing. Core upgrades keep D9: `upgrade` updates manifests the project did not change
and, for changed ones, writes a proposal to `morphical/upgrade/` to merge by review. It never merges silently.
`upgrade --accept` makes the merged core version the new origin the guardrails check against.

## Decisions

| # | Topic | Decision |
|---|---|---|
| D1 | What generates | **Hybrid, on the project side.** Morphical templates (deterministically) produce tokens for platforms, contracts, skeletons and the conformance kit. Component logic is written by the project's LLM, with the spec as the contract and conformance tests as the safeguard. In this repo, reference targets verify the same procedure. |
| D2 | Headless behaviors | **Mapping to existing libraries.** React → React Aria / Radix, SwiftUI → native elements. The BHV spec says *what* should happen, platform hints say *with what*. |
| D3 | Manual edits of output | **Forbidden.** Generated code is not edited. Changes go exclusively through the spec or seed/tokens; in a project, through its local manifest (D9). Enforced by output hashes and `verify` (D12). |
| D4 | Brands | **Brand = the project's seed and tokens.** The project's components are generated once, tokens for each brand, theming at runtime. The seed can be derived from a UI sample (image) or from Figma. For a specific brand, only components overridden in extensions are generated. |
| D5 | Figma | **Bidirectional:** input for appearance, output as a component library, reverse source of visual changes (through review diff). |
| D6 | What Morphical is | **Context maintainer.** The product is manifests, tokens, contracts, the conformance kit and the generation guide. The project generates components itself; targets in the repo are reference targets. The output can be any platform with an interface of this kind. |
| D7 | Figma optional | **Figma is one of the targets, not a requirement.** The flow also works without it (tokens and `visual` as the source of appearance). |
| D8 | Platform differences | **Platform profile** (`core/platforms/<id>.yaml`): capabilities, test tool limits and translation of abstract accessibility semantics. A scenario that does not apply on the platform (N/A) or that the tool cannot verify (untestable) counts as passed. An untranslated scenario or expectation is debt and blocks ☑. Procedure in [targets.md](targets.md). |
| D9 | Manifests in the project | **A local copy that evolves with the project.** At generation, the manifests of components and their dependencies are transferred into the project. From then on they are the source of truth for the project and its AI tools: changes go to the local manifest first, then to code and tests. The original manifest in the core is never touched afterwards. See [Manifests in the project](#manifests-in-the-project-d9). |
| D10 | Guide, not dependency | **A skill or plugin for AI is an optional add-on.** The procedure (input from an image, Figma, conversation or catalog → seed and local manifests → check → generation → tests) is described in [guide.md](guide.md) and its logic lives in the tools. A skill only walks through it: it asks where the user starts, calls the listed commands and waits at confirmation points. All paths end in the same context, nothing in Morphical depends on a skill. |
| D11 | Guardrails | **The manifest says what must never change.** `invariants` verified by scenarios, `mustNot`, `rationale` and change rules (`fixed`, `extendable`, `overridable`). In a project, `check` compares a changed manifest with its adopted original and accepts a guarded change only as a recorded deviation with a reason. See [D11–D13](#manifest-as-source-ai-as-compiler-d11d13). |
| D12 | Generated code as build output | **Hashes and a lockfile prove the translation.** Output hash in every LLM file, `morphical.lock.json` with inputs, output, model and skill, `verify` in CI. Input hash over the component's manifest and the interfaces of its direct dependencies, so only the impact set is regenerated, as a patch. |
| D13 | Escape hatch and upgrades | **Adapters for what a manifest cannot express**, implemented outside generated files and listed by `check`. Core upgrades as proposals for review (`upgrade`), never a silent merge into the project's copy. |

## Two processes

Generation is split into two separate processes:

- **A. Spec authoring:** once per component, with a human in the loop.
- **B. Context build:** repeatedly and automatically, specs produce tokens, contracts and conformance kits for platforms
  and the reference implementations that verify them. A project then uses the same context for its own components.

### A. Spec authoring

```
row from TODO (ID, description, dependencies)
   │
   ▼
1. Draft spec   ← LLM: schema + dependency specs + sample spec
   │
   ▼
2. Validation   ← schema, existence of dependencies, cycles (script, deterministic)
   │
   ▼
3. Review       ← human: anatomy, props, variants, states, a11y contract
   │
   ▼
4. Commit       ← status ◐; ☑ only after passing conformance in the build
```

The authoring order is set by the dependency graph: a component spec can be written only once specs exist for everything it refers to.

### B. Context build

```
1. Tokens      seed.yaml → derivation recipes → token set (W3C DTCG)
               + contrast check (WCAG) for each theme mode
2. Merge       core specs + extensions/overrides → resulting spec set
3. Validation  schema, references, cycles → topological order
4. Generation  for each target, in topological order:
                 tokens → behaviors → primitives → components → patterns
5. Verification compilation / typecheck → conformance tests → a11y check
                 ✗ → error back to the generator (max N attempts) → otherwise ⚠ in the report
6. Output      context for projects (manifests, tokens, contracts, kits, guide) + report
               reference targets (React, SwiftUI, Figma, Android) are not released
```

**Inputs of the component generator:** its spec, tokens and the *already generated* outputs of its dependencies on the same platform.

**Incrementality:** each component has a hash = its own spec + hashes of its dependencies. On change, only the subgraph above the changed node is regenerated.

**Definition of done (☑):** spec + validation + all applicable conformance scenarios passed on all reference targets.
A scenario that does not apply according to the platform profile counts as passed (N/A, D8). An untranslated scenario blocks ☑.

What this looks like concretely (files, component contract, style mapping, scenario translation) is described in [targets.md](targets.md) (shared contract) and the platform documents in [targets/](targets.md#platforms).

## Example: Button (ACT-01)

1. **Spec:** anatomy (root, leadingIcon, label, trailingIcon, spinner), props (`intent`, `emphasis`, `size`, `loading`, `disabled`), states (hover, pressed, focus-visible, disabled, loading), a11y (role `button`, with `loading` set `aria-busy` and keep the label), dependencies (PRI-12, PRI-15, FBK-08).
2. **Tokens:** e.g. `color.intent.primary.bg`, `size.control.md`, `radius.control`.
3. **React:** spec + tokens + generated Pressable/Icon/Spinner → `Button.tsx`.
4. **SwiftUI:** the same inputs → `MorphicalButton` + `ButtonStyle`.
5. **Figma:** a component set with variants `intent × emphasis × size × state`, bound to Figma variables.
6. **Conformance:** a platform-independent scenario, e.g. "While `loading`, the action cannot be triggered and the screen reader announces the busy state." On React it is translated into a test in Vitest browser mode (Chromium via Playwright), on SwiftUI into an XCUITest. In Figma, variant completeness is checked.

## Figma (D5)

### Roles

1. **Input for appearance.** An existing Figma file (brand, designs) serves as context for deriving the seed and tokens, and possibly the visual character of components. The spec says *what* a component is, Figma *how it looks*.
2. **Output as a library.** Specs and tokens produce Figma variables (tokens, light/dark/brand modes) and component sets with variants and states. Designers build layouts and designs from the library, just as developers use the generated components.
3. **Reverse source of changes.** Visual changes made in the library are read back into the project, and the build propagates them to all platforms.

### Rules

- **Only the visual layer flows back:** tokens and visual values of components. Structure and behavior (props, a11y, interaction) stay in the spec. A structural change in Figma (new variant, layer) is not propagated automatically; it becomes a **spec change proposal** for review.
- **Changes are written to the source, not the output** (in line with D3): to the seed/tokens or to `extensions/overrides`, then the build runs.
- **Stable mapping:** a generated element in Figma is recognized by its layer name (anatomy part), variant name (`axis=value, state=…`) and component set description (`ID Name version`). Figma MCP does not support plugin data. Procedure in [targets/figma.md](targets/figma.md).
- **Import is a review diff:** e.g. `radius.control 6 → 8`, `Button.md.paddingX 12 → 14`. Only after approval is the change written and the build run. When both the spec and Figma changed in the meantime, the import detects a conflict.

### Rollout order

1. MVP: spec → Figma (role 2), done for the 24 MVP components with their own appearance, and since D11 for all 83 components with one. Figma as input for the seed (role 1) can be used right away.
2. Figma → project (role 3): comparison scripts and review diff (`npm run figma:import`); token changes are written
   to `overrides` in the seed after approval, component changes to the spec. Procedure in [targets/figma.md](targets/figma.md) (Reverse import).

## Open questions

- ~~Spec file format~~ → YAML over JSON Schema, see [component-spec.md](component-spec.md).
- ~~Recipes for deriving tokens from the seed~~ → v0.1, see [tokens.md](tokens.md) (open points there).
- Depth of platform hints: only mapping to elements, or implementation details too. With D6, hints are recommendations
  for the project's LLM, not a commitment; their form remains to be decided.
- Distribution of the context to projects: the CLI package (`morphical`, installable from GitHub, `bin/morphical.mjs`)
  is done, and so is a read-only MCP server over the same functions (`npx morphical mcp`, [mcp.md](mcp.md)); open are its
  write tools and a hosted server for clients without a local process. Before: (CLI package, MCP server, skill as a guide per D10) and deriving the seed from
  an image (today an LLM following the table in [guide.md](guide.md)). Manifest transfer (D9)
  and the local set check are done (`tools/project.mjs`, see [targets.md](targets.md)), generation from the local set
  for React, SwiftUI and Compose; the Figma library is missing.
- ~~Structure of `extensions/overrides` and behavior on a core upgrade~~ → no overrides layer: the project changes its
  own copy (D9) within the guardrails (D11), and core changes come as proposals for review (`upgrade`, D13).
- ~~Adapter types in the generated contracts~~ → React, Angular and React Native contracts emit `<Name>Adapters` and
  `use<Name>Adapters()` / `inject<Name>Adapters()`, the runtime has one place to plug them in, and scenarios test them
  (`adapters`). SwiftUI and Compose (paused) still lack adapter types and test adapters (catch-up in block S).
- Format of conformance scenarios and their translation into tests for each platform. React and SwiftUI (XCUITest on the iOS simulator) are solved,
  see [targets.md](targets.md). Figma checks `style` and `present` expectations by reading bound variables (`mfVerify`). SwiftUI still lacks keyboard and pointer steps
  (focus is managed by the system, Full Keyboard Access); such scenarios are skipped.
