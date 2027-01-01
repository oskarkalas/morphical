# Angular (web)

Reference target for Angular 22 (profile `core/platforms/angular.yaml`). Angular is a **stack on the web**, not a
platform of its own: the DOM contract, the token and component CSS and the WAI-ARIA semantics are the same as
[React](react.md). The shared generator contract, input hash, platform profiles and conformance results are in
[targets.md](../targets.md). The MVP is complete on Angular: all 34 MVP components plus the first phase 1 components
(245 components after session F5, 1747 scenarios, all full, no debt; Status table in [targets.md](../targets.md#status)).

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

- **VisuallyHidden (PRI-14):** the same clipping declarations as react-aria `useVisuallyHidden` as an inline style on the
  root (no `display: none`, `visibility` or `aria-hidden`), removed while focus is inside when `revealOnFocus` is set
  (`focusin`, `focusout` with `relatedTarget`).
- **Icon, ErrorMessage:** the icon drawing is the internal `svg[mfIconGlyph]` component in `Icon.ts` (the icon set from `generated/icons.ts`, [icons.md](../icons.md), as path, circle, line, rect, polyline, polygon and ellipse elements, so the package needs no icon library); ErrorMessage draws its icon part with it instead of the `Icon` component, whose selector depends on the idiom. It also asks the `iconArtwork` adapter and draws its component in a `foreignObject`, so an adapter changes the icons inside other components too.
- **Spacer, Text:** their own CSS (`flex` for Spacer, truncation for Text) is the same file content as on React.
- **Media query (BHV-23, `src/behaviors/mediaQuery.ts`):** reads the breakpoint token custom properties and `matchMedia`; compact until
  measured. Used by Show. `containerSizeClass(element)` gives the size class of an element's own width (MasterDetail), null
  before the first measurement, so the first layout can be told from a change.
- **Groups (D4):** BHV-01 interactions gained the `hostDisabled` and `hostKeys` signals (group items add the group's disabled state and
  keys). `MfCloseButtonPart` gained the `icon` and `pressed` inputs (reused for remove, password toggle and clear); Icon has `eye` and
  `eyeOff`. Group items use fixed selectors like Tabs: `[mfGroupCheckbox]`, `[mfRadio]`, `[mfToggleItem]`, `[mfSegment]`. InputGroup's
  markup is the shared internal component `mf-input-group-part`. The harness reads `input[type=password]` as role textbox.
- **Behaviors** are hand-written with signals, without `@angular/cdk` (the package has no CDK dependency): the CDK a11y
  helpers do not give the BHV-01 press model, and the CDK overlay does not fit the DOM contract (one shared
  `.cdk-overlay-container` with its own z-index and stylesheet instead of a container per layer that inherits the theme).
  They are LLM files in `src/behaviors/` with a header like components. Behaviors that need elements take getters
  (`() => this.panel()?.nativeElement`, a view query or a projected trigger) and read them in an `effect` or
  `afterRenderEffect`, so content mounted later (a portal) is picked up:
  - **Interactions (BHV-01)**, `behaviors/interactions.ts`: the directive `MfInteractions` on the interactive element
    (`<button mfInteractions [mfDisabled] [mfBlocked] (mfPress)="press.emit($event)" (mfInteraction)="interaction.set($event)">`).
    Pointer events give press start / end / press on release over the element (leaving cancels, returning restores,
    `pointercancel` ends without a press; touch and pen are tested by the point, they keep their target under implicit
    capture); Enter / Space press on key down and fire on key up (`mfKeys`: `enter` for links, `space` for a checkbox), the
    native click they cause is consumed; a click without a pointer or key is a `virtual` press (assistive technology).
    Hover only from a mouse or pen pointer. focusVisible from a document-level input modality tracker (focus not preceded
    by a pointer). `mfBlocked` (Button loading) keeps the states and focus but fires nothing and prevents the click's
    default. Long press only when the component's `longPress` output has a listener (`hasListeners`, see Pitfalls).
    `MfHover` is the hover part alone (TextField's frame, where Enter and Space belong to the input).
    `pointerDrag` is the drag part alone, for a handle: under the slop the release stays an ordinary click, past it the
    pointer is captured and the click derived from the release is swallowed, also after a cancel by Escape.
  - **DragDrop (BHV-16), Sortable (BHV-17)**, `behaviors/dragDrop.ts`, `behaviors/sortable.ts`: one operation for the
    drag, the keys and press then press. Targets are found from the rectangles measured at pick up, moved with the
    container while it scrolls. While a row waits for a press on a target, `pointerdown` and `click` on the targets are
    stopped in the capture phase, because `MfInteractions` in a row would act before the click. The preview is a
    transform per item (`shift(key)`), the order changes on the drop.
  - **Resizable (BHV-18)**, `behaviors/resizable.ts`: the size in percent over `controllableState`; a drag remembers the
    last size it reported, because a controlled value may not follow.
  - **Virtualization (BHV-19)**, `behaviors/virtualization.ts`: the window from the native scroll position and measured
    sizes. New rows are measured in the frame they appear in (`afterRenderEffect`), later changes by a ResizeObserver;
    the scroll position is corrected when something before the first row in view changes (`overflow-anchor: none`).
  - **InfiniteLoading (BHV-21)**, `behaviors/infiniteLoading.ts`: asks after render, once per batch.
  - **ControllableState (BHV-02)**, `behaviors/controllableState.ts`: `controllableState(this.<prop>Control, () => default)`
    returns the displayed `value` signal and `set(next)`; the mode is fixed on the first read, because signal inputs are not
    set yet in the constructor. It works the same with both `controllableValues` idioms (`MfControl`). A controlled
    TextField resets the input's DOM value after typing (in the next render), because the property binding does not change.
  - **Portal (BHV-03)**, `behaviors/portal.ts`: the directive `MfPortal` on the floating element
    (`<div mfPortal="tooltip">`). After the first render (`afterNextRender`, write phase: the view is inserted into the DOM
    after the directive is created) the element moves into a `div[data-mf-layer]` container at the end of body
    (`z-index: var(--mf-layer-<layer>)`) that copies `data-theme`, `data-brand`, `data-density`, `dir` and `lang` from where it was
    rendered and tracks them; the container is removed with the directive. Bindings and listeners stay with the node.
    Inside an OverlayProvider (SYS-06) the element goes into the provider's container for its layer instead (the provider
    registers its host with `provideLayerHost`; the portal finds it by DOM ancestry from where the element was rendered)
    and is removed itself on destroy, since the container is shared.
  - **Positioning (BHV-04)**, `behaviors/positioning.ts`: `positioning(options, anchor, floating, arrow?)`, the React
    algorithm in an `afterRenderEffect` with `onCleanup` (scroll, resize, ResizeObserver).
  - **DismissableLayer (BHV-05)**, `behaviors/dismissableLayer.ts`: `dismissableLayer(options, el, trigger?)`, one
    module-level stack of layers; a layer joins while `active()` is true. Escape and outside presses as on React, blur via
    a document `focusout` listener.
  - **FocusScope (BHV-06)**, `behaviors/focusScope.ts`: `focusScope(options, container)` and `tabbables(root)`; autoFocus
    and restoreFocus in one `afterRenderEffect` (restore in its cleanup when `active` turns false), contain in a second.
  - **RovingFocus (BHV-07)**, `behaviors/rovingFocus.ts`: `rovingFocus(options, element)` returns `activeKey` (signal),
    `tabIndex(key)`, `onFocus`, `onKeyDown`, `focusKey`; keys and disabled keys are getters.
  - **Typeahead (BHV-08)**, `behaviors/typeahead.ts`: `typeahead({ items, onMatch })` returns `onKeyDown(e, current)`
    (true when it consumed the key); items are a getter of `{ key, textValue, disabled }`.
  - **CollectionSelection (BHV-09)**, `behaviors/collection.ts`: `selection(options, control, defaultKeys)` on a control
    whose value is a set of keys (none / single / multiple, disallowEmptySelection, Shift range, select all), plus
    `keySet` / `keyList` between the spec's key list (`readonly string[]`, the `list` prop type) and the set, the list
    in the order of the items.
  - **ScrollLock (BHV-11)**, `behaviors/scrollLock.ts`: `scrollLock(active)`, counted module-level locks released in the
    effect cleanup (also on destroy).
  - **Presence (BHV-10)**, `behaviors/presence.ts`: `presence({ present: () => …, speed, appear, keepMounted, reducedMotion,
    element, onEnterComplete, onExitComplete })` returns signals (`status`, `mounted`, `shown`, `hidden`, `inert`,
    `reduced`); one `effect` reacts to `present`, timers from the duration token end the phases (as on React), the system
    reduced-motion preference is a `matchMedia` signal. Until the effect first runs the phase follows the inputs.
- **Composition inside a template:** a component template cannot use another Morphical component by its selector (it
  depends on the `selector` idiom), so composed parts are drawn with internal building blocks with a fixed attribute
  selector (`svg[mfIconGlyph]` in `Icon.ts`, `span[mfSpinnerGlyph]` in `Spinner.ts`) or with the part markup itself:
  Button, Link, Checkbox (icon and spinner parts), FormField and TextField (the label, error and helper text markup of
  Label, ErrorMessage and HelperText, ids and field attributes from `fieldIds` / `fieldAttributes` in `FormField.ts`).
  TextField renders FormField's root and parts itself (`mf-FormField mf-TextField`, as React's composed DOM).
- **FormField (FRM-02):** projected content cannot be cloned with extra props, so the field attributes (id,
  aria-labelledby, aria-describedby, aria-invalid, aria-required, disabled) are set on the projected field after render
  (`afterRenderEffect`): the first projected element, or the first form control inside it.
- **Slot (PRI-13):** asChild has no direct Angular form (no cloning of projected content). Slot projects exactly one child
  element into its layout-transparent host and lends it the component's part: the forwarded class and attributes are
  merged onto the child (the child's own attributes win, classes combined), and `press` fires from the click bubbling out
  of the child, after the child's own handlers and not when one of them canceled it. Both scenarios run (no N/A). For
  "render a component as another element" an Angular project uses the `selector: attribute` idiom instead (`<a mfButton>`).
- **Card (DAT-06):** the interactive title (button, or link with `href`) carries `MfInteractions`; its `::after` covers the
  card, so hover, press and focusVisible of the card are the title's (the footer sits above and is excluded).
- **Projected trigger (Tooltip OVL-02, Popover OVL-01):** the trigger is the component's projected child. Angular
  cannot clone it with extra props, so after render the component takes the first element child of its
  layout-transparent host and attaches the listeners and ARIA attributes to it (Tooltip: hover, focus, press,
  `aria-describedby`; Popover: click toggle, `aria-expanded`, `aria-haspopup`, `aria-controls`). The bubble / panel is in
  the template after `<ng-content />` and moves to its layer with `MfPortal`.
- **Tooltip, IconButton, CloseButton (OVL-02, ACT-02, ACT-09):** the tooltip logic is the function `tooltip()` exported
  from `Tooltip.ts` (controllable open, delay, warm-up, grace period, presence, positioning, dismissable layer); Tooltip,
  IconButton and CloseButton call it and draw the bubble markup (`mf-Tooltip`, plus `mf-IconButton__tooltip`) themselves.
  CloseButton draws IconButton's markup with the classes `mf-IconButton mf-CloseButton` and without data-intent /
  data-emphasis, as React's composed DOM. `isFocusVisible()` from `interactions.ts` tells Tooltip whether focus is from
  the keyboard.
- **Collapsible (DAT-14):** the content part is Transition's markup (`mf-Transition mf-Collapsible__content`,
  `data-effect="collapse"`) on `presence()`, with `hidden="until-found"` while collapsed with keepMounted and a
  `(beforematch)` listener that expands it.
- **Tabs (NAV-05):** items are the project's elements with the item components `[mfTab]` (key; `disabled` turns it off)
  and `[mfTabPanel]` (key), fixed selectors that do not follow the selector idiom: `<button mfTab="a">A</button>`,
  `<div mfTabPanel="a">…</div>`. Projected items cannot reach Tabs through DI (a template rendered elsewhere keeps its own
  injector), so they register in a module-level `WeakMap` keyed by their element; Tabs projects all content into the tab
  list, finds the items among the list's children after render (a `MutationObserver` picks up added ones) and hands
  itself to them as their owner. The tab element gets role tab, the roving tab index, aria-selected, aria-controls and
  data-state from `tabsItemState()` and draws the indicator; `MfTab` has `MfInteractions` as a host directive
  (`disabled` is its `mfDisabled`, the native `disabled` attribute is removed, so the tab keeps aria-disabled as on
  React). Tabs moves the panels to its root after the list and keeps only the selected one in the DOM (all with
  keepMounted, the others hidden); a panel without focusable content gets tabindex 0.
- **CloseButton (ACT-09) inside other components:** the button and its tooltip are the internal component
  `mf-close-button-part` (`MfCloseButtonPart` in `CloseButton.ts`, a fixed selector); CloseButton renders it with its
  contract class and attributes, Alert and Dialog with their `close` part class.
- **Listbox (SEL-08):** items are the project's elements with the item component `[mfOption]` (key; `disabled`,
  `textValue`), a fixed selector like `[mfTab]`: `<div mfOption="apple">Apple</div>`. They register in a module-level
  `WeakMap` and the list finds them among its children after render (a `MutationObserver` picks up added ones), as Tabs
  does. The option element gets role option, the roving tab index, aria-selected, aria-disabled and data-state and draws
  the label and check indicator parts. The list logic is `listboxCore()` (exported from `Listbox.ts`), shared with Select.
  `selectedKeys` is a key list (`readonly string[]`, the spec's `list` type), as on React; CheckboxGroup and ToggleGroup
  take their `value` the same way.
- **Select (SEL-05):** FormField's, Popover's and Listbox's markup drawn by Select itself (trigger `role="combobox"` with
  the field attributes, panel `mf-Popover mf-Select__popover` in the popover layer, list `mf-Listbox mf-Select__listbox`).
  The `[mfOption]` items wait in a hidden holder after the root (so the trigger shows the selected item's text and
  typeahead works while closed) and move into the list while it is mounted. Each opening starts roving focus at the
  selected item (otherwise the first, or the last for ArrowUp).
