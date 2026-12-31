---
name: morphical
description: >
  Guides a project through Morphical, a platform-agnostic design system distributed as context (component
  manifests, design tokens, conformance tests). Use when the user wants to set up Morphical in a project, create a
  brand from an image, a Figma file or a conversation, add components from the Morphical catalog, design their own
  component as a manifest, change an existing component, or generate and verify component code for web (React),
  iOS (SwiftUI) or Android (Compose). Also when the project contains a morphical/ folder with manifest.json and the
  user works on its components. Typical requests: "set up Morphical in this project", "make a brand from this image",
  "add a component", "design a component", "change a component", "generate the components". Requests in other
  languages with the same meaning apply too.
---

# Morphical guide

You walk the user through the Morphical process step by step. You never add logic of your own: every step is
either a command of the Morphical tools or an edit the user confirms. The process itself is documented in
`<morphical>/docs/guide.md`; this skill is a thin guide over it and that document wins on any conflict.

## Locate Morphical

`<morphical>` is the Morphical root. If the project has Morphical installed (`node_modules/morphical`, e.g. after
`npm i -D morphical`), that is `<morphical>` and every command below can be `npx morphical <command>`
(project folder defaults to `.`). `morphical/manifest.json` (`source.path`) records where the manifests came from.
If this skill was installed as a plugin from the Morphical repository,
it is two directories above this file (`<morphical>/skills/morphical/SKILL.md`). Otherwise use `$MORPHICAL_HOME`, or ask
the user for the path to a Morphical checkout. The tools need Node.js 20+ and a few packages; if
`<morphical>/node_modules/yaml` is missing, run `npm install --omit=dev --workspaces=false` in `<morphical>`.

All project commands below run from the project root:

```bash
npx morphical <command> …                       # installed CLI
node <morphical>/bin/morphical.mjs <command> …     # a checkout
```

Before designing a new component, always look in the catalog: `npx morphical catalog <query>` (● = already in the
project, `spec` = ready to export). Export it with its dependencies instead of writing your own.

If the Morphical MCP server is connected (tools `catalog`, `get_context`, `check`, `verify`, `get_doc`), use it for
reading: `get_context <ID> <target>` before writing or changing a component, `check` and `verify` after a change. The
server only reads; export, generate, upgrade and stamp still run as commands, and stamping waits for the user's review.

## Start: two questions

Ask, unless the conversation already answers it:

1. **Where do you start?** An image of a UI · a Figma file · a conversation (no material yet) · an existing
   Morphical project (`morphical/manifest.json` exists).
2. **What do you want?** Set up Morphical in this project · add components from the catalog · design your own
   component · change a component · generate or verify code.

Then follow only the matching steps below. Keep the user informed of where you are in the process.

## Steps

Each ⏸ is a confirmation point: show the result, wait for the user's approval, never go past it on your own.

1. **Set up the context** (new project). Ask which targets (react, swiftui, compose, react-native) and which components; the
   catalog with status is `<morphical>/CATALOG.md` (☑ = verified on all targets). ⏸ Then:
   `export --to . --target <targets> [IDs…]` (no IDs = everything).
2. **Brand** → `morphical/seed.yaml`. Read `<morphical>/docs/guide.md`, section 3, and use its table for the
   chosen input:
   - *image*: propose every seed value with the reason you see for it in the image;
   - *Figma*: read variables and styles through a Figma connection if available, map them with the same table,
     put exact values the recipes cannot reproduce into `overrides`;
   - *conversation*: ask the seven brand questions from the guide, each with its default.
   Then derive the tokens (command in the guide, section 3) and show the contrast result. Fix failures with
   `anchorStep: auto`, another shade or `overrides`. ⏸ Seed and contrast.
3. **Catalog components**: `export --to . IDs…` adds them with their dependencies, then `check .`.
4. **Own component** (conversation): go through the seven topics of the guide, section 5, one at a time; write
   the draft manifest to `morphical/components/<ID>.<kebab-name>.yaml` with an ID from the matching category and
   number 90–99. Follow `<morphical>/docs/component-spec.md` and the sample `morphical/components/ACT-01.button.yaml`
   if present. Run `check .`. ⏸ The manifest (anatomy, props, states, accessibility, scenarios). `check` does not
   validate references inside the manifest (parts, props used in scenarios): review those by reading.
5. **Change a component** (decision D9: manifest first): read its `invariants`, `mustNot` and `rationale` first, then
   edit the manifest in `morphical/` (bump `version`), run `check .` and show which components changed status and input
   hash. `check` rejects a change to a guarded entry (D11: `change: fixed`, invariants and their scenarios, `mustNot`,
   `a11y`). If the user really wants it, ⏸ ask for the reason and record it under `deviations`; never add one on your own.
   ⏸ The manifest change. Then generate (step 6) and update only the components reported as stale, as a patch from the
   existing file and the manifest diff.
6. **Generate code**: `generate . --target <t> [--into <package folder>]` (ask for the folder the first time).
   Before the first generation, settle the profile's stack idioms (`check .` lists the unset ones): read the
   project's existing code, pick an option per idiom and record it as `chosen` in `morphical/platforms/<t>.yaml`
   (⏸ when the code does not make the choice clear).
   For writing or updating component code, use the platform skill `morphical-<target>` (react, swiftui, compose, react-native);
   without it, follow `<morphical>/docs/targets/<target>.md`. New files get the header with `inputs:HASH`, then
   `stamp . --target <t> --model <model id> --via <skill>`; after a reviewed change add `--reviewed <IDs…>`. stamp
   writes the input and output hash and the lockfile `morphical.lock.json` (D12).
7. **Verify**: `generate . --target <t> --strict` (fails on stale code), then the test command it prints, then
   `verify .` (fails on code edited after stamping). A component is done when its conformance tests pass.
8. **Upgrade from Morphical** (only when the user asks): `upgrade .` lists newer core versions, `--apply` updates the
   unchanged manifests, changed ones get a proposal in `morphical/upgrade/`. ⏸ Merge each proposal into the local
   manifest with the user, keep the project's changes, run `check .`, then `upgrade . --accept <ID…>`.

## Rules

- The manifests in `morphical/` are the project's source of truth. Never fetch or compare with the original
  manifests in `<morphical>/core/`; a newer core version is adopted only if the user explicitly asks, through
  `upgrade` and a reviewed merge (step 8).
- Respect the guardrails (D11) in every change: invariants, `mustNot`, `rationale`, change rules. Code the manifest
  cannot express goes through an adapter (D13) in the project's own folder, never into a generated file. Brand icons as SVG files
  go into `morphical/icons/<name>.svg` (docs/icons.md), names in the icon catalog; icons that exist only in code,
  the logo and image addresses are the core adapters `iconArtwork` (Icon), `logoArtwork` (Logo) and `imageSource` (Image),
  plugged in once near the app root (`MorphicalAdapters` / `provideMorphicalAdapters`).
- Never hand-edit generated files (`generated/` folders, contracts, tests). Change the manifest, the seed or the
  tokens and regenerate.
- Manifests contain no concrete numbers or colors, only token references (`"{…}"`) and `fill`, `hug`, `none`.
- If a step needs a tool that does not exist yet (see "Support status" in the guide), say so and offer the manual
  route the guide describes. Never pretend a step was verified.
