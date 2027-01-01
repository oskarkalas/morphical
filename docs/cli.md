# Morphical CLI

The `morphical` command brings Morphical into your project: it copies the component manifests you need, checks them,
generates the template part of your components (tokens, contracts, conformance tests) and makes sure generated code
is never edited by hand. Your project's AI tool (or you) writes the component logic in between.

You need **Node.js 20 or newer**. Your project can be in any stack: web, iOS or Android.

## Install

In a project with a `package.json`, add Morphical as a dev dependency from npm, pinned to a release (see
[releases](https://github.com/oskarkalas/morphical/releases) for the latest):

```bash
npm i -D morphical@0.8.0
npx morphical help
```

Other options:

| Situation | Command |
|---|---|
| Try it without installing | `npx morphical@0.8.0 <command>` |
| Project without Node | clone the repository once, then `node <checkout>/bin/morphical.mjs <command>` |
| Update to a newer release | install it (`npm i -D morphical@X.Y.Z`), then `npx morphical upgrade` |
| Latest development state (not pinned) | `npm i -D github:oskarkalas/morphical` |
| Installed from GitHub before 0.6.0 | `npm i -D morphical@0.8.0` replaces it, nothing else changes |

Every command works on the **current folder** as the project. To work on another folder, put its path right after the
command (`npx morphical check ../my-app`).

## Quick start

From the root of your project:

```bash
npx morphical catalog button                     # 1. find components (● = already in your project)
npx morphical export --target react ACT-01       # 2. bring Button and its dependencies into morphical/
npx morphical check                              # 3. validate the local manifests
npx morphical generate --target react --into ui  # 4. tokens, contracts and tests into the ui/ package
```

5. Let your AI tool write the components listed as **missing**, following the manifests in `morphical/` and the
   generated contracts. The skill `morphical-react` (or `-angular`, `-react-native`) guides it.
6. Stamp the reviewed files and check them:

```bash
npx morphical stamp --target react --model <model id> --via <skill or prompt>
npx morphical verify
```

7. Run the conformance tests the `generate` command printed. A component is done when they pass.

## What export puts in your project

```
your-project/
  morphical/                 manifests and everything they need (the project's own copy, source of truth)
    components/, behaviors/ component and behavior manifests
    origin/                 the adopted originals, for the guardrail check and upgrades (do not edit)
    seed.yaml               your brand: colors, type, shape, density, motion
    manifest.json           where each manifest came from, the targets, the generated packages
    README.md               rules for people and AI tools
  morphical.lock.json        written by stamp: which manifest each generated file came from, and which model wrote it
  AGENTS.md, CLAUDE.md      a short Morphical block pointing AI tools to morphical/ and the catalog
```

The block in `AGENTS.md` and `CLAUDE.md` sits between two HTML comment markers, `morphical:start` and `morphical:end`.
Export only ever rewrites that part. Use `--no-agents` to skip it.

## Commands

### catalog

```bash
npx morphical catalog [query] [--spec] [--json]
```

Lists what Morphical offers, grouped by category. For each item it shows the phase, the status (☑ = verified on all
targets), whether a manifest exists (`spec` = ready to export) and ● when your project already has it.

```bash
npx morphical catalog              # everything (325 items)
npx morphical catalog dialog       # search by ID, name, description or category
npx morphical catalog --spec       # only what can be exported today
```

### export

```bash
npx morphical export [ID…] [--target <t,…>] [--to <folder>] [--no-agents]
```

Copies the manifests of the given components **and all their dependencies** into `morphical/`, with the schemas,
platform profiles, token recipes and a default seed. Without IDs it copies everything. It **never overwrites** a file
that is already there, so you can run it again to add more components.

`--target` picks the platforms you generate for: `react`, `angular`, `react-native`, `figma` (comma
separated).

A catalog item without a manifest cannot be exported. The command says so; write it as your own manifest instead
(ID with a number from 90 to 99, see [component-spec.md](component-spec.md)).

### check

```bash
npx morphical check [--json]
```

Validates the local manifests: schema, file names, dependencies, cycles and generation order. It shows which manifests
you **adopted** unchanged, **modified** or wrote yourself (**own**), and the input hash of each component.
It also checks and lists the **stack idioms** of the platform profiles (`idioms` in `morphical/platforms/<target>.yaml`,
Angular so far): the value in effect for each, and which are still unset. Record your choice as `chosen` in that file
before generating; the generated contracts follow it.
The **icons** line says which icons are your own SVG files in `morphical/icons/`, which names you added and which come from
the default set; a file that cannot be an icon is an error ([icons.md](icons.md)).

For a modified manifest it also checks the **guardrails** against the adopted original: entries marked
`change: fixed`, invariants, the scenarios that verify them, `mustNot` and accessibility may not be weakened. A
deliberate departure needs a `deviations` entry with a reason. Run `check` after every manifest change.

### generate

```bash
npx morphical generate --target <react|angular|react-native> [--into <folder>] [--strict]
npx morphical generate --target figma
```

Runs `check`, derives tokens from your `seed.yaml` and writes the template part into the package folder: platform
tokens, icons, a contract per component, conformance tests, runtime support and the test harness. The first run also writes
the package configuration (Vitest, Angular workspace, Jest), which then belongs to you.

It reports each component as **current**, **stale** (its manifest, or the interface of a dependency, changed) or
**missing**, and prints the test command. `--into` is remembered, so later runs do not need it. `--strict` fails on stale
components.

With `--target figma` it only writes `morphical/build/figma/icons.js`, a script that puts your own icons into the project's Figma
library ([icons.md](icons.md#figma)).

### stamp

```bash
npx morphical stamp [--target <t>] [--reviewed ID…] [--model <id>] [--via <skill>]
```

Writes the input hash and the output hash into the header of every component file your AI tool wrote, and records
them in `morphical.lock.json` together with the model and the skill or prompt.

- New files start with the header `@morphical-generated <ID> <Name> <version> inputs:HASH`; `stamp` fills it in.
- After a manifest change, regenerate the stale files, review them, run the tests, then `stamp --reviewed <ID…>`.

### verify

```bash
npx morphical verify
```

Fails when generated code was edited by hand after stamping, a file is unstamped, missing from the lockfile or stale.
Run it in CI and in a pre-commit hook (see below).

### upgrade

```bash
npx morphical upgrade [ID…] [--apply] [--accept ID… | file…]
```

Compares your manifests with the installed Morphical. Manifests you did not change are updated with `--apply`. For
manifests you changed it writes the new Morphical version to `morphical/upgrade/` as a **proposal**: merge it into your
copy, run `check`, then `--accept <ID…>`. Your changes are never overwritten.

Without IDs it does the same for the other files `export` copied: `schema/`, `platforms/`, `tokens/recipes.yaml` and
`README.md` (`seed.yaml` is your brand and never touched). `manifest.json` (`files`) records what was copied, so an
unchanged file is updated and a changed one gets a proposal, accepted with `--accept <file>` (e.g.
`--accept tokens/recipes.yaml`). Updated manifests can need the newer schema, so upgrade both in one run.

### tokens

```bash
npx morphical tokens --seed <file> [--recipes <file>] [--specs <folder>] --out <folder>
```

Derives the full token set (light, dark, high contrast) from a seed and checks color contrast. `generate` does this
for you; use it on its own to try a brand.

```bash
npx morphical tokens --seed morphical/seed.yaml --recipes morphical/tokens/recipes.yaml --specs morphical/components --out build/tokens
```

### openui

```bash
npx morphical openui [ID…] [--out <file>] [--name <name>] [--version <version>]
```

Writes your components to an [OpenUI](https://openuispec.org) specification file (`openui.yaml`, draft-01) in the
project root, for tools that read that format. It reads the manifests in `morphical/components/`; outside a project it
exports the Morphical reference components. This is the openuispec.org format, not OpenUI by Thesys
([openui.com](https://www.openui.com), a runtime for generative UI with its own language). The name and version come from your `package.json` unless you pass
`--name` and `--version`; an `--out` ending in `.json` writes `openui.json`.

The export is **lossy**: OpenUI describes only components and their props. Each prop keeps its type, description,
default, allowed values and whether it is required (`enum` becomes `string` with `enum`, `integer` becomes `number`, `list` an `array` with `items`,
`icon` an icon name string, slots `node`), events become props of type `function`, and `example` shows the component
with its required props. Anatomy, states, variants, accessibility, invariants, visual and conformance scenarios stay
only in the manifests, which remain the source of truth. The file is regenerated each time: do not edit it by hand.

```bash
npx morphical openui                     # openui.yaml from morphical/components
npx morphical openui ACT-01 SEL-01 --out openui.json
```

### badge

```bash
npx morphical badge [--stack <stack>] [--shape full|compact|mark] [--size sm|md|lg] [--theme <theme>] [--svg] [--list]
```

Prints a "Built with Morphical" badge snippet to paste into a footer, a README or an About screen. Stacks: `html`
(default), `markdown`, `react`, `angular`, `react-native`, `swiftui`, `compose`. Themes: `light`, `dark`,
`platform` (the butterfly in a platform's color, `--platform react|angular|…`), `mono` and `tokens` (default: the
project's own tokens). `--svg` prints a standalone SVG file instead, and `--list`
describes every option. Rules for using the name and the mark are in [`docs/brand.md`](brand.md).

```bash
npx morphical badge --stack react --theme mono
npx morphical badge --stack markdown --size sm --theme dark
```

### mcp

```bash
npx morphical mcp [project folder]
```

Starts the Morphical MCP server over stdio for AI clients (Claude Code, Cursor, VS Code, Claude Desktop …): the
catalog, manifests, the context for writing one component on one target, and `check` and `verify` results as data.
Read only. The client starts it; setup per client and the tools are in [`docs/mcp.md`](mcp.md).

### help and version

```bash
npx morphical help
npx morphical --version
```

Lists the commands; prints the installed version.

## Everyday tasks

**Add a component.** `catalog <query>`, then `export <ID>`, `check`, `generate`, let the AI tool write the missing files,
`stamp`, tests.

**Change a component.** Edit its manifest in `morphical/components/` first and bump its `version`. Then `check`,
`generate` (only the stale components need work), regenerate those files from the existing code and the manifest
diff, tests, `stamp --reviewed <ID>`, `verify`.

**Design your own component.** Write a manifest in `morphical/components/` with an ID numbered 90 to 99, following
[component-spec.md](component-spec.md). Then the same steps as above.

**Change the brand.** Edit `morphical/seed.yaml` and run `generate` again. Components follow, contrast is re-checked.

## In CI and in a pre-commit hook

```bash
npx morphical check && npx morphical verify
```

Both exit with code 1 on a problem. Add the conformance test command of your target after them. Put the generated
package folders under CODEOWNERS of whoever owns the design system.

## With an AI tool

Morphical works with any AI coding tool that can run commands. After `export`, the block in `AGENTS.md` and
`CLAUDE.md` tells the tool where the manifests are, that it must look in the catalog before writing a new component,
and that generated code is never edited by hand. For Claude Code, the Morphical plugin adds guide skills, a hook
that runs `check` after every manifest change and the MCP server; see the [guide](guide.md). Any client that speaks MCP
can use the server (`npx morphical mcp`, [`docs/mcp.md`](mcp.md)).