- **Overlay, Dialog (OVL-06, OVL-07):** Dialog draws Overlay's markup (`mf-Overlay mf-Dialog__overlay`) with its own
  presence and puts the scrim and the positioner into one `display: contents` element with `mfPortal="modal"`. The page
  outside the layers is inert while open (an `afterRenderEffect` registered before the focus scope, so on close the page
  is live again before focus returns to it).
- **LiveAnnouncer (BHV-12)**, `behaviors/liveAnnouncer.ts`: `announce(message, politeness)` writes into one of two
  module-level visually hidden live regions on `body` (polite, assertive; `data-mf-announcer`), cleared first and set
  after 50 ms so a repeated message is announced again, cleared again after 7 s. **Clipboard (BHV-22)**,
  `behaviors/clipboard.ts`: `clipboard({ value, timeout, message, element, onCopy, onError })` returns `{ copied, copy }`
  (`navigator.clipboard.writeText`, the confirmation announced politely, every copy restarts the timer). `timeout` is the
  enum `short | normal | long`; the duration is the token `--mf-motion-hold-<timeout>` read with `getComputedStyle` in the
  element's theme context (CopyButton passes its host), never milliseconds in the code.
- **Scope through the DOM (`domScope` in `src/runtime.ts`):** a value a component hands to its subtree (LocaleProvider's
  locale, Form's validation). Projected content rendered from another view (a fixture part, a template outlet) keeps the
  injector of the place it was declared, so DI does not reach the component it is projected into (the same reason as the
  Tabs `WeakMap`). `provide(value)` registers the provider's host element in a module-level `WeakMap` in the constructor
  (no attribute: `hostAttributes: forward` would move a `data-*` attribute to the root); `consume()` returns a signal with
  the nearest registered ancestor of the consumer's host, looked up after render and again whenever a provider renders
  or is destroyed (a consumer rendered before the provider it is projected into).
- **I18n (BHV-14)**, `behaviors/i18n.ts`: `i18n({ locale, direction })` returns the resolved `locale` and `direction`
  signals (an explicit valid tag, else the nearest LocaleProvider's through `localeScope`, else `navigator.language`);
  `i18nProvider()` also provides them to the subtree. A tag is valid when `Intl.getCanonicalLocales` accepts it and
  `Intl.NumberFormat.supportedLocalesOf` supports it (otherwise the parent locale, never an exception). The direction is
  `Intl.Locale` text info (`getTextInfo()` / `textInfo`), otherwise the likely script of the tag. Formatting is `Intl`
  directly (`formatNumber`, `formatDate`, `parseIsoDate`), not Angular's locale pipes, which need registered locale data.
- **FormValidation (BHV-13)**, `behaviors/formValidation.ts`: `formValidation({ validateOn, submitting })` for Form (the
  registered fields, `submit()` → `busy | invalid | submit`, `reset()`), provided through `formScope`; `formField({ element,
  check, disabled, appError, reset })` for a field (FormField, NumberInput, FileUpload) registers with the nearest Form
  while there is one and returns the form's `error` signal plus `changed()` and `left()`. An error shows when the field is
  left after a change (validateOn blur, or after the first submit) or on submit, and once shown it is re-checked on every
  change. `nativeCheck(control, required)` is the built-in check of a native control: required on an empty value, then
  the control's own `validity` (email, url, maxLength, min, max, pattern) with the short messages of `VALIDATION_MESSAGES`.
- **CopyButton (ACT-10), BackButton (NAV-18):** CopyButton is `mf-close-button-part` (`icon` copy / check, `iconClass`
  for its icon part) with the classes `mf-IconButton mf-CopyButton`; BackButton is Button's markup with the chevronLeft
  icon, mirrored in right-to-left text by Icon.css.
- **Banner (FBK-02), ErrorState (FBK-12):** composed by markup, like CloseButton: Banner draws Alert's root and parts
  with both classes (`mf-Alert mf-Banner`), ErrorState draws EmptyState's (`mf-EmptyState mf-ErrorState`) and Button's
  retry markup with the loading spinner. The live content gets its text a frame after mount, as Alert does.
- **EmptyState (FBK-11):** the default icon shows only without media; media is named content or projected `[mfMedia]`
  content, detected after render.
- **SkipLink (NAV-16):** VisuallyHidden's clipping until focus is inside; activation focuses the target (tabindex -1
  when it has none) and fires `skip`. The contract output is `skip`, so the text constant is not named `skip`.
- **Section (LAY-03):** a `section` named by its title (`aria-labelledby`), the title drawn with Heading's markup and CSS.
- **NavItem (NAV-10):** Link's markup (Enter only); current is `aria-current="page"` (Pagination `page`, Stepper `step`,
  as React; the harness reads any token but `false` as current), a disabled item drops `href` and keeps role link.
