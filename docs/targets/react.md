# React (web)

Reference target for the web (profile `core/platforms/react.yaml`). The shared generator contract, input hash,
platform profiles and conformance results are in [targets.md](../targets.md).

## Tokens (CSS)

Each token is a CSS variable `--mf-<path>` (camelCase → kebab-case):
`color.intent.primary.solid.bgHover` → `--mf-color-intent-primary-solid-bg-hover`.

Composite tokens have several variables with a suffix:

| Type | Variables |
|---|---|
| `typography` | `-font-family`, `-font-size`, `-font-weight`, `-line-height`, `-letter-spacing` |
| `focusRing` | `-color`, `-width`, `-offset` |
| `transition` | `-duration`, `-delay`, `-timing-function` |
| `shadow` | one variable with a `box-shadow` value |

The mode is selected by the `data-theme` attribute (`light`, `dark`, `highContrast`), the default is light on `:root` (SYS-01).
`:root` has every token, `[data-theme]` only the ones that differ between modes. `[data-density]` (`compact`, `comfortable`,
`spacious`, SYS-08) puts that density's values in place of `size.control` and `space.control`, so the two attributes nest in any order.
The file declares the layer order `@layer mf-reset, mf-base, mf-variants, mf-states`.

## Component contract

| Element | Form |
|---|---|
| Root | class `mf-<Name>` (`mf-Button`) |
| Anatomy part | class `mf-<Name>__<part>` (`mf-Button__label`) |
| Props the visuals depend on | `data-<prop>` on the root (`data-intent="primary"`, `data-full-width="true"`); the default value is written out too |
| Active states | `data-state` on the root, a space-separated list (`data-state="hover focusVisible"`) |
| Item states of a repeated part (`repeat`) | `data-state` on the item element, computed by `<name>ItemState(props, interaction)` from the contract |
| States of a part nested inside a repeated part (RadioGroup `circle`) | on the `data-state` of the enclosing item, not the root (generator `tools/generate/react.mjs`) |

The prop types from the contract match the spec: a prop with `default: null` has the type `… | null`. After defaults
are filled in (`c.props`, type `Resolved<P, D>` from `runtime.ts`), a prop with a default value is not `undefined`, but the type is not narrowed to the literal of the default value.

States are computed by `use<Name>Contract(props, interaction)` from the contract: the component supplies interaction states (`from`),
conditional ones (`when`) are evaluated from props, then `suppresses` is applied. `data-state` contains only the states after suppression,
so the CSS needs no negations.

**Adapters (D13).** A spec with `adapters` gets `<Name>Adapters` (one optional function per adapter, params typed from
the spec) and `use<Name>Adapters()` in the contract. The app plugs implementations in once:
`<MorphicalAdapters adapters={{ Icon: { iconArtwork: ({ name }) => <BrandIcon name={name} /> } }}>` (runtime); nested
providers add to the outer ones. The component calls the adapter and renders the spec's `fallback` when it returns
nothing. Test implementations sit in the fixture (`adapters`), mark their output with `data-fixture`, and a scenario
with `adapters: [name]` plugs them in.

### CSS from `visual`

- `base` goes to the `mf-base` layer, `variants` to `mf-variants`, `states` to `mf-states` sorted by priority
  (higher priority comes later and wins at equal specificity). The layer order guarantees that a state overrides a variant
  regardless of selector specificity.
- `$prop` in a token path expands to all enum values: `{color.intent.$intent.$emphasis.bg}` →
  a rule for each combination `[data-intent][data-emphasis]`. A prop without a value (without a default) has no rule,
  so the property is inherited (e.g. `tone` on Icon).
- Conditions (`when`) are translated into selectors: scalar `[data-x="v"]`, `null` `:not([data-x])`,
  `{in: …}` `:is(…)`, `{not: …}` `:not(…)`, `$state` `[data-state~="s"]`.
