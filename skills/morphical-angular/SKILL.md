---
name: morphical-angular
description: >
  Writes and updates Angular components from Morphical manifests: standalone signal components that extend the
  generated contract directive, behaviors, fixtures, the @morphical-generated header and conformance tests through the
  Angular unit-test builder (Vitest browser mode). Use when generating or changing Angular (web) code in a project with
  a morphical/ folder, or when the morphical guide skill reaches code generation for the angular target.
---

# Morphical for Angular

Platform part of the Morphical guide (skill `morphical`). The reference is `<morphical>/docs/targets/angular.md`
together with the shared contract in `<morphical>/docs/targets.md`; read them before writing code. `<morphical>` is
two directories above this file, or `$MORPHICAL_HOME`.

Notes on single behaviors and components are in `docs/targets/angular-notes.md`. Do not read it as a whole: print only those that concern
your components with `node <morphical>/tools/target-notes.mjs <ID|Name>… --target angular`.

## Package

`node <morphical>/tools/project.mjs generate . --target angular --into <package>` writes the template part. Layout
(section "In the project (D9)" of the platform document):

- template, never edit: `src/generated/` (tokens.css, `<Name>.css`, `<Name>.contract.ts`), `src/index.ts`,
  `test/conformance/`; generator runtime `src/runtime.ts`, `test/harness.ts`, `test/providers.ts` (copied on every run);
- copied once, then the project's: `package.json`, `angular.json`, `tsconfig.json`, `tsconfig.spec.json`;
- yours (LLM): `src/components/<Name>.ts` (+ own `<Name>.css` if needed), `src/behaviors/`,
  `src/fixtures/<Name>.fixture.ts` when the manifest has `fixture`.

The project's stack idioms (`morphical/platforms/angular.yaml`, `chosen`: host attributes, named content, controllable
values, selector) shape only the generated contract. Templates use contract members only (`contract().rootClass`,
`rootAttributes`, `<prop>Content`, `<prop>Control`, `<name>Selector`), so they work with every idiom.

## Writing a component

Work in the dependency order printed by `check .` (layers), so dependencies already exist.

1. Read the local manifest (`morphical/components/<ID>.*.yaml`), the generated contract and the components it
   composes. The reference implementation `<morphical>/packages/angular/src/components/<Name>.ts` is a pattern, not a
   copy: the project's manifest may differ.
2. A standalone component, `selector: <name>Selector`, `extends <Name>Contract`, `ChangeDetectionStrategy.OnPush`,
   zoneless, `ViewEncapsulation.None` with the generated CSS in `styleUrls`, host `display: contents`. The root is the
   first element inside the host (`[class]="contract().rootClass" [mfAttrs]="contract().rootAttributes"`), parts carry
   `mf-<Name>__<part>`, active states come through `interaction` and `ownValues()`.
3. Content: `children` with `<ng-content />`; named content with both forms
   (`<ng-container [mfOutlet]="footerContent()" />` next to `<ng-content select="[mfFooter]" />`, `mfPresent` for a part
   that exists only with content). A component template cannot use another Morphical component by its selector (it
   depends on the idiom): draw the composed part's markup, or use an internal building block with a fixed selector.
4. Behavior: reuse `src/behaviors/` (interactions, controllable state, presence, portal, positioning, dismissable layer,
   focus scope, roving focus, typeahead, collection, scroll lock, live announcer, clipboard, media query, i18n, form
   validation), hand-written with signals, no CDK; numbers and dates go through `Intl` directly, not Angular's locale
   pipes. A value a component gives its subtree (LocaleProvider's locale, Form's validation, AppShell's menu contract for the TopBar) goes through `domScope`
   from the runtime, not DI: projected content keeps the injector of the place it was declared. Durations are tokens
   read with `getComputedStyle` (`--mf-motion-hold-<timeout>`), never milliseconds in the code. Behaviors take element getters and read them after render. A `list` prop is a
   `readonly` array in the contract (`selectedKeys`, `value`, `pageSizeOptions`), never a joined string. Repeated items
   (tabs, options, group items, steps) are the project's elements with a fixed attribute selector (`[mfTab]`,
   `[mfOption]`, `li[mfStep]`, `[mfMenuItem]`, `[mfBreadcrumb]`, `[mfAccordionItem]`, `li[mfItemListItem]`,
   `th[mfColumn]` / `tr[mfRow]` / `[mfCell]`, `li[mfSideNavItem]` / `li[mfSideNavGroup]`, `li[mfBottomNavItem]`; a fixed selector must not repeat another component's item selector), registered in a module-level `WeakMap` and found in the projected DOM. ErrorBoundary
   guards an `<ng-template mfGuarded>` it renders itself (projected content renders outside its control). A fixture that
   needs another Morphical component creates it by class (`NgComponentOutlet`, `createComponent`), not by selector. Accessibility follows the manifest's roles and states translated by
   `morphical/platforms/angular.yaml` (ARIA).
5. First line of every file you write: `// @morphical-generated <ID> <Name> <manifest version> inputs:HASH`, then
   `project.mjs stamp . --target angular --model <your model id> --via morphical-angular`. Stamp before `generate`: the
   generator rejects the placeholder.
6. Verify: `project.mjs generate . --target angular --strict`, then `npx tsc --noEmit -p tsconfig.spec.json` and
   `npx ng test` in the package. Fix failures in the component, or in the manifest if the manifest is wrong (with the
   user's approval), never in generated files.

## Guardrails and stamped code (D11, D12)

- Before writing, read the manifest's `invariants`, `mustNot` and `rationale`. The code must satisfy every invariant and
  break no prohibition, even when the request does not mention them. If a request conflicts with one, stop and ask.
- A stamped file (`inputs:… output:…` in the header) is a build output. Change it only when `generate` reports it as
  stale, and then as a patch: start from the existing file and the manifest diff, keep everything the diff does not
  touch, do not reformat or "improve" other code. Do not touch components outside the reported impact set.
- After review and passing tests: `project.mjs stamp . --target angular --reviewed <ID…> --model <your model id> --via morphical-angular`,
  then `project.mjs verify .`.
- Code the manifest cannot express goes through an adapter declared in the manifest (`adapters`), implemented outside
  generated folders (e.g. `custom/`), never inline in a generated file. It is plugged in through `provideMorphicalAdapters()` (runtime) and `inject<Name>Adapters()` from the contract; a node adapter returns a standalone component rendered with `NgComponentOutlet`, params as inputs; without it
  the component renders the spec's `fallback`.

## Pitfalls

See the platform document. Most common: signal inputs are not set in the constructor (decide on the first read or
effect run); projected content cannot be cloned with extra props, so attributes go onto the projected element after
render; a component member must not share a name with a contract input or output (SkipLink's `skip`); a `computed` that
`ownValues()` reads must not read `contract()` (a cycle); the test builder shares one page across files
(`isolate: false`), so a behavior must leave no listener, layer or timer behind on destroy. Destroying a component removes only its host: a node it moved elsewhere (into a portal
region or a shared layer container) must be removed by the component itself.

Count props (Grid `columns`, Truncate `lines`) have no visual property: pass them to the component's own CSS as an
inline custom property.