- **Stepper (NAV-08):** steps are `li[mfStep]` items (`mfStep` key, `label`, `description`, `invalid`), a fixed selector
  like `[mfTab]`, found in the list with the `projectedItems` helper (`CheckboxGroup.ts`); the step draws its indicator,
  hidden status text and connector.
- **Pagination (NAV-07):** previous, page items and next are Button's markup; the page size Select and its `[mfOption]`
  items are created with `createComponent` (independent of the selector idiom) and get the `pageSize` part class. Page
  and page size are controllable; when the pressed button becomes disabled, focus moves to the current page item.
- **ErrorBoundary (SYS-03):** Angular has no error boundary and renders projected content outside the component's
  control, so **the guarded content is a template**: `<mf-error-boundary><ng-template mfGuarded>…</ng-template>`
  (`MfGuarded`, a fixed selector). The boundary renders it through a `ViewContainerRef` inside try/catch around its
  creation and first change detection; an error destroys the view, fires `error` once and shows the fallback: the
  project's own (named content `fallback` or `[mfFallback]`) or an ErrorState created with `createComponent`. Retry and a
  `resetKey` change fire `reset` and render the template again. Errors in event handlers, timers and later change
  detection runs are not caught (Angular reports them to its `ErrorHandler`); a template projected from another view is
  found by its anchor comment in a module-level `WeakMap`.
- **LocaleProvider (SYS-02):** the root div carries `lang` and `dir` of the resolved locale and direction (the
  subtree only, never the document root), `rtl` is an interaction state from BHV-14. **FormattedNumber (TYP-13),
  FormattedDate (TYP-14):** a span and a `time` element (`datetime` = the ISO value) with `Intl` text; the format options
  are `numberFormatOptions()` (exported from `FormattedNumber.ts`, shared with NumberInput). A calendar date is formatted
  from its UTC midnight in UTC; an invalid value, a missing currency or unit or an unknown time zone renders nothing.
