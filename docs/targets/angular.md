# Angular (web)

Reference target for Angular 22 (profile `core/platforms/angular.yaml`). Angular is a **stack on the web**, not a
platform of its own: the DOM contract, the token and component CSS and the WAI-ARIA semantics are the same as
[React](react.md). The shared generator contract, input hash, platform profiles and conformance results are in
[targets.md](../targets.md). The MVP is complete on Angular: all 34 MVP components plus the first phase 1 components
(258 components after session F6, 1820 scenarios, all full, no debt; Status table in [targets.md](../targets.md#status)).

## Stack

- Angular **22.3**, standalone components, signal APIs (`input()`, `input.required()`, `output()`, `model()` for
  controllable values with the default idiom), `ChangeDetectionStrategy.OnPush`, **zoneless**
  (`provideZonelessChangeDetection()`, no zone.js).
- Selector by default `mf-<kebab-name>` (`mf-box`, `mf-visually-hidden`); a project can change the prefix or use an
  attribute selector ([Stack idioms](#stack-idioms)). Components take it from the contract (`selector: boxSelector`).
- `packages/angular` is its own npm root with its own `package-lock.json`, not a workspace of the repository:
  Angular 22 needs TypeScript 6.0, the React package uses TypeScript 7. Install with `npm ci --prefix packages/angular`.

## Layout

| Path in `packages/angular` | Who | Commit |
|---|---|---|
| `src/generated/tokens.css` | template, the same content as React's `tokens.css` | no |
| `src/generated/<Name>.css` | template, the same as React's (`componentCss` in `tools/generate/react.mjs`) | no |
| `src/generated/<Name>.contract.ts` | template: metadata, prop types, defaults, states, abstract directive `<Name>Contract` | no |
| `src/index.ts` | template (components with an implementation) | no |
| `test/conformance/<ID>.<Name>.test.ts` | template (scenarios) | no |
| `src/components/<Name>.ts`, optional `<Name>.css` | LLM, header with hash | yes |
| `src/behaviors/`, `src/fixtures/<Name>.fixture.ts` | LLM, header with hash | yes |
| `src/runtime.ts`, `test/harness.ts`, `test/providers.ts` | by hand, part of the generator | yes |
| `package.json`, `angular.json`, `tsconfig.json`, `tsconfig.spec.json` | by hand | yes |

## Component contract

The DOM under the component is the React contract, unchanged:

| Element | Form |
|---|---|
| Host | `<mf-<kebab-name>>` with `display: contents`: it has no box and no role, so it does not change layout or semantics |
| Root | the first element inside the host, the same tag as React (`platforms.react.element`, or the `as` prop), class `mf-<Name>` |
| Anatomy part | class `mf-<Name>__<part>` |
| Props the visuals depend on | `data-<prop>` on the root, the default value written out too |
| Active states | `data-state` on the root, a space-separated list |

Why the root is inside the host and not the host itself: the generated CSS and the harness rely on the root being a
native element (`div`, `span`, `p`, later `button` and `a`) with its implicit role and display. A custom element host is
`display: inline` and has no implicit role, and Text picks its element at runtime (`as`). With a layout-transparent host
the CSS is reused byte for byte and the scenarios check the same element on both stacks. What happens to a `class`,
`id`, `aria-*` or `data-*` attribute written on the host is the `hostAttributes` idiom: by default it is forwarded to the
root. With the `attribute` selector idiom the host is an element of the project's choice (`<div mfBox>`), still
layout-transparent, and the root stays inside it, so Text's `as` keeps working.

**`<Name>.contract.ts`** exports the same metadata as the React contract (`<name>Meta`, `<name>Defaults`, `<name>Classes`,
`<name>Parents`, `<name>States`, `<name>DataProps`, `<Name>Interaction`, `<name>ItemState` for repeated parts) plus:

- `<Name>Props`: the inputs with the spec types (`children` excluded). A node prop other than `children` is `MfContent`
  (`TemplateRef | string`), an icon is `IconName`, a list `readonly string[]` (`readonly number[]` for integer items),
  `default: null` adds `| null`.
- `<name>Idioms` (the idioms the contract was generated with) and `<name>Selector` (the component selector).
- `<name>Inputs` (input names), `<name>Outputs` (spec event → output name), `<name>Models` (spec events emitted by a
  `model()` with the bare value → payload key) and `<name>Slots` (named content → marker attribute) for the harness.
- `<Name>Adapters` and `inject<Name>Adapters()` for a spec with `adapters` (D13). The app provides implementations once
  with `provideMorphicalAdapters({ Icon: { iconArtwork: () => BrandIcon } })` in its (or a route's) providers; a child
  injector adds to the parent. An adapter that returns a node returns a standalone component, which the component
  renders with `NgComponentOutlet` and the adapter's params as its inputs (so it declares them as inputs). Test
  implementations are a static `adapters` property of the fixture class; a scenario with `adapters: [name]` plugs them in.
- With the `content-projection` or `both` idiom, a marker directive `<Name><Prop>Slot` per named content
  (`[mfFooter]`), exported from `src/index.ts`.
- `@Directive() abstract class <Name>Contract` with one signal input per prop (`input.required()` for a required prop,
  `input(default)` otherwise; a boolean or number with a concrete default gets `booleanAttribute` / `numberAttribute`,
  so `<mf-text truncate>` works; a controllable prop is a `model()` with the `model` idiom), one `output()` per spec
  event, and the protected members `interaction` (a signal the component sets from its behaviors), `classes`,
  `ownValues()` (values the component owns that replace inputs in the contract, such as the displayed value of an
  uncontrolled prop), `<prop>Control` per controllable prop (`MfControl`: the bound value and `emit(next)`, the same
  whatever the idiom), `<prop>Content` per named content (`MfContent | null`) and `contract` (`computed`: props with
  defaults, active states after suppression, `dataAttributes`, plus `rootClass` and `rootAttributes` for the root).
  With `hostAttributes: forward` it also has a `class` input and the forwarded host attributes. A prop named like a
  member (`contract`, `interaction`, `classes`, `class`, `hostAttributes`, `ownValues`) stops generation with an error.

Outputs drop the `on` prefix of the spec event (Angular convention): `onPress` → `press`, `onOpenChange` → `openChange`,
so a controllable `open` becomes a `model()` whose own output `openChange` is the spec event (`model` idiom, when the
event payload is just the value; otherwise the prop falls back to an input and the output).

The component extends the contract and renders the root:

```ts
@Component({
  selector: boxSelector,
  imports: [MfAttrs],
  template: `<div [class]="contract().rootClass" [mfAttrs]="contract().rootAttributes"><ng-content /></div>`,
  styleUrl: '../generated/Box.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class Box extends BoxContract {}
```

- **`MfAttrs`** (`src/runtime.ts`) applies the record of root attributes (data attributes and forwarded host
  attributes) and removes the ones that dropped out, because Angular has no attribute spread.
- **Named content** (a node prop other than `children`): the template has both forms, so it is the same with every
  idiom: `<ng-container [mfOutlet]="footerContent()" />` (runtime `MfOutlet`, a template or text) next to
  `<ng-content select="[mfFooter]" />`. A part that exists only while it has content gets `mfPresent` (runtime
  `MfPresent`, removes the element while it holds no element or non-blank text).
- **Styles:** `styleUrl` / `styleUrls` with the generated CSS (and the component's own `<Name>.css`) and
  `ViewEncapsulation.None`: the CSS is global, layered (`mf-reset`, `mf-base`, `mf-variants`, `mf-states`) and keyed on the
  contract classes, exactly as on React. Emulated encapsulation would rewrite the selectors and break the shared contract.
  An application loads `src/generated/tokens.css` once as a global stylesheet (`styles` in its `angular.json`).
- **Content:** `children` is projected with `<ng-content />`. When the root element depends on an input (Text `as`),
  the content goes through `<ng-template #content><ng-content /></ng-template>` and `ngTemplateOutlet` in each branch,
  because Angular projects content only once.

## Stack idioms

The profile's `idioms` ([targets.md](../targets.md#platform-profiles-and-conformance-results-d8)) let a project shape the
API so the components fit its own code. The core sets only defaults; the project records `chosen` in
`morphical/platforms/angular.yaml`, a component can override in `platforms.angular.idioms`.

| Idiom | Options (default first) | What changes in the contract |
|---|---|---|
| `hostAttributes` | `forward`, `host`, `none` | `forward`: a `class` input merged into `rootClass`, `id` / `aria-*` / `data-*` on the host moved to the root (`forwardHostAttributes`, a `MutationObserver` picks up bound ones). `host`, `none`: attributes stay on the host, no `class` input |
| `namedContent` | `template-input`, `content-projection`, `both` | an `MfContent` input per named content, a `[mf<Prop>]` marker directive, or both (the input wins) |
| `controllableValues` | `model`, `input-output` | `model()` with `<prop>Change` (`[(checked)]`), or an input plus the spec event as an output with the spec payload |
| `selector` | `{ kind: element, prefix: mf }`; `kind: attribute`; any lowercase `prefix` | `<name>Selector`: `mf-text-field` or `[mfTextField]` |

Component templates use only the contract members (`rootClass`, `rootAttributes`, `<prop>Content`, `<prop>Control`,
`<name>Selector`) and therefore do not change with an idiom; only the regenerated contract does. Marker attributes of
named content always use the `mf` prefix (an `ng-content select` is a literal in the template). Every idiom option is
covered by `npm run test:angular:idioms` (`tools/test-angular-idioms.mjs`): it copies the profiles with `chosen` set to
non-default values, regenerates the Angular part and runs the typecheck and the whole suite, in two variants that
together use every option, then restores the default generation. `test/idioms.test.ts` (by hand) checks what the
scenarios do not observe (selector, host attributes) against the idioms the contract was generated with.

## Behaviors and deviations

Notes on single behaviors and components are in [angular-notes.md](angular-notes.md); `npm run notes -- <ID|Name>… --target angular` prints
those that concern a component and its dependencies.

- **Composition inside a template:** a component template cannot use another Morphical component by its selector (it
  depends on the `selector` idiom), so composed parts are drawn with internal building blocks with a fixed attribute
  selector (`svg[mfIconGlyph]` in `Icon.ts`, `span[mfSpinnerGlyph]` in `Spinner.ts`) or with the part markup itself:
  Button, Link, Checkbox (icon and spinner parts), FormField and TextField (the label, error and helper text markup of
  Label, ErrorMessage and HelperText, ids and field attributes from `fieldIds` / `fieldAttributes` in `FormField.ts`).
  TextField renders FormField's root and parts itself (`mf-FormField mf-TextField`, as React's composed DOM).
- **Projected trigger (Tooltip OVL-02, Popover OVL-01):** the trigger is the component's projected child. Angular
  cannot clone it with extra props, so after render the component takes the first element child of its
  layout-transparent host and attaches the listeners and ARIA attributes to it (Tooltip: hover, focus, press,
  `aria-describedby`; Popover: click toggle, `aria-expanded`, `aria-haspopup`, `aria-controls`). The bubble / panel is in
  the template after `<ng-content />` and moves to its layer with `MfPortal`.
- **Scope through the DOM (`domScope` in `src/runtime.ts`):** a value a component hands to its subtree (LocaleProvider's
  locale, Form's validation). Projected content rendered from another view (a fixture part, a template outlet) keeps the
  injector of the place it was declared, so DI does not reach the component it is projected into (the same reason as the
  Tabs `WeakMap`). `provide(value)` registers the provider's host element in a module-level `WeakMap` in the constructor
  (no attribute: `hostAttributes: forward` would move a `data-*` attribute to the root); `consume()` returns a signal with
  the nearest registered ancestor of the consumer's host, looked up after render and again whenever a provider renders
  or is destroyed (a consumer rendered before the provider it is projected into).
- **Components moved into `projectableNodes`** of another one must not be created through the `ViewContainerRef` around
  it: Angular re-inserts the container's own views and takes them back out. Use `createComponent` and
  `ApplicationRef.attachView` (the DensityProvider and LocaleProvider fixtures).
- **Parts with fixed selectors for composing text (E8):** `mf-heading-part`, `mf-link-part`, `mf-list-part`, `mf-blockquote-part`,
  `mf-table-part` and `mf-scroll-area-part` hold the whole markup and behavior of their component (`props`, `partClass`,
  `partAttributes`; Heading also `partId`, List `start`, Table `tableClass`), and the component itself only draws its part. Use
  them for content that is projected (Markdown, UserCard, CodeBlock).
- **Props of a composed component:** never write a literal of `<Name>Props` with node props, they are missing with the
  content-projection idiom; pass `contract().props`.

## Conformance tests

Tests run through the official **Angular unit-test builder** (`@angular/build:unit-test`, `ng test`) with the Vitest
runner in **browser mode** (`browsers: ["chromiumHeadless"]`, `@vitest/browser-playwright`), so focus, Tab, hover,
computed styles and dimensions are real, as on React. The builder compiles the components AOT with `strictTemplates`
(template type errors fail the run), `test/providers.ts` adds `provideZonelessChangeDetection()`, the viewport is
1280 × 800 (`browserViewport`). The builder needs a `build` target in `angular.json`; it is a minimal
`@angular/build:application` used only for its options. The analog.js Vite plugin was not needed: the official builder
ran Vitest 5 browser mode, CSS layers and the Playwright keyboard without workarounds.
Run: `npm run test:angular` (generation with `--strict`, `tsc` typecheck, `ng test`). The browser is the same Playwright
Chromium as for React.

The generated tests are the React ones with a different import line: the step translation is shared (`stepCode` in
`tools/generate/react.mjs`, called with the `angular` profile). `test/harness.ts` has the API of
`packages/react/test/harness.tsx` and the same DOM-level steps and checks (tables in [react.md](react.md#conformance-tests));
only mounting differs:

- `mount` creates a scene component (`data-theme="light"`, a focus start point, the token CSS as its global style) with
  `TestBed`, then the fixture and the component under test with `createComponent` and attaches them to the
  `ApplicationRef`. It fails when the token CSS is not loaded, so a style check cannot pass by comparing two empty values.
- Given values: `children` is projected into the wildcard `ng-content` slot (text, or the nodes of a fixture template),
  named content without an input (`content-projection` idiom) into its marker slot (`<name>Slots`), every other value is
  set with `setInput`. A spec event is subscribed on its output (`<name>Outputs`); a `model()` output emits the bare
  value, which the harness wraps into the spec payload (`<name>Models`).
- A component without the wildcard `ng-content` but with an input `items` (AvatarGroup, TreeView) gets `children` as data from the
  static `values` of the fixture class.
- `setProps` = `setInput` + change detection. New `children` replace the projected nodes in the place where they are, as `@if` and
  `@for` in an app do. This works only for content the component leaves where it was projected, such as templates
  (DataGrid). Projected named content cannot be replaced, `setProps` then fails with an error.
- `unmountComponent` (the `unmount` step of a scenario) destroys the component under test and its projected content
  views, the fixture stays; `unmount` then cleans up the rest.
- A scenario with steps before `render` (resize, focus on a scene element) mounts with `{ deferred: true }`: the scene and
  the fixture are rendered without the component, and `render()` (the render step) creates it (as on React).
- `expectFocused(…, false)` passes when the target is not in the tree (the items of a closed group).
- `unmount` destroys the component, the fixture views, the fixture and the scene and resets `TestBed`.

**Fixture** (`src/fixtures/<Name>.fixture.ts`, default export): a standalone component. Each spec fixture part is an
`<ng-template mfPart="<name>">` (directive `MfPart` from the runtime); the harness renders it where a scenario uses the
part in a node prop. `<ng-template mfPart="field" mfPartValue="mf-field">` makes the part a string (a string prop that
refers to a scene element by id). The scene markup around `<ng-content />` is where the component under test goes;
elements a scenario targets carry `data-fixture="<name>"`. The fixture host is `display: contents` as well.

The accessible name of an element with no name of its own whose role reads its content (`generic`, `listitem`, `term`,
`definition`, `paragraph`) is the text of its accessible descendants, as a screen reader reads it. `centeredOn` compares
centers on the axis on which target and `of` do not overlap; a target inside `of` (a Container in the viewport) is
compared horizontally. A `fill` width resolves against the target's layout box (see the style probe below). Count props (Grid `columns`, Truncate `lines`) have no visual
property: the component passes them to its own CSS as an inline custom property (`--mf-grid-columns`).
Named test sources in `given` (`test-image-ok`, `test-image-missing`) are resolved by the harness to a local data URL
(a 4 × 3 PNG, and one that fails to decode). `type` first moves the caret of a focused text field to the end of its
text, as a person continues typing (programmatic focus leaves a textarea's caret at the start).
Named test files in `drop` and `chooseFiles` (`test-file-text`, `test-file-image`, `test-file-large`) are created by
the harness as `File` objects with the spec's name, type and size (the shared `stepCode` translates the two actions to
`h.drop` and `h.chooseFiles`, as on React). `drop` dispatches `dragenter`, `dragover`
and `drop` with a `DataTransfer` holding the files on the target; `chooseFiles` clicks the target and intercepts the
file picker it opens (a click on an `input type=file`, or `showPicker()`), sets the input's files and fires `input` and
`change` instead of the system dialog; it fails when the target opens no picker.
`drag` is the same as on React ([react.md](react.md)): synthetic pointer events in small steps with the pointer capture kept by the
harness, a click after the release, `hold` released by a `pointerUp` step.
`navigator.clipboard` is a test stub in the harness (`testClipboard`): headless Chromium denies clipboard writes without a
permission. A `width: hug` check compares the target with a copy of itself sized `fit-content` in the same parent (an
empty probe has nothing to fit).
The style probe is an absolutely positioned helper in the target's parent. When the target's layout box (the nearest
ancestor that is not `display: contents`, so not the component host) is not positioned, the probe sits in an absolute
holder of that box's content size, so a `fill` (100 %) resolves against the same box as the target in flow (the same
as React's harness; a spec no longer needs a positioned fixture area for a `fill` check, Sparkline has none).

## Pitfalls

- Known gap: the generator and `test-one` reject `inputs:HASH` in the header of a CSS file ("missing header"), so component CSS gets its
  header only after stamping.
- TypeScript: Angular 22 accepts only TypeScript `>=6.0 <6.1`. Do not move the package into the root workspace.
- npm 11 does not run install scripts unless approved (esbuild, lmdb warn); the builder works without them because
  esbuild ships its binary as an optional dependency.
- The lockfile must be written on Linux: a lockfile written by npm on macOS lacks nested `@emnapi/*` entries of the wasm
  fallbacks (oxc-parser, rolldown) and `npm ci` on the Linux CI rejects it. After a dependency change run
  `docker run --rm -v "$PWD":/w -w /w node:22 npx -y npm@11 install --package-lock-only --ignore-scripts` in
  `packages/angular`; the result installs on macOS as well.
- A component member must not share a name with a contract input (`level`, `label`, `mode`): TS2416. Helper signals of the template get a distinct name (`headingLevel`, `lineLabel`, `themeMode`).
- A `computed` that `ownValues()` reads must not read `contract()` (the contract reads `ownValues`): "Detected cycle in
  computations". Read the inputs directly (Pagination's page count).
- A fixture without a `Scene` still needs an `<ng-content />`: the harness inserts the component before the projected anchor.
- Projecting into `ng-content` inside `@if` / `@switch` branches projects only into the first rendered branch: use the
  `ng-template` + `ngTemplateOutlet` pattern above.
- Signal inputs are not set in the constructor: a behavior that needs the first value (controlled or not, present on
  mount) decides on the first read or the first effect run, not at construction.
- A `model()` has no `<prop>Change` property on the instance (the output is the model signal itself): the harness
  subscribes to the model when the output name is missing (`<name>Models`).
- Angular has no public API to ask whether an output has a listener; `hasListeners` reads the private `listeners` field
  of `OutputEmitterRef` (the long-press rule of BHV-01). Check it after an Angular upgrade.
- A directive input named like a native property (`disabled`) captures the `[disabled]` binding of the element it sits on:
  behavior directive inputs carry the `mf` prefix (`mfDisabled`).
- The unit-test builder runs Vitest with `isolate: false`: all test files share one page and module state (the
  dismissable layer stack, the input modality tracker, document listeners). A behavior with module-level state must
  leave nothing behind on destroy (leave the stack, remove listeners and portal containers).
- Moving a node Angular rendered is safe (the DOM renderer removes nodes with `node.remove()` wherever they are), but
  only after the view is inserted: a directive that moves its element in the constructor is moved back when the
  embedded view's root nodes are inserted, so `MfPortal` moves it in `afterNextRender`.
- A `model()` whose spec event payload key differs from the prop (`selectedKeys` → `{ keys }`, `selectedKey` → `{ key }`):
  the harness finds the model by the output name without `Change`, not by the payload key.
- Chromium keeps the sequential focus navigation starting point where a removed focused element was. With one shared
  page, the first Tab of a test could start in the previous test's removed layer (this was the intermittent failure of
  SYS-01 `switch-keeps-focus`): `mount` focuses and blurs the scene's focus start before creating the component.
- DI does not reach projected content rendered from another view (fixture parts, template outlets, a project's
  `ngTemplateOutlet`): a component that gives something to its subtree uses `domScope` (runtime), not a provider token.
- A fixture that needs another Morphical component creates it by class (`NgComponentOutlet` with `inputs` and
  `content`, or `createComponent`), never by its selector, which depends on the `selector` idiom (LocaleProvider and Form
  fixtures).
- Destroying a component removes only its host element from the DOM (the nodes of its views are not removed one by one):
  a node the component moved outside its host (a toast root in the provider's region, an element in a shared layer
  container) must be removed by the component on destroy.
- A fixture that controls a component created by class and follows its `model()` change must set the new input value
  after the emission (`queueMicrotask`): `modelControl` restores the bound value right after emitting.
- Targets inside another component's template (a toast's root and close button) cannot carry `data-fixture` from the
  fixture with every `hostAttributes` idiom: the ToastProvider fixture marks them by their title after render; the
  OverlayProvider fixture uses its own content elements inside the Dialog and Popover as `dialogPanel` and `popoverPanel`.
- Angular's template parser implicitly closes an open `li` when another `li` starts inside it (HTML's optional end tag
  rule), so nested list items need their own `ul` in between (SideNav groups).
- A template reference variable named like an input (`#title` next to a `title` input) shadows the input in the
  template: "This expression is not callable".
- A fixture element before the component that a scenario focuses before render (`before`) has tabindex -1, otherwise the
  first Tab lands on it.
- Parts drawn inside composed components that move between places (a TopBar's menu button, a SideNav in the drawer's
  layer) are marked by the fixture with a `MutationObserver` on the document (AppShell, SideNav, BottomNav fixtures).
- A `title` attribute on an element whose role takes no name from its content (`time`, a generic span) becomes its
  accessible name: put a hover text on an inner element (RelativeTime).
- SVG parts get their paint from CSS `stroke` / `fill` in the component's own CSS; the generated `border-*` and
  `background-color` of an SVG part are what the style scenarios read, so both must name the same token (Sparkline).
- `hidden-but-present` (PRI-14) passes even with `display: none`, because the name is computed from the DOM;
  `reachable-by-tab` is the scenario that catches it (same on React).

- Rows that a component draws with `@for` and then moves into a popover must be tracked by key (`track o.key`), never by
  object. A recomputed options array otherwise recreates the rows, and Angular inserts them before a node that has moved
  away (NG05106).
- Replacing a focused element during rendering fires `focusout` while the state has already changed. A `focusout` handler
  that means "the user left" must ignore the element being replaced (InlineEdit's pencil).
- `focusout` without `relatedTarget` also fires when the window loses focus. `document.activeElement` is then still inside
  the component, and this is not leaving the field.
- A value reported through an output is followed by new inputs only in the next pass. To react to what the app set in its
  handler (`saving`, `errorMessage`), set a signal and decide in an `effect`, not right after `emit`.
- The native `change` event of an inner input bubbles to a listener of an output named `change`. Stop it on the internal
  part (MaskedInput, PhoneInput).
- A method must not be named like an event without its `on` (`save` for `onSave`): with some stack idioms the contract has an
  output of that name.
- Text fields must not reformat or split text while `isComposing`; do it on `compositionend`. Android sends no usable
  `keydown`, so separators are read from the `input` event.
- `mf-close-button-part` styles its own hover, focus ring and disabled look; `data-state` in `partAttributes` overrides them.
  Until 2026-12-28 the composing component had to pass it, and close buttons that did not had no focus ring while every
  scenario passed.
- A component that draws another component's markup also sets that component's data attributes (ContextMenu sets Menu's
  `data-size`). Its own contract emits only the attributes its own `visual` uses.
- A tooltip opened by keyboard focus is the top dismissable layer and takes the first Escape. A modal that puts focus on an
  icon button handles Escape on its root (Lightbox).
- A controlled value changes only after change detection. In a drag keep the last reported value and commit that one, not
  the bound value.
- Item directives must not be named like an attribute-idiom selector of their component: `[mfChoiceCardItem]`, not
  `[mfChoiceCard]`.
- A part nested in a portal part (`parent: popover`) does not see the root: the generated rules start at the portal part and
  expect the state and the prop attributes on the part itself (`data-state` of DateRangePicker's panel, `data-size` of
  Combobox's empty text).
- `linkedSignal` recomputes on every change of what its source reads, also when the result is the same. A source that reads
  `props()` goes through a `computed` string first, otherwise any other prop turns the calendar back to its first month.
- The harness reads a missing `aria-disabled` as `disabled: false`, unless the control is natively disabled.
- A percentage `block-size` is zero in a flex row of automatic height: a rule or line beside a text needs `block-size: auto` and
  stretching. No scenario notices a line of height zero.
- `[value]` on an email or url input must not write an equal value back: the browser strips white space from the value, so the write moves
  the caret and scrambles the typed text. Use the directive `mfInputValue` (InputGroup, TextField).
- A component's own members must not be named like an event (`change`, `navigate`): with the `input-output` idiom the contract declares an
  output of that name.
- A fixture can declare `static removedBy = 'onDismiss'`: the harness then destroys the component after that event, as an app would.
- Navigation to a fragment does not work inside the iframe of Vitest: dispatch `beforematch` to test the search in the page.
- The harness resolves test image names only in given props. A fixture with projected pictures embeds the data URLs itself.
- An `@if` block with more than one root node goes to the default slot as a whole. Give each named slot its own `@if` with one root
  (`ngProjectAs` on it).
- A subclass part can replace a `<prop>Control` only when the base reads it lazily (`{ value: computed(() => this.xControl.value()) }`),
  otherwise the base keeps its own control.
- The load order of component CSS varies, so a rule over a composed component needs a higher specificity (a doubled root class).
- A scrolling body cuts focus rings: let it reach past its edges by the width of the ring (MiniCart, CookieConsent).
- `viewChild` must be a direct member of the class (NG8110).
- `composedOutputs(outputs, models, handlers)` in `runtime.ts` listens to the events of a composed component in both idioms of
  controllable values. Parts composed by others have a fixed selector (`mf-select-field-part`, `mf-card-part`, …), so they do not
  depend on the selector idiom.
- A controlled text field takes back what the app did not accept with `restoreInput()` (`behaviors/controllableState.ts`), after the render that brings the
  app's new value. Writing the old value at once moves the caret to the end; `test/typing.test.ts` checks it.
- Options moved into an open list leave a comment in their place (`core.place` of the collection), otherwise Angular throws NG05106 when the
  app changes them.
- The same `<ng-content>` slot cannot be written twice, the last one wins: put it in one `ng-template` and render that with `ngTemplateOutlet`.
- `.a > .b` does not match across the host of a `mf-*-part` (`display: contents`): use a descendant selector.
- Moving blocks of `@for` loses the focus: restore it after the render (AddressInput).
- `hostAttributes` does not exist in every idiom, read `contract().rootAttributes`.
- `isFocusVisible()` starts to watch on its first call, so call it in the constructor.
- The CSS of Image is in the layer `mf-variants`: a composing component overrides it there.
- Angular adds the styles of a component when it is first created, so moving `styleUrls` into a part changes their order: a rule that overrides another component needs a higher specificity, not a later place.
- `scrollIntoView` in a floating panel belongs into an `afterRenderEffect` registered after `positioning()`. Before that the panel lies at the end of the page and the whole page scrolls there.
- An optional row in a named slot of a part: wrap the `@if` in `<ng-container ngProjectAs="[slot]">`.

## In the project (D9)

`node <morphical>/tools/project.mjs generate <project> --target angular --into <folder>` generates the template part
from the project's local manifests. The package folder has the layout of `packages/angular`:

| Path in `<folder>` | Who | Commit |
|---|---|---|
| `src/generated/` (tokens.css, `<Name>.css`, `<Name>.contract.ts`) | template | no |
| `src/index.ts`, `test/conformance/` | template | no |
| `src/runtime.ts`, `test/harness.ts`, `test/providers.ts` | part of the generator, copied on every `generate` | no |
| `package.json`, `angular.json`, `tsconfig.json`, `tsconfig.spec.json` | copied on the first `generate`, then they belong to the project | yes |
| `src/components/`, `src/behaviors/`, `src/fixtures/` | the project's LLM, header with hash (`stamp`) | yes |

The project needs the dependencies of `packages/angular/package.json`: `@angular/core`, `@angular/common`,
`@angular/platform-browser`, and for tests `@angular/build`, `@angular/cli`, `@angular/compiler-cli`, `vitest`,
`@vitest/browser-playwright`, `playwright`, `dom-accessibility-api` and TypeScript 6.0. Tests: `ng test` in the package
folder. In an existing Angular workspace, add the `test` target of `packages/angular/angular.json` to the library's
project instead of copying the file.