- A root with a `button` or `a` element gets a native appearance reset in the `mf-reset` layer. So does a part with the role
  `control` that composes nothing or Pressable, through `:where(button).mf-<Name>__<part>`, which matches only when the implementation
  renders a button. Without a `focusRing` in the spec the native outline stays. Do not repeat the reset in the component's own CSS.
- Default layout by role: a root with the `control` role is a centered `inline-flex`, a part with `gap`, `direction`, `align`,
  `justify` or `wrap` is a flex container, a root with the `icon` or `indicator` role is `inline-block` (so `iconSize` applies).

| Spec property | CSS |
|---|---|
| `background` | `background-color` (`none` → `transparent`) |
| `foreground` | `color` (`none` → nothing, the color is inherited) |
| `borderColor`, `borderWidth` | `border-color`; `border-style: solid` + `border-width` |
| `radius` | `border-radius` |
| `paddingX`, `paddingY`, `gap` | `padding-inline`, `padding-block`, `gap` |
| `width`, `height` | `inline-size`, `block-size` (`fill` → 100 %, `hug` → `fit-content` / `auto`) |
| `minWidth`, `maxWidth` | `min-inline-size`, `max-inline-size` |
| `distance` | `--mf-motion-distance` (offset of slide effects in Transition) |
| `typography` | `font-family`, `font-size`, `font-weight`, `line-height`, `letter-spacing` |
| `iconSize` | `inline-size` + `block-size` |
| `opacity`, `shadow` | `opacity`, `box-shadow` |
| `focusRing` | `outline` (style, color, width) + `outline-offset` |
| `transition` | `transition-*` for colors, opacity and shadow |
| `textAlign` | `text-align` |
| `textDecoration` | `text-decoration-line` |
| `direction`, `align`, `justify`, `wrap` | `flex-direction`, `align-items`, `justify-content`, `flex-wrap` |

A part that composes a component rendered in a portal (its spec depends on BHV-03 or BHV-04, e.g. Popover in Select,
Tooltip in IconButton) is not a descendant of the root. Its style has the selector `.mf-<Composed>.mf-<Name>__<part>` (higher specificity
than the composed component's own style) and must not depend on props or state of the root, otherwise the generator fails with an error.
The component gives the element in the portal the part class through `className`. State rules of repeated parts inside such a part (an option of
Cascader) start from the class of the panel, not from the root.
A part inside such a part (`parent: popover`, the panel of DateRangePicker, the empty text of Combobox) is out of reach of the
root too. Its selector is `.mf-<Name>__<portaled part> .mf-<Name>__<part>`, followed by the state or the prop on the part
itself (`[data-state~="stacked"]`, `[data-size="md"]`), so the component puts these attributes on that element.

A part outside the root that composes nothing (`parent: none`, the scrim of Tour) has its own class, doubled, as the selector, because the
implementation decides where it lies in the DOM. Its style must not depend on props or state of the root either.

Styles the spec does not describe (the Spinner animation, icon stroke width) belong in `src/components/<Name>.css` next to
the logic. It is LLM output with a header and hash.

## Behaviors and preferences

Notes on single behaviors and components are in [react-notes.md](react-notes.md); `npm run notes -- <ID|Name>… --target react` prints
those that concern a component and its dependencies.

- **Composition (D5):** a composing component passes its part classes and states to the composed one: IconButton
  `iconClassName` and `extraStates` (CopyButton `copied`), Button `leadingIconClassName`, `labelClassName`,
  `buttonProps` and `extraStates` (BackButton, Pagination `current`), Alert `partClassNames` and `rootProps` (Banner),
  EmptyState `partClassNames`, `rootProps`, `contentProps`, `live` and `actionLoading` (ErrorState), ErrorState
  `retryClassName` (ErrorBoundary), VisuallyHidden `rootProps` (SkipLink), Heading `id` (Section, EmptyState). The
  composed component is imported before the composer's generated CSS, so the composer's rules win at equal
  specificity (Banner over Alert, ErrorState over EmptyState).
- **Icons:** `generated/icons.ts` (the icon set, [icons.md](../icons.md)); Icon draws the elements itself and marks a mirrored one
  with `data-mirror`. It is mirrored with the `scale` property, so a component can still rotate it (TreeView turns the chevron
  the other way in right-to-left text).
- **Fill in a scenario:** a `width` or `height` `fill` check compares with an absolutely positioned probe, which sizes against the
  nearest positioned ancestor. When the target's parent is not positioned, the probe sits in an absolute holder of the
  parent's content-box size, so `fill` resolves against the same box as the target in flow (Sparkline `fullWidth`
  needs no fixture). A fixture that tests fill against a definite area gives its scene `position: relative` and a fixed
  size (Center).