- **Form (FRM-01):** a `form` with `novalidate`; the native submit (a submit button, Enter in a single-line field) is
  prevented and goes through `submit()`, the native reset resets the native controls and then the field state. Busy is
  `aria-busy` on the form. The outputs are named like native events (`submit`, `reset`): the native events stop at the
  form element, otherwise a `(submit)` listener on the host would get both the output and the bubbling DOM event.
- **FormField (FRM-02) in a Form:** registers with `formField()`; changes and leaving are the `input`, `change` and
  `focusout` events bubbling to its root, the check is `nativeCheck()` on the projected control. While registered, the
  field states `aria-invalid="false"` until an error shows (the scenarios check invalid false, as on React). The form's error replaces
  `invalid` and `errorMessage` in `ownValues()` while the app sets no `errorMessage` with `invalid` (the app's error wins).
  TextField and the other fields that draw FormField's markup themselves do not register yet.
- **NumberInput (FRM-10):** `MfInputGroupPart` with a text input of role spinbutton (not `type=number`), aria-valuenow,
  aria-valuemin, aria-valuemax and the formatted text as aria-valuetext; the input's text is a draft while typing
  (a `ControllableState<string>` over the draft and the formatted value), parsed in the locale (digits, group and decimal
  separators and minus from `formatToParts`), clamped, snapped and committed on blur or Enter. The step buttons are
  `mf-close-button-part` with icon minus / plus, `tabindex="-1"`, and a `mousedown` that keeps focus in the input.
- **FileUpload (FRM-22):** FormField's markup around the drop zone (`role="group"`, `aria-labelledby` the label, a span:
  a `label` element would name nothing) and Button's markup (neutral, outline, sm) that opens a hidden `input type=file`
  with `click()`, or the `filePicker` adapter when the project provides one. A drag over the zone is always handled, so a
  file dropped on a disabled zone does not open in the window. The added count and a rejection are one polite
  announcement. Icon has `upload` and `file`.
- **Alert (FBK-01):** a live region gets its content a frame after it is mounted (`requestAnimationFrame` after the first
  render), so the insertion is announced; with live off the content is there from the start.
- **Menu (OVL-04), MenuButton (ACT-07):** the menu logic and panel are the internal component `mf-menu-part`
  (`MfMenuPart` in `Menu.ts`, a fixed selector), used by Menu, MenuButton and Breadcrumbs: the trigger is an element of
  the using component (Menu: its first projected child, MenuButton: its own Button markup with chevronDown, Breadcrumbs:
  the overflow IconButton), which gets the click and ArrowDown / ArrowUp listeners, aria-haspopup, aria-expanded and
  aria-controls. Items are the project's elements with fixed selectors `[mfMenuItem]` (key; `disabled`, `textValue`,
  `icon`), `[mfMenuSection]` (`heading`, a group named by it) and `[mfMenuSeparator]` (Divider's markup), found in the
  content like Tabs. The content sits in a holder that is taken out of the document after the first render, so closed menu
  items are not in the tree; the list moves into the panel (`mf-Popover mf-Menu`, role menu, the popover layer) while it is
  mounted. Another component's element can act as a menu item through `registerMenuItem` (`MenuItemLike`). Menu's own CSS
  restores the menu padding over the Popover panel's and keeps the check indicator's space in a selection mode.
- **Breadcrumbs (NAV-06):** items are `[mfBreadcrumb]` elements (key, `href` as an input, so the current page renders
  without it), each moved into its own list item followed by the chevron separator (mirrored with `:dir(rtl)`). The item's
  host bindings follow its place: an ancestor is Link's markup (tone inherit, Enter only through `hostKeys`), the last item
  the current page (`aria-current="page"`), a collapsed item a link item of the overflow menu (it registers as a menu item).
  Collapsed items move into the menu part's content, so they are out of the document while the menu is closed. Icon has
  `ellipsis`.
- **AlertDialog (OVL-08), Drawer (OVL-09):** both draw Dialog's markup and behaviors themselves (inert page, focus scope,
  scroll lock). AlertDialog: `mf-Dialog mf-AlertDialog`, role alertdialog, Cancel and the confirming action as Button
  markup, initial focus on Cancel, no outside dismiss, loading blocks Escape and both buttons. Drawer:
  `mf-Transition mf-Drawer` with the slide effect of its side; non-modal = no scrim, no focus trap, no scroll lock, no inert
  page, no outside dismiss. Drawer's own CSS fixes the panel to its edge.
- **Toast (FBK-03), ToastProvider (SYS-05):** declarative toasts. The provider gives a queue through `toastScope`
  (`domScope`): an open toast joins it and shows only while it is among the first maxVisible; its root then moves into the
  provider's region (`mf-ToastProvider`, a portal in the toast layer, role region while it holds toasts) instead of its own
  portal. A toast decides where it goes only after the first render (the provider lookup runs then). The timer is the token
  `--mf-motion-dwell-<duration>` read with `getComputedStyle`, kept while paused (hover, focus within, the region paused);
  appearing announces title and description (BHV-12, assertive for danger). Alone, a toast is fixed at the bottom end
  (`[data-mf-layer] > .mf-Toast`).
- **OverlayProvider (SYS-06):** a display-contents wrapper with the layer host (`mf-OverlayProvider__layers`) after the
  subtree; one container per layer created on demand in the order of the layer tokens. The dismiss stack (BHV-05) is the
  module-level one shared by the whole window, which is one stack for the subtree and also for nested providers.
- **Combobox (SEL-09):** TextField's markup (`mf-FormField mf-TextField mf-Combobox`, the frame's hover and focused
  states added to the root's data-state) with an input of role combobox, a toggle button (`tabindex="-1"`, "Show
  suggestions") and Popover's and Listbox's markup in the popover layer. `listboxCore()` has a `virtualFocus` option:
  the items are then no tab stops and their focused state follows the key the input's `aria-activedescendant` points to
  (the items get ids from the combobox). The `[mfOption]` items live in a holder taken out of the document after the
  first render; only the items that match the typed text (`Intl.Collator` with base sensitivity, contains or startsWith)
  move into the list while it is open. Opening with the toggle or an arrow key shows every item. `mousedown` on the
  frame, toggle and panel is prevented, so focus never leaves the input; leaving it (blur) closes and commits the text.
  Escape is handled by the input (it stops propagation, so a Dialog below stays open).
