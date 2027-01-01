---
name: morphical-react
description: >
  Writes and updates React components from Morphical manifests: component logic against the generated contract,
  behavior hooks, fixtures, the @morphical-generated header and conformance tests in Vitest browser mode. Use when
  generating or changing React (web) code in a project with a morphical/ folder, or when the morphical guide skill
  reaches code generation for the react target.
---

# Morphical for React

Platform part of the Morphical guide (skill `morphical`). The reference is `<morphical>/docs/targets/react.md`
together with the shared contract in `<morphical>/docs/targets.md`; read them before writing code. `<morphical>` is
two directories above this file, or `$MORPHICAL_HOME`.

Notes on single behaviors and components are in `docs/targets/react-notes.md`. Do not read it as a whole: print only those that concern
your components with `node <morphical>/tools/target-notes.mjs <ID|Name>… --target react`.

## Package

`node <morphical>/tools/project.mjs generate . --target react --into <package>` writes the template part. Layout
(section "In the project (D9)" of the platform document):

- template, never edit: `src/generated/` (tokens.css, `<Name>.css`, `<Name>.contract.ts`), `src/index.ts`,
  `test/conformance/`, `src/runtime.ts`, `test/harness.tsx`;
- yours (LLM): `src/components/<Name>.tsx` (+ own `<Name>.css` if needed), `src/behaviors/` (shared hooks),
  `src/fixtures/<Name>.fixture.tsx` when the manifest has `fixture`.

## Writing a component

Work in the dependency order printed by `check .` (layers), so dependencies already exist.

1. Read the local manifest (`morphical/components/<ID>.*.yaml`), the generated contract and the components it
   composes. The reference implementation `<morphical>/packages/react/src/components/<Name>.tsx` is a pattern,
   not a copy: the project's manifest may differ.
2. Use the contract: classes `mf-<Name>` / `mf-<Name>__<part>`, `data-<prop>` for visual props, `data-state` from
   `use<Name>Contract(props, interaction)`; visuals come from the generated CSS, not inline styles.
3. Behavior: reuse the hooks in `src/behaviors/` (presence, controllable state, collections, portal, positioning,
   dismissable layer, focus scope, scroll lock, live announcer, clipboard, i18n, form validation) as described in "Behaviors and preferences". Accessibility follows the
   manifest's roles and states translated by `morphical/platforms/react.yaml` (ARIA).
4. First line of every file you write:
   `// @morphical-generated <ID> <Name> <manifest version> inputs:HASH`, then `project.mjs stamp . --target react --model <your model id> --via morphical-react`.
5. Verify: `project.mjs generate . --target react --strict`, then `vitest run` in the package. Fix failures in the
   component, or in the manifest if the manifest is wrong (with the user's approval), never in generated files.

## Guardrails and stamped code (D11, D12)

- Before writing, read the manifest's `invariants`, `mustNot` and `rationale`. The code must satisfy every invariant and
  break no prohibition, even when the request does not mention them. If a request conflicts with one, stop and ask.
- A stamped file (`inputs:… output:…` in the header) is a build output. Change it only when `generate` reports it as
  stale, and then as a patch: start from the existing file and the manifest diff, keep everything the diff does not
  touch, do not reformat or "improve" other code. Do not touch components outside the reported impact set.
- After review and passing tests: `project.mjs stamp . --target react --reviewed <ID…> --model <your model id> --via morphical-react`,
  then `project.mjs verify .`.
- Code the manifest cannot express goes through an adapter declared in the manifest (`adapters`), implemented outside
  generated folders (e.g. `custom/`), never inline in a generated file. It is plugged in through `<MorphicalAdapters>` (runtime) and `use<Name>Adapters()` from the contract; without it
  the component renders the spec's `fallback`.

## Pitfalls

See the platform document. Most common: focus moved in a layout-effect cleanup is overwritten by React after the
commit, so focus return runs in a microtask; portals must copy `data-theme`, `dir` and `lang` from their anchor; a
composing component imports the composed one before its own generated CSS, so its rules win at equal specificity.

Fields need no code for Form validation: FormField reads the constraints from the field element. A file picker
opens through a hidden file input's `click()`, which the harness intercepts for `chooseFiles`.

Content portaled into another component's element (toasts in a ToastProvider region) bubbles React events to its own
component, not to the element it is rendered in: listen on that DOM element. Portals go into the OverlayProvider host
when there is one.

A popover anchored to a field that keeps focus (Combobox) must not return focus when it closes: the close commits in
a microtask between the input's `blur` and the next element's `focus`, so a return would undo Tab. A sticky table
header only sticks to the page when no ancestor has `overflow` other than visible: make the scroller scroll only while
the table overflows.

Count props (Grid `columns`, Truncate `lines`) have no visual property: pass them to the component's own CSS as an
inline custom property.

Parts a component renders itself (calendar days, date segments) are found by accessible name: list them in the
fixture's `names`, not `parts`. Moving focus inside a key handler fires the old element's `blur` synchronously, before
React re-renders: state its handler reads must come from refs. Calendar dates are computed and formatted in UTC.

A composer that owns another component's control (AppShell and the TopBar menu button, the SideNav in its drawer)
hands the contract down through a context the composed component exports and reads optionally, so the component
still works standalone. A focus target reached by script only (a page title with focusOnMount, the skip target) gets
`tabindex -1`, never a tab stop. Scenario steps before `render` run before the component mounts.