- **Fill height in a flex row:** the generator writes `height: fill` as `block-size: 100%`, which resolves to nothing
  inside a flex row of auto height (the Blockquote rule came out 0 px tall). Such a part stretches with the row in the
  component's own CSS (`align-self: stretch; block-size: auto`).
- **Deviations from platform hints:** Checkbox has the `checkbox` role and focus on the root (spec contract and scenarios), not a native
  `input` in a `label`. For forms it submits a hidden field `name=value`.
- **Native and React enter and leave:** React fires `onPointerEnter` before the native `pointerleave` of the other element.
  Do not mix them on a trigger and its card. HoverCard uses native listeners on both, which also works with Link, because
  Link forwards no handlers.
- **Focus on a button that becomes disabled:** Chromium blurs it during the commit, so `activeElement` is already `body`
  in a layout effect. Remember the last focused element (the arrows of Lightbox).
- **Escape and tooltips:** the tooltip of a focused IconButton is the top dismissable layer and takes the first Escape, so
  Lightbox handles Escape on its root. Any overlay whose initial focus is an IconButton has the same problem.
- **Composed CSS:** import the composed components before the generated CSS of the composing one, so that it wins at the same
  specificity. `foreground: none` in a spec generates no CSS, the color is inherited.
- **Keeping the focus:** a Button that gets `disabled` loses the focus. To keep it after its own press, use `aria-disabled` with
  `extraStates: ['disabled']` until blur (SignaturePad).
- **Inserting text:** `document.execCommand('insertText')` keeps the undo of the browser working.
- **Hidden content the page search finds:** React writes `hidden="until-found"` as a plain `hidden`, set the attribute on the element in a
  layout effect (Transition).
- **Code, paths and shortcuts** are written in `dir="ltr"` on an inner `<bdi>`: on the element itself it would also turn its logical margins.
- **Widths:** Button and LinkButton are `fit-content`, `align-items: stretch` does not widen them: use `fullWidth`. The content of a Popover
  cuts focus rings and handles at its edge, so a panel with handles takes over the padding.

## Conformance tests

Tests run in Chromium through Vitest browser mode (Playwright), so focus, Tab, hover, computed styles and dimensions
are real. The browser is downloaded once: `npx playwright install chromium-headless-shell`.
Run: `npm run test:react` (generation with `--strict`, typecheck, tests).

Each scenario is one test. `mount` renders the component with `given` into a scene with `data-theme="light"`, attaches
`vi.fn()` to each event from the spec and replaces `given` values that are a fixture part name with content from the fixture.

**Part tree:** the contract exports `<name>Parents` (part → parent from `anatomy.parent`, default root) and each test calls
`h.structure()` before `unmount`: every rendered part element must have an ancestor with the parent's class (`none` is not checked).

**Targets:** without `target` the root; an anatomy part by the class `mf-<Name>__<part>`; a fixture part by `data-fixture="<name>"`.
The root and fixture parts are looked up first in the scene, then in the whole document (overlays and their content are in a portal).