- **Accordion (DAT-13):** items are `[mfAccordionItem]` elements (key, `disabled`) with a child
  `button[mfAccordionTrigger]` as the trigger and the rest as content; the trigger reaches its item through DI (both are
  declared in the same template), the items register in a `WeakMap` like Tabs. The item is Collapsible's markup
  (`mf-Collapsible mf-Accordion__item`, data-state from Collapsible's states), the trigger sits in an h1–h6 with
  `aria-level`, the content is a region named by the trigger. Arrow keys use `rovingFocus` only for moving
  (every trigger keeps its tab stop).
- **ItemList (DAT-07):** rows are `li[mfItemListItem]` (key, `itemTitle`, `description`, `href`, `disabled`; leading
  and trailing children marked `mfLeading` / `mfTrailing`), not `[mfListItem]`, which is List's (TYP-09) item: two
  components cannot match one element. In an interactive list the title is the row action (a button, or a link with
  href) whose `::after` covers the row, as Card's title; the trailing slot sits above it. The row actions are drawn by
  the row, so the fixture marks them after render (`actionX` from row `itemX`).
  Components composed from the rows (SortableList, VirtualList) add to them through the internal `row` of
  `ItemListOwner`: a class, states, a transform, a position and a template at the end of the row.
- **SplitView (LAY-04):** the panes are `start` / `end` inputs or elements marked `mfStart` / `mfEnd` (idiom
  namedContent). The size reaches `flex-basis` through `--mf-SplitView-size`; the pressable area is a `::before` over
  the panes.
- **SortableList (DAT-21):** the rows are ItemList's `li[mfItemListItem]`, found in the DOM. The list moves the app's own
  elements when the committed order changes; a moved element loses focus, so it is focused again after the move. The
  handles are drawn by the list, so the fixture marks them after render (`handleX` from row `itemX`).
- **VirtualList (DAT-20):** items are templates with a row under the same key, a fixed selector:
  `<ng-template mfVirtualItem="ann"><li mfItemListItem="ann" itemTitle="Ann"></li></ng-template>`. The list finds them by
  the template's anchor comment (projected into a hidden holder) and hands itself to the rows through
  `ngTemplateOutletInjector`, so a row is complete, and measured, in its first render. `[mfVirtualItem]` on an
  `ng-template` needs the brackets for a bound key. Until the content was looked at, the list is not an empty one:
  otherwise it would ask for a batch at once. When a focused footer button gives way to the spinner, the region takes
  the focus (its tabindex is -1 while it does not overflow). Find in page and printing see only the rows in the tree.
- **Toolbar (ACT-11) and ActionBar (ACT-12):** items are the project's own buttons with fixed selectors,
  `<button mfToolbarItem="key" label="…" icon="…">` and `<span mfToolbarSeparator>`. The label and the icon are data, because
  the same action is also drawn in the More menu. Disabled items use `aria-disabled`, not the native attribute, so they
  keep focus. Both components share `mf-toolbar-part`.
- **Snackbar (FBK-04) and ConfirmButton (ACT-14)** create Toast and AlertDialog by class and pass their part classes through
  `@internal` signals, because there is no `class` input with the `hostAttributes` idiom `none`.
- **SuspenseFallback (SYS-04)** keeps its content out of the document while loading, but Angular still creates projected
  content with the parent's view. Content that must not be created early belongs in `@defer` or `@if`.
- **Components moved into `projectableNodes`** of another one must not be created through the `ViewContainerRef` around
  it: Angular re-inserts the container's own views and takes them back out. Use `createComponent` and
  `ApplicationRef.attachView` (the DensityProvider and LocaleProvider fixtures).
- **Table (DAT-15):** columns `th[mfColumn]` (key, `align` start / end), rows `tr[mfRow]` with `[mfCell]` cells (a cell
  finds its row through DI and its index through the row's `contentChildren`); Table moves them from a hidden holder
  into the header row and the body after render. The first cell of a row gets role rowheader with rowHeaders (the
  element stays the project's td). The scroller has `overflow-x: auto` only in the scrollable state, measured with a
  ResizeObserver: a scroll container would make the sticky header stick to the scroller instead of the page.
- **Calendar (DTM-01), DateField (DTM-03), DatePicker (DTM-05):** the markup and logic are internal parts with fixed
  selectors, `mf-calendar-part` (`MfCalendarPart` in `Calendar.ts`), `mf-date-field-part` (`MfDateFieldPart` in `DateField.ts`) and
  `mf-date-picker-part` (`MfDatePickerPart` in `DatePicker.ts`); the value belongs to the part's user (`value` in, `selectDate` / `commit` out) and the locale and
  direction come resolved (a part in a portal cannot find its LocaleProvider through the DOM). Dates are ISO strings
  computed in UTC (`parseCalendarDate`, `isoDate`, `addDays`, `addMonths`, `isUnavailable` exported from `Calendar.ts`);
  the first day of the week is `Intl.Locale` week info, the segment order and separators `formatToParts`, the segment
  names `Intl.DisplayNames` (`dateTimeField`). The calendar grid is divs with grid roles (role grid, row, columnheader,
  gridcell): each day cell is itself the focusable gridcell named by its full date (aria-selected, aria-current date,
  aria-disabled when unavailable, still focusable), with `MfInteractions` (blocked when unavailable or read-only).
  Segments are spans with role spinbutton and key handling (no contenteditable). DatePicker's root is the row of the
  field and the calendar button inside DateField's FormField root (`mf-FormField mf-DateField` > label, `mf-DatePicker`
  row, error, description), so the generated `gap` of the root separates field and button and the button stays level
  with the field; the calendar is `mf-calendar-part` with `mf-Calendar mf-DatePicker__calendar` in Popover's markup.
  The `datePicker` adapter (a test implementation is the fixture's static `adapters`) replaces the popover. Icon has
  `calendar`. The fixtures mark the days and segments by their accessible name after render.
- **Shared by the date and time components** (their own CSS is keyed on the internal classes `mf-CalendarGrid` and
  `mf-SegmentField`, not on one component):
  - `mf-segment-field-part` (`DateField.ts`): FormField's markup, spin buttons, typing, stepping and reporting; what the
    segments are comes in a `SegmentModel`. `mf-date-field-part` and `mf-time-field-part` are only such models. When the
    user empties a segment the reported null comes back as the value; the part remembers that it caused it and keeps the
    other segments. A controlled value that does not follow a complete entry is put back after the next render.
  - `mf-calendar-header-part`, `cellFocus()`, `announceTurn()` (`Calendar.ts`): the header, focus on a cell whose page is not
    rendered yet, the polite heading. Used by the calendar part and MonthPicker.
  - `pickerPopover()` (`DatePicker.ts`): the panel around a button (presence, position, dismissal, focus, Tab past the
    edge). `joinedParts()` (`DatePicker.ts`): one value of two fields, reported only when complete, null when it loses one.
  - `mf-listbox-part` (`Listbox.ts`): a list inside another component's panel. `mf-fieldset-part` (`Fieldset.ts`).
- **RangeCalendar (DTM-02):** `mf-range-calendar-part` puts the range (a started range, its preview, the limits by the nearest
  unavailable days) into the `days` input of `mf-calendar-part`, which then draws one or two months. The preview follows the
  pointer or the focus, whichever moved last. `data-joins` on a day tells on which sides the range goes on in its row; the
  component's CSS fills the corners there, so the range is one band. Escape stops at the part only while a range is started.
- **MonthPicker (DTM-09):** months and years are counted as numbers from year 0, so moving is arithmetic and both kinds of
  page start at a multiple of twelve. The names of Previous and Next are English only (Intl has no such words).
- **TimeField (DTM-04), TimePicker (DTM-07):** `timeFormat()` finds the clock with `resolvedOptions().hourCycle` and formats
  the segments and the list. Icon has `clock`. The list focuses its item itself (`autoFocus` of `mf-listbox-part`): its items
  get their tab stop only after the first render, when a focus scope would find nothing to focus.
- **DateRangePicker (DTM-06):** presets are list items with their dates,
  `<div mfOption="week" mfPresetStart="2026-12-01" mfPresetEnd="2026-12-07">First week</div>` (`MfRangePreset` next to `MfOption`), in
  the `presets` input or marked `mfPresets`. **DateTimePicker (DTM-08):** `mf-date-picker-part` and `mf-time-picker-part` with the
  limits of the moment split by day; the adapters are those of DatePicker and TimePicker.
- **TopBar (NAV-01):** a `header` with role banner; the menu button is `mf-close-button-part` (icon menu, IconButton's
  ghost neutral data attributes) with aria-expanded from menuExpanded; a press only emits `menuPress`. The brand, nav
  (a `nav` named by navLabel) and actions parts exist only with content (`mfPresent`); the actions keep the end of the
  row with `margin-inline-start: auto`. The menu contract of an owner comes through `topBarMenuScope` (`domScope`):
  inside an AppShell the shell's menu, expanded state and press replace the inputs (`ownValues`). Icon has `menu`.
- **SideNav (NAV-02), BottomNav (NAV-04):** items are the app's list items with fixed selectors: `li[mfSideNavItem]`
  (key, `href`, `icon`, `count`, `disabled`; the content is the label), `li[mfSideNavGroup]` (key, `label`,
  `collapsible`, `defaultOpen`) and `li[mfBottomNavItem]` (key, `href`, `icon`, `count`, `disabled`). An item draws its
  link inside the list item: SideNav's NavItem's markup with orientation vertical (states and data attributes from
  NavItem's contract through `resolveContract`), BottomNav's the item with the iconWrap pill, icon, badge and label,
  named by label then badge through `aria-labelledby` (the badge comes first in the DOM). A group holds its items in the
  app's own inner `ul` (an `li` cannot be written directly inside an `li` in an Angular template: the parser closes the
  first one), which the group marks as the groupList part and names by its label or trigger after every render. A
  collapsible group is Collapsible's markup on `presence()`; it starts open when it holds the current item (latched once
  its SideNav is known). Items and groups find their nav through `domScope` (items of a closed group are out of the
  document, so they read it through their group, reached by DI because both are declared in the same template). The
  list items are `position: relative` (the fill width probe resolves against them). SideNav fires the bubbling DOM event
  `SIDE_NAV_NAVIGATE_EVENT` (`mfsidenavnavigate`) on its root after `navigate`.
- **PageHeader (NAV-20), Page (LAY-02):** the markup is the internal component `mf-page-header-part`
  (`MfPageHeaderPart` in `PageHeader.ts`); PageHeader and Page re-project their `[mfBreadcrumbs]`, `[mfActions]`,
  `[mfTabs]` content into it with `ngProjectAs`. The title is an h1 with Heading's markup (size xl, aria-level 1); with
  focusOnMount it has tabindex -1 and gets focus in `afterNextRender` (once, on mount). The generated `inline-size: 100%`
  of the heading group would always wrap the actions to a second line in the wrapping title row, so PageHeader's own CSS
  makes it `flex: 1 1 auto` (it grows into the space the actions leave and takes the whole row once they wrap); the
  title row is `position: relative` for the fill probe.
- **AppShell (LAY-01):** SkipLink's markup with the part class `mf-AppShell__skipLink` on the link (the focus target),
  the header pinned (`position: sticky`, sticky layer), the body (`position: relative`) with the sidebar column (sticky
  below the measured header height, `--mf-app-shell-header-size`), `main` with Container's markup (id, tabindex -1, the
  skip target), `aside` (complementary) and `footer` (contentinfo). The size class is `windowSizeClass()`; nothing opens
  before the first measurement. The navigation drawer is Drawer's markup and behaviors (modal, start edge, title
  navLabel). The sidebar content is one template shown in one place at a time (column or drawer); to learn whether
  projected `[mfSidebar]` content exists, it is first rendered into a hidden holder that is taken out of the document
  after render. The shell provides `topBarMenuScope` on its host and closes the drawer on the SideNav's
  `mfsidenavnavigate` event, which bubbles from the drawer's layer (DI and a DOM scope lookup from the shell do not reach
  a SideNav that is the app's content inside a portal).
- **ScrollSpy (NAV-15):** sections are the app's elements with `mfScrollSpySection` (the key, also the element's `id`),
  found in the DOM (`projectedItems`). The reading line is the sections' `scroll-margin-block-start`, so a jump, a plain
  `#key` address and the measuring share one number. The page or the nearest scrolling ancestor is measured once per frame;
  the end counts only when the area can scroll. A jump pins its target until the reader scrolls. The `ScrollSpy` is
  reached through `scrollSpyScope`; an address with a section's key is applied again after the first render, because
  Angular renders after the browser looked for it.
- **TableOfContents (NAV-14):** items are `li[mfTocItem]` (key, `label`); a nested level is the app's own `ul` inside the
  item, which gets the list role, the class and the name after render. The address is written with `history.pushState`
  from the current one, because `<base href>` would send a bare `#key` elsewhere. A press with a modifier key stays the
  browser's and fires nothing.
- **LinkList (NAV-19), Footer (LAY-08):** groups are `[mfLinkGroup]` elements with `li[mfLinkListItem]` in them; they draw
  List's and Link's markup. Footer draws Container's and Divider's markup in a `footer` or a `div` (`landmark`) from one
  template; whether a row has content is read from its children, since an empty part takes itself out (`mfPresent`).
- **NavigationRail (NAV-03):** `li[mfNavigationRailItem]` like BottomNav, but the label is an input: with hidden labels it
  is only the link's name and the text of its tooltip (`tooltip()` of `Tooltip.ts`, no description).
- **NavigationMenu (NAV-11):** entries are `li[mfNavigationMenuItem]`, with `href` NavItem's markup, otherwise a button
  and a panel with the app's inner `ul` of `li[mfNavigationMenuLink]`. The panel is not in a portal: it is a fixed box
  right after its button (positioning, layer dropdown), so Tab order is the DOM order. Leaving is decided by one
  `focusout` on the nav; a pointer going down on another button is ignored there, its press switches the panel with one event.
- **Wizard (NAV-09):** steps are `ng-template[mfWizardStep]`, found by their anchor comments (`projectedTemplates` in
  `Wizard.ts`, shared with CommandPalette). A visited step stays rendered with `hidden`, each in an internal
  `form[mfWizardForm]` that provides `formScope`; Next is a submit button bound by the `form` attribute.