**Fixture** (`src/fixtures/<Name>.fixture.tsx`): `parts` are values for `given`, `Scene` is a wrapper around the component.
A part used in a `node` prop is an element. A part used in a `string` prop that refers to a scene element
(`for: field` on Label) is its id, and the element in the scene carries the same id and `data-fixture`. When a scene element refers to
the component (`aria-describedby` on HelperText), the scene gives it an id through `cloneElement`.

Parts the component renders itself (Calendar days, DateField segments) cannot carry `data-fixture`: the fixture lists
them in `names` (part → accessible name, or several names when the scenario's locale changes it), and the harness finds
the first element with that name (elements with a role, a label, form controls and table cells), in the scene first,
then in the document.

**Steps before `render`** (a `resize`, a `focus` on a scene element) run before the component mounts: the
generator passes `{ deferred: true }` to `mount`, which renders the scene without the component, and the `render`
step becomes `h.render()`. A scene element focused before the render that must not be a tab stop has `tabindex -1`
(PageHeader's and Page's `before`). `focused: false` on a target that is not in the tree passes (the items of a closed
group).

The test page must not navigate away: for the duration of the test, the harness cancels navigation through the Navigation API (`navigate`). A link with `target` would open a real tab and leave the
test page in the background, where Chromium slows its timers and frames; the harness cancels such a click on the window (Angular does the same).
The component still sees an uncanceled `click` on the link.

| Step | Execution |
|---|---|
| `press` | mouse: a real click at a point where the target is on top (center, otherwise corners and edges: the scrim under the dialog window); touch and pen: pointer events + click, after touch a 500 ms pause (emulated mouse events) |
| `focus`, `blur` | `focus()`; `blur` returns focus to the start of the scene, so a following `tab` enters the scene from the start |
| `tab`, `keyDown`, `type` | real keyboard; `keyDown` is a key press and release |
| `hover`, `unhover` | mouse: real pointer movement; other pointer: pointer events |
| `pointerDown`, `pointerUp`, `pointerLeave` | pointer events with the target's coordinates (for `pointerLeave` outside it) |
| `setProps`, `wait` | a new render with merged props; waiting |
| `resize` | viewport narrow 360, medium 768, wide 1280 px (height 800), back to wide after the test |
| `scroll` | page scroll: `intoView` to the center, `outOfView` past the target, `nearTop`/`nearBottom`/`nearStart`/`nearEnd` to the edge with an 8 px margin |
| `drop` | `dragenter`, `dragover` and `drop` on the target with a `DataTransfer` carrying the named test files |
| `drag` | synthetic pointer events: down on the target (a mouse also focuses it), 12 moves one frame apart to the center of `onto` or to the viewport edge (`toward`), then up and the click a browser sends, or a pointer cancel. The harness keeps the pointer capture itself for that time (`setPointerCapture` ignores synthetic pointers): events go to the capturing element, for touch to the one it started on, otherwise to the element under the pointer. After `release: hold` a `pointerUp` step releases it where it is |
| `unmount` | the component leaves the tree (`unmountComponent`), the scene stays; overlays and layers must disappear with it |
| `chooseFiles` | a real click on the target; for its duration the harness replaces `HTMLInputElement.prototype.click` and `showPicker`, so a file input opened by the target gets the named test files and fires `input` and `change` instead of the system dialog (the test fails when the target opens no file input) |

| Expectation | Verification |
|---|---|
| `event` | call count and payload of the last call (subset) |
| `role`, `accessibleName` | role translated through `semantics.roles` of the `react` profile (none → `generic`); `dom-accessibility-api` (implicit roles, name computation per the specification); an element without an implicit role (`div`, `span`) has the role `generic`. An element with the role `generic` must not have a name, so the text the screen reader reads from the content is compared instead (without `aria-hidden` and hidden elements) |
| `focused`, `attribute`, `present` | `document.activeElement`; `getAttribute` of the `aria-*` attribute from `semantics.states` of the `react` profile (`null` = missing; for `current` any token other than `false` means true); existence (also of the root, `present: false` after unmount) |
| `visible` | `checkVisibility` (display, visibility, opacity) and more than 1×1 px remains after clipping by ancestors (`overflow`, `clip-path`, `clip`) and by the window, so visually hidden content (VisuallyHidden) is not visible |
| `state` | `data-state` on the target (boolean state), otherwise `data-<name>` |
| `style` | declarations from the same mapping as the CSS are set on a helper element next to the target and the computed values are compared (`none` for `gap` = `normal`, the default of a flex container); `hug` has no value of its own, so the target hugs when its size does not change when it is set to hug inline |
| `geometry` | rectangles with a 1 px tolerance: `inside`, `above`, `below`, `before`, `after` (fully on the given side), `sameWidth`, `centeredOn` (matching centers on the axis where the elements do not overlap). `of` is a part, a fixture part or `viewport` |
| `announced` | a live region (`aria-live`, or role `status` = polite, `alert` = assertive) with the given urgency contains the text |

Positive expectations are retried for up to 1 s (`expect.poll`), so transitions and asynchronous state do not cause false failures.
Before each test the pointer is moved outside the scene, so hover from the previous test does not affect the next one.

A step or expectation without a translation stops generation with an error once a component with an implementation uses it. After the test, the
viewport and page scroll are restored.

The accessible name of an element with no name of its own whose role reads its content (`generic`, `listitem`, `term`,
`definition`, `paragraph`) is the text of its accessible descendants, as a screen reader reads it. `centeredOn` compares
centers on the axis on which target and `of` do not overlap; a target inside `of` (a Container in the viewport) is
compared horizontally. A spec whose `fill` width is checked against a definite area has a positioned fixture area
(Center, Container, Skeleton); otherwise the style probe resolves `fill` against the content box of the target's
parent. Count props (Grid `columns`, Truncate `lines`) have no visual
property: the component passes them to its own CSS as an inline custom property (`--mf-grid-columns`).
Named test sources in `given` (`test-image-ok`, `test-image-missing`) are resolved by the harness to a local data URL
(a 4 × 3 PNG, and one that fails to decode). Named test files (`test-file-text` notes.txt, `test-file-image` photo.png,
`test-file-large` video.mp4) are zero-filled `File` objects of the stated size and type. A component's picker must
go through a file input's `click()` or `showPicker()`, not a `label` around the input, so `chooseFiles` can supply the
result. `type` first moves the caret of a focused text field to the end of its
text, as a person continues typing (programmatic focus leaves a textarea's caret at the start).


## In the project (D9)

`node <morphical>/tools/project.mjs generate <project> --target react --into <folder>` generates the template part
from the project's local manifests. The package folder has the same layout as `packages/react`:

| Path in `<folder>` | Who | Commit |
|---|---|---|
| `src/generated/` (tokens.css, `<Name>.css`, `<Name>.contract.ts`) | template | no |
| `src/index.ts` | template | no |
| `src/runtime.ts`, `test/harness.tsx` | part of the generator, copied on every `generate` | no |
| `package.json`, `tsconfig.json`, `vitest.config.ts` | copied on the first `generate`, then they belong to the project | yes |
| `test/conformance/` | template | no |
| `src/components/`, `src/behaviors/`, `src/fixtures/` | the project's LLM, header with hash (`stamp`) | yes |

The project needs dependencies like `packages/react/package.json`: `react`, `react-dom`, `react-aria`,
for Markdown `mdast-util-from-markdown`, `mdast-util-gfm-table` and `micromark-extension-gfm-table`,
and for tests `vitest`, `@vitest/browser-playwright`, `playwright`, `vitest-browser-react`, `dom-accessibility-api`,
`@vitejs/plugin-react`. Tests: `vitest run` in the package folder.