- **Hotkeys (BHV-15)**, `behaviors/hotkeys.ts`: one document listener for all instances, so one press fires at most one;
  the innermost region wins, then a global one. A global shortcut is blocked by any open `aria-modal` layer that none of
  its hosts is in. `hotkeyCaps()` gives the keys for display with the words a screen reader reads.
- **CommandPalette (NAV-17):** commands are only data, `ng-template[mfCommand]`; the palette draws the rows. On close the
  page is made live and focused in an `effect`, not after render, so a Dialog opened by the command finds a live page and
  remembers the right element. FocusScope therefore stops containing as soon as it is not active, not at the next render.
- **Blockquote (TYP-08):** a `figure` with the rule span (aria-hidden), the body, the quote as a native `blockquote` holding
  exactly the projected content and the attribution as a `figcaption` after it (author, then the source in a `cite` only
  with an author). The figcaption sits inside the body part, so the figure has no accessible name of its own. Own CSS
  removes the native margins and the italic of `cite`.
- **Mark (TYP-10):** without query a `mark` around the projected content. With query the projected content is rendered
  (the `ng-template` + `ngTemplateOutlet` pattern) into a `hidden` holder after the root, its `textContent` is read after
  render and on every mutation, and the root is a span of text nodes and `mark.mf-Mark__match` elements from
  `markSegments()` (exported from `Mark.ts`: `toLocaleLowerCase(locale)` code point by code point with a map back to the
  original offsets, `indexOf`, never a RegExp). Children are plain text with a query (as the spec says).
- **RelativeTime (TYP-15):** a `time` element (`datetime` = the ISO instant); the text is `Intl.RelativeTimeFormat` with
  `relativeUnit()` (exported). An `effect` keeps the clock: the offset from `now` to `Date.now()` is taken when `now` or
  `value` changes, and one `setTimeout` to the next change (`nextRefresh()`, at least a second) writes a signal; the
  effect cleanup clears it. The absolute date is the `title` of an inner span (on the `time` element itself it would
  become the accessible name) and the description through a `hidden` span outside the root (`aria-describedby`).
- **ProgressCircle (FBK-06):** the track is the root's round border (the generated CSS); the arc is the fill span laid
  exactly over it (`inset` = minus the stroke token) with the same border, cut by a conic mask from the top, clockwise,
  to the clamped value (inline `--mf-progress-circle-value`, a registered number property that transitions; no transition
  under reduced motion). The mask does not follow the text direction, so the arc stays clockwise in right-to-left. No
  SVG: the generated CSS draws track and arc as borders, and the mask keeps that contract.
- **Meter (FBK-07):** a div with role meter, aria-valuenow (clamped), min, max and valuetext; the region is
  `meterRegion()` (exported, the HTML meter algorithm) set as an interaction state by an `effect`, so the fill color
  comes only from the generated state rules.
- **Sparkline (VIZ-08):** an inline `svg` root (role img, aria-label = label, a comma and the summary with the
  placeholders formatted by `formatNumber`) with a 100 × 100 view box, `preserveAspectRatio="none"` and paths / rects from
  `sparklineGeometry()` (exported), each `aria-hidden`. The SVG paint (`stroke`, `fill`) comes from the same tokens as the
  generated border and background of the parts (own CSS); the stroke is `vector-effect: non-scaling-stroke` and the root
  has a padding of half the stroke, so the line stays inside the box. Values outside a given min / max are held at the
  edge of the plot. Right-to-left mirrors the root with `scaleX(-1)`.
- **Figure (MED-10):** a `figure` with role group and `aria-labelledby` to its `figcaption`; the image part is Image's
  markup and load logic drawn by Figure (`mf-Image mf-Figure__image`, Image's generated and own CSS in `styleUrls`, the
  `imageSource` adapter of Image), because a template cannot use Image by its selector.
- **Parts with fixed selectors for composing text (E8):** `mf-heading-part`, `mf-link-part`, `mf-list-part`, `mf-blockquote-part`,
  `mf-table-part` and `mf-scroll-area-part` hold the whole markup and behavior of their component (`props`, `partClass`,
  `partAttributes`; Heading also `partId`, List `start`, Table `tableClass`), and the component itself only draws its part. Use
  them for content that is projected (Markdown, UserCard, CodeBlock).
- **`mfCompose` (`src/runtime.ts`):** a component without projected content is created by its class:
  `<ng-container [mfCompose]="avatar" [mfComposeInputs]="{…}" mfComposeClass="mf-Feed__avatar" [mfComposeOutputs]="handlers" />`. The
  part class goes on its root element whatever the hostAttributes idiom. Always pass the same input keys: one that drops out
  keeps its last value. Text of a named content goes through `mfComposeText` by its slot (`{ "[mfFallback]": alt }`), never as an
  input: with some stack idioms that input does not exist.
- **Prose (TYP-12):** plain elements get the look of the components with zero specificity (`:where`); anything with an `mf-` class,
  and everything inside it, is left alone. The space above a heading is a margin on `> mf-heading-part > .mf-Heading`, two
  layout-transparent hosts below the root.
- **CodeBlock (DAT-17):** the highlighter adapter returns a component with the inputs `code` and `language`. Its text is compared with
  the drawn code after the first render; when it throws or differs, the plain code is shown. The native `copy` event stops at
  the root, otherwise it would reach a listener of the output `copy`.
- **Markdown (TYP-17):** `behaviors/markdown.ts` is a pure function from the source to a tree and the only place that decides which
  addresses are safe. Recursive internal components draw the tree, tracked by order; unchanged blocks keep their objects
  (`reuseBlocks`). The parser is quadratic in runs of emphasis, open brackets and containers on one line, so what is over a limit is
  replaced by private-use characters before parsing and put back into the tree. Inline templates have no whitespace.
- **AvatarGroup (DAT-02), TreeView (DAT-12):** the items are data (`items`), because what is hidden or closed is not rendered.
  AvatarGroup renders one avatar until the first measurement; `overflowDetection` takes `extent` for items that are all alike
  and not rendered (`el: null`) and reports `measured`. TreeView remembers the last focused row, so focus goes to the
  branch when the row disappears with it.
- **Feed (DAT-10), Timeline (DAT-11):** `li[mfFeedItem]` (the sentence is the content, `[mfContent]` goes below the time) and
  `li[mfTimelineItem]` (the content is the description). Feed hands its items an offset of its clock, so an item added later
  starts at the right time. The line of Timeline reaches over the space above the next marker (`data-next`).
- **Stat (DAT-09), UserCard (COM-08):** the value is projected; the chart (`mfChart`) and the actions (`mfActions`) are named content.
- **Parts of controls (E9):** `mf-checkbox-part` (`labelHidden`, `tabStop`), `mf-filter-chip-part`, `mf-search-input-part` (`state`,
  `labelHidden`), `mf-menu-button-part` (items projected) and `mf-split-view-part` hold the markup and behavior; the value stays with
  their user. They exist because the names of the outputs of a controllable value depend on the stack idiom, so `mfCompose` cannot
  be used for these components. `only` of `mf-split-view-part` shows a single pane; the other one stays laid out with
  `visibility: hidden`, because `display: none` would lose the scroll position of a scroller inside it.
- **MasterDetail (LAY-05):** `mf-split-view-part` with the named contents `list`, `detail` and `placeholder`. The pane that had focus
  is remembered from `focusin`, because an element that gets hidden or removed has already lost focus when the effect runs.
- **FilterBar (DAT-24):** the filters are data templates in the named content `filters`:
  `<ng-template mfFilterToggle="overdue" label="Overdue" />` and
  `<ng-template mfFilterSelect="status" label="Status" selectionMode="multiple" [options]="states" />`. An array input `filters` is not
  possible, the contract already has that name as content.
- **AI components and screen patterns (E11):** patterns are composed from internal `mf-*-part` components (`mf-page-part`,
  `mf-text-field-part`, `mf-password-input-part`, `mf-pin-input-part`, `mf-alert-dialog-part`), because the public selectors follow the project's selector idiom.
  - `ownState()` (BHV-02) holds the state of such a part inside the pattern, `hasContent()` in `runtime.ts` tells whether a slot is filled, and
    `MfWizardForm.reveal` shows a hidden field (SettingsPage: another tab) before it takes the focus.
  - TextField, PasswordInput and PinInput register with the validation of Form themselves; `settled()` empties a refused value without
    a "required" error.
  - A component `effect` runs before the view is updated and sees the old DOM and focus. `afterRenderEffect` sees the new one, the parent's before
    its children's.
  - Do not append a mounted tab panel again, it loses the focus.
  - A conditional `ng-content` is passed on inside `<ng-container ngProjectAs="…">`.
  - `mfCompose` adds the class after insertion, so markers in fixtures also watch `class`.
  - Sections of SettingsPage are `<ng-template mfSettingsSection key="…" title="…" description="…">`.
- **Charts (E10):** `mf-chart-part` is the frame. Marks read its scale, spans and the category being read; series are data-only
  directives (`<span mfChartSeries="visits" name="Visits" [values]="…"></span>`). Whether the cursor is a line or a band is an
  internal input, BarChart sets it.
  - SVG is painted by `stroke` and `fill` in the component's own CSS with the same tokens. The generated `border-*` and
    `background-color` on SVG parts only serve the style checks. A bar has no stroke, because `getBoundingClientRect` would include
    it; the gap between bars is in the geometry.
  - Numbers are in `<bdi>` or `dir="auto"`, otherwise a sign moves to the other side in a right-to-left page with a left-to-right locale.
- **Carousel (MED-03):** slides are `<ng-template mfCarouselSlide label="…">`. Only the keyboard focus (`:focus-visible`) holds the
  autoplay, and not on the play button: a button keeps the focus after a press with the mouse.
- **ImageGallery (MED-04):** pictures are data-only directives (`mfGalleryItem`). It opens Lightbox through `createComponent` with
  `projectableNodes`. The controlled inputs are set right after creation, before the first read, otherwise the component stays
  uncontrolled. A `model()` of an instance is subscribed to by the name of the property (`open`), not of its output (`openChange`).
- **Props of a composed component:** never write a literal of `<Name>Props` with node props, they are missing with the
  content-projection idiom; pass `contract().props`.
- **DataGrid (DAT-16):**
  - Columns are `ng-template[mfDataGridColumn]` (data only), rows `ng-template[mfDataGridRow]` with `td[mfDataGridCell]` cells, the
    same with and without `virtualized`. The cells find their row through the injector of the template outlet.
  - The rows are CSS grids with the same tracks (`--mf-DataGrid-columns`), not a table layout, because virtual rows are
    absolutely placed. A width is a share of `100cqi` of the scroller. The initial shares are settled once per set of columns,
    so a stored width coming back from the app does not move the other columns.
  - Focus is a place (row key, index, column key) in the grid. A row reads only whether the place is in it, so moving focus
    renders two rows, not all. A row that is not in the tree is scrolled to and focused after it renders.
  - Controls in cells get `tabindex="-1"` until focus is inside the cell. One `MutationObserver` over the body handles what the app
    adds later.
  - Pinned cells inherit the background of the row, so a disabled row must not be transparent: the opacity is on the content of its cells.
  - `hostKeys` of `MfInteractions` can be `'none'` (rows and headers: the grid handles the keys itself). A press on a control in a cell is
    recognized in the capture phase and is not a press of the row.
  - `selection().replace(keys)` of `behaviors/collection.ts` sets the whole selection (select all, extending by a row).
- **Checkbox (SEL-01):** `checked` is an interaction state from ControllableState, merged with the pointer states into
  `interaction` by an `effect`.
- **Short forms, sharing, embeds and hints (F1):** Banner's markup is the internal `mf-banner-part` (with an optional `icon`), used by
  OfflineIndicator. `tooltip()` has an optional `pinned` for Abbreviation, DateField's `SegmentModel` an optional `whole` for DurationInput
  (its arithmetic is in `duration.ts`).
  - Angular does not allow binding `sandbox`, `allow` or `referrerpolicy` on an iframe. Embed creates the iframe in code, sets its rights
    first and `src` last, so `bypassSecurityTrustResourceUrl` is not needed. Its own origin gets no `allow-same-origin`, as in React.
  - Projected children cannot be wrapped: Masonry puts its `item` class on the child's own box and looks through hosts with
    `display: contents`.
  - `mf-menu-part` does not remove the ARIA attributes of a trigger that becomes null, ShareButton clears them when the system sheet is used.
  - A `linkedSignal` with a composite source (the value and the shown units) keeps the segments when the value comes back unchanged.
- **Marketing (F2):** FeatureGrid takes its items through the input `items`; LogoCloud and FAQ take `ng-template[mfLogoCloudItem]` (key, `name`,
  `href`) and `ng-template[mfFaqItem]` (key, `question`), with fixed selectors. Accordion and FAQ share the internal `mf-accordion-part`; items
  declared in the same template get their owner through dependency injection, so a section open from the start does not animate.
  `focusNextOnRemoval` (`src/behaviors/focusScope.ts`) moves the focus after Alert, Banner and AnnouncementBar are removed.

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

**F5.**

- Nested menus are an `ng-template mfSubmenu` in the item. MegaMenu takes `li[mfMegaMenuItem]` with `[mfMegaMenuGroup]`, `li[mfMegaMenuLink]` and
  `ng-template[mfMegaMenuFeatured]`, Tour marks its targets with `[mfTourTarget]`, PropertyPanel takes `ng-template[mfPropertySection]` with `[mfProperty]`.
- ComparisonTable, OrgChart and NotificationCenter take their data in `items`.
- When the focused card of OrgChart disappears with a closed branch, the focus goes to the nearest card above it.
- Known limits: a long value of JSONViewer loses its beginning in right-to-left text; Tour does not follow a target that moves without a scroll or a resize; the
  bell of NotificationCenter has no tooltip.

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
