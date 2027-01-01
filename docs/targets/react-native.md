# React Native (iOS and Android)

Reference target for React Native 0.89+ (profile `core/platforms/react-native.yaml`, platform family `mobile`). One
code base for iOS and Android, so React Native is its own platform with its own profile: its accessibility model is the
native one of the device (VoiceOver, TalkBack), not ARIA in a browser. The shared generator contract, input hash,
platform profiles and conformance results are in [targets.md](../targets.md).

Status: 258 components (34 MVP, phases 1 and 2, phase 3 up to session F6), 1057 scenarios full, 133 partial, 18 N/A and 608 untestable in Node, 0 debt. The MVP had all 34 components, with the behaviors BHV-02 controllable state, BHV-04 positioning, BHV-05 dismissable
layer, BHV-09 collection selection and BHV-10 presence. 113 scenarios run (10 of them partly, where a step is
untestable or a state is N/A), 53 are untestable in Node: keyboard, focus, typing and layout need a device runner.

## Package

`packages/react-native` (`@morphical/react-native`, private, not a workspace of the root package: it has its own
`package-lock.json`). Peer dependencies `react`, `react-native` and `react-native-svg` (icons, the spinner, the progress ring, charts and illustrations);
dependencies `mdast-util-from-markdown`, `mdast-util-gfm-table` and `micromark-extension-gfm-table` (Markdown), ESM packages that Jest has to
transform (`transformIgnorePatterns`). Tests run
in Node through Jest and the `@react-native/jest-preset`, with React Native Testing Library 14 (`test-renderer`):
no device, simulator or emulator. Setup: `npm ci --prefix packages/react-native`, then `npm run test:react-native`
(generates with `--strict` first).

| Path | Origin |
|---|---|
| `src/generated/tokens.ts`, `icons.ts`, `<Name>.contract.ts`, `src/index.ts` | template (gitignored) |
| `test/conformance/<ID>.<Name>.test.tsx` | template (gitignored) |
| `src/components/<Name>.tsx`, `src/behaviors/`, `src/fixtures/<Name>.fixture.tsx` | LLM, stamped (D12) |
| `src/runtime.ts`, `test/harness.tsx`, `jest.config.js`, `babel.config.js`, `tsconfig.json` | by hand (part of the generator) |

## Tokens (`generated/tokens.ts`)

`MORPHICAL_TOKENS` holds one flat object per mode (`light`, `dark`, `highContrast`), keyed by the token path
(`t['color.intent.primary.solid.bg']`), typed by the `MorphicalTokens` interface. Colors are hex strings (React Native
accepts `#RRGGBBAA`), dimensions are points, durations milliseconds, composite tokens are objects (`Typography`,
`FocusRing`, `Shadow`, `TransitionToken` from `runtime.ts`). Typography keeps `lineHeight` as a multiplier, `textStyle()`
turns it into points. The active mode is carried by `MorphicalThemeContext` (`useMorphicalTokens()`, default light).

**Font family.** React Native cannot tell whether a named font is bundled. `textStyle()` uses a named font from the token's list
only after the app calls `registerFonts('Inter', 'JetBrains Mono')`; otherwise it takes the first generic name: monospace →
Menlo (iOS) / monospace (Android), serif → Georgia / serif, sans → the system font. Code and Kbd therefore stay monospaced.

Icons (`generated/icons.ts`) are the icon set ([icons.md](../icons.md)), as element data
for `react-native-svg`. The color inherited by nested icons and the spinner (the counterpart of `currentColor`) is
carried by `ForegroundContext`.

## Contract (`generated/<Name>.contract.ts`)

Like React: `<name>Meta`, `<Name>Props` (props, events with payload, `mfInspect`), `<name>Defaults`, `<name>Events`,
`<Name>Part`, `<name>Parents`, `<name>States`, `use<Name>Contract(props, interaction)` and, for repeated parts,
`<name>ItemState`. Instead of CSS the contract has `<name>Style(props, states, tokens)`, which returns a `PartStyle` for
every part, resolved from the spec's `visual` section the same way as Compose. `PartStyle.style` is a React Native style
(View and Text properties together, split by `.view` and `.text`); values that are not a style are separate fields
(`foreground`, `iconSize`, `focusRing` with `.outline`, `transition`, `distance`). `PartStyle.tokens` records which token
(or literal) each property came from. A prop in `platforms.react-native.unsupportedProps` is left out of the contract and
scenarios with it are N/A.

`<name>Inspect(part, states, style, override, tag)` returns the props that identify a part for the harness: `testID`
`mf.<Name>[.<part>]`, `mfStates` and `mfTokens`. A repeated item that carries its own identity (a tab or option from
the fixture with `testID="mf-fixture.tabA"`) passes it as `tag`: the element keeps that testID and reports the part as
`mfPart`, and the harness finds parts by either. Unknown props on host components are not sent to the native side. A
composing component passes its own report to the composed one as `mfInspect` (Button gives Spinner
`buttonInspect('spinner', …)`), so the composed root reports the composing identity.

A spec with `adapters` (D13) adds `<Name>Adapters` and `use<Name>Adapters()`, the same as React; the app plugs
implementations in with `<MorphicalAdapters adapters={…}>` from the runtime. Icon mirrors an icon by `LayoutRtlContext` (runtime), which
LocaleProvider and a calendar with its own locale set; without it by `I18nManager`. Node artwork (Icon, Logo) reads the color
from `ForegroundContext`. Test implementations sit in the fixture (`adapters`) and carry `testID="mf-fixture.<part>"`.

## Components

Notes on single behaviors and components are in [react-native-notes.md](react-native-notes.md); `npm run notes -- <ID|Name>… --target react-native` prints
those that concern a component and its dependencies.

`usePressable` in `components/Pressable.tsx` is BHV-01 for every interactive component: props for the React Native
`Pressable` and the interaction states. Input type: a W3C pointer event (`onPointerDown`, Fabric) names it; a responder
press without one is `touch`; an activation without any press (VoiceOver, TalkBack, keyboard) is `virtual`. Hover comes
from `onHoverIn` (mouse and pen on iPad, Android and desktop), a touch never turns it on. A touch does not focus a
Pressable, so `onFocus` (hardware keyboard, TV remote) sets `focusVisible`. Semantics use the `role` and `aria-*` props
(`aria-busy`, `aria-disabled`, `aria-label`), decorative content is hidden with `aria-hidden`,
`importantForAccessibility="no-hide-descendants"` and `accessibilityElementsHidden`. The minimum touch target comes
from `hitSlop` and the `size.target.min` token.

Layout that needs the container size measures it with `onLayout` (Grid: cell width = container width minus the gaps,
divided by the columns; a percent width before the first layout). A view cannot pin itself, so Sticky (LAY-06) pins
inside the exported `StickyScrollView`, which pins its Sticky children natively (`stickyHeaderIndices`) and shares the
scroll offset through context; outside it Sticky stays in the flow and is never `stuck`. Item components that a
collection needs in its children are exported next to it (`ListItem`, `DescriptionItem`). The Jest Image host never
loads: the harness fires `onLoad` (400 × 300) for the named test source `test-image-ok` and `onError` for
`test-image-missing`, once per image and source. RNTL reads `checked` only for checkbox, radio and switch; for a
toggle button (`pressed` → `checked` in the profile) the harness falls back to `aria-checked` / `accessibilityState`.

## Presence and collections

`behaviors/presence.ts` (BHV-10) drives an `Animated.Value` from 0 to 1 that Transition maps to its effect (opacity,
scale, a shift by `motion.distance.sm`; slideStart and slideEnd follow `I18nManager.isRTL`). A timer from the
`motion.duration.<speed>` token ends the phase and sets the final value, so the phase never waits for the animation.
Reduced motion follows `AccessibilityInfo.isReduceMotionEnabled` at runtime. React Native cannot animate to an automatic
height, so collapse fades and scales vertically from the top. Content mounted only for keepMounted has `display: none`
and is hidden from the accessibility tree. ThemeProvider resolves `system` from `useColorScheme` and increased contrast
(iOS) and provides the token mode through context.

`behaviors/mediaQuery.ts` (BHV-23) gives the window size class, orientation, color scheme, reduced motion and the container
size class (Show). Group items `Radio` and `Segment` are exported. IconButton has an internal `mfChecked` prop so that
PasswordInput's toggle reports checked. ToggleGroup takes each button's value from its element key (ToggleButton has no value
prop), and a fixture finds the child through its `mfInspect.testID`. Of the D4 scenarios most keyboard, Tab, resize and layout
ones are untestable in Node (34 of the new ones), 2 are partial.

## Overlays

Popover, Select's list and Dialog are layers in a transparent `Modal` (BHV-03). A Modal covers the screen, so a touch
outside the layer's content lands on its backdrop: a full-screen Pressable marked `mfBackdrop`
(`behaviors/dismissableLayer.ts`), which closes the layer when the spec allows (BHV-05). A touch on the trigger of an
open Popover also lands there and closes it. The Android back button and the iOS escape gesture arrive as
`onRequestClose`, the counterpart of Escape. The Modal keeps the screen reader inside the layer, which replaces focus
containment (BHV-06) and scroll lock (BHV-11); on open accessibility focus moves into the layer. Placement
(`behaviors/positioning.ts`, BHV-04) uses the trigger's window rect from `measureInWindow`, flips to the other side
when the layer does not fit, and clamps it inside the window.

Tooltip is not a layer: it is laid out next to its trigger (absolute) and does not block the screen. It opens on pointer
hover (mouse, pen, trackpad) after the delay, with warm-up between tooltips; touch never opens it. Its text reaches the
screen reader as the trigger's `accessibilityHint`, except in IconButton, whose label is already the name. CloseButton
gives IconButton its own root tokens and report through an internal `mfRoot` callback. Alert is a live region on
Android (`accessibilityLiveRegion`); iOS has none, so it announces the message with `AccessibilityInfo`.

## Fields

React Native has no `<label for>`. A label names a field through `aria-labelledby` (read by Android) pointing at the
`nativeID` of the label text (`labelIdFor(fieldId)` in `runtime.ts`); FormField also sets `accessibilityLabel` for iOS,
which has no labelledby. The required indicator is a hidden sibling of that text, so it never enters the name. The
error and helper text become the field's `accessibilityHint` (error first). A press on a Label focuses the field
registered under its `for` (`registerField`, `focusField`). React Native has no invalid or required state: the profile
marks them N/A, FormField still sets `aria-invalid` and `aria-required`.

## Conformance tests (Jest, React Native Testing Library)

The harness `test/harness.tsx` renders the component inside a scene (`testID="mf-scene"`, fixture `Scene`), records
events with `jest.fn`, finds parts by `testID` (scene parts `mf-fixture.<name>`) including hidden elements, and reads
states and style tokens from `mfStates` and `mfTokens`. A repeated part means its first item in tree order. A fixture part the component renders itself (a calendar day, a
date segment) has no testID of its own: the fixture lists its accessible name in `names` (part → name), and the harness
finds the element with a role and that name when no testID matches; `{ name, within }` looks only inside that part (the two
"day" segments of a DateRangePicker). Role, name and accessibility states come from the React Native
Testing Library helpers (`getRole`, `computeAccessibleName`, `computeAria*`, `isHiddenFromAccessibility`).

| Action | Translation |
|---|---|
| `press`, `longPress` | `userEvent.press` / `longPress` (responder events through Pressability), preceded by `pointerDown` with the pointer type |
| `pointerDown`, `pointerLeave`, `pointerUp`, `pointerCancel` | responder events: grant inside a fixed 100 × 40 press area, move outside it, release (outside when the target differs from the pressed one), terminate |
| `hover`, `unhover` | `pointerEnter` / `pointerLeave` when the host has them, otherwise `hoverIn` / `hoverOut` |
| `setProps`, `unmount` | `rerender` |
| `chooseFiles` | the mount plugs in a test `filePicker` adapter for the component; the step sets the named test files (`{ uri, name, size, type }`) it returns once, then presses the target |
| `drop` | N/A: React Native has no drop of files from the operating system (`fileDrop` unsupported) |
| `wait` | real timers inside `act`; a test may run 30 s (`jest.setTimeout` in the harness), since a toast's dwell plus its exit is over Jest's default 5 s |
| `focus`, `blur`, `tab`, `keyDown`, `type` | untestable: no focus model, Tab order or key events in the test renderer |
| `drag` | untestable (`dragging`): no positions to drag between; the way without dragging (press the handle, press the target) is tested |
| `resize`, `scroll` | untestable: no layout engine (Dimensions is mocked) |

| Expectation | Translation |
|---|---|
| `role` | `role` or `accessibilityRole`; `Text` = `text`, `TextInput` = `TextInput` (a text field has no role in React Native) unless it has an explicit role (NumberInput: `adjustable`) |
| `attribute` | profile keys `disabled`, `selected`, `checked`, `expanded`, `busy`, `valueNow`, `hidden`, `live`, `modal`, `readOnly`; absence counts as false except for `checked` and `expanded` |
| `visible` | present, and no ancestor with `display: 'none'`, `opacity: 0`, a closed `Modal` or a 1 × 1 clip (visually hidden) |
| `announced` | a live region (`aria-live`, `accessibilityLiveRegion`, role `alert` or `status`) contains the text, or `AccessibilityInfo.announceForAccessibility` was called (queued or plain = polite, `queue: false` = assertive) |
| `style` | the token the part reports (`mfTokens`), as in Compose |
| `geometry`, `focused` | untestable (no layout, no focus model) |

The profile marks keyboard, geometry, viewport and scrolling as supported by the platform but untestable by the tool,
so these scenarios count as passed for ☑ but are not verified. They are the gap to close with a device-level runner
(Detox or Maestro) later.

## Pitfalls

- Text color is not inherited from a View in React Native. Components with a foreground (Box, Surface, Button)
  provide it through `ForegroundContext`, Morphical Icon and Spinner read it; Text and Heading always set their own tone.
- A width of `fill` maps to `alignSelf: 'stretch'`, which fills the cross axis. A part that must fill the main axis of
  a row (Divider lines) adds `flexGrow: 1` itself.
- `flex: 1` sets the basis to 0, so such a child adds nothing to the width of a parent that hugs its content (a Listbox in a
  Popover). Use `flexGrow: 1, flexShrink: 1` there, or give the parent a width (MonthPicker's grid).
- Typing (`type`) belongs to the keyboard capability, so text entry scenarios are untestable here even though React
  Native Testing Library could type into a TextInput. Splitting text entry out of `keyboard` in
  `core/platforms/_capabilities.yaml` would change the other profiles too; it is an open point.
- A new LLM file starts with `inputs:HASH`: stamp it before `npm run generate`, the generator rejects the placeholder.
- `npm run test:react-native` generates every target with `--strict`, so it fails while another target has stale files
  (parallel agents). `npm run test:one -- <ID…> --target react-native` regenerates only this package.

- In React Native 0.89 `View` is a function component: type refs as `ComponentRef<typeof View>`, not `View`.
- `stamp --reviewed <ID>` restamps the files of that ID in every target (and records the given model on them).
  Finish edits before the first stamp, or reset the header of the edited file to `inputs:HASH` and stamp again
  without `--reviewed`: only that file is restamped.
- React Native Testing Library 14 is async: `render`, `fireEvent` and `rerender` return promises.
- Pressability holds `pressed` for at least 130 ms after release; the harness waits 150 ms after a press phase.
- Pressability measures the press area on grant; without layout the region would be empty and a move outside would be
  ignored, so the harness answers `measure` with a fixed region.
- `react-native-svg` elements drop props they do not know (testID passes, `mfStates` and `mfTokens` do not), so a part
  drawn in SVG carries its report on a View layer around its own `Svg` (Sparkline, ProgressCircle), not on the `Path`.
- Hermes ships `Intl.NumberFormat`, `DateTimeFormat` and `Collator`; `Intl.RelativeTimeFormat` only in newer engines.
  An app on an older one installs the `@formatjs/intl-relativetimeformat` polyfill (the package adds no dependency);
  without it RelativeTime falls back to the absolute date as its text. Jest runs in Node, which has it.
- `PanResponder` counts `dx` and `dy` from the grant, not from the touch: with a slop before the grant the dragged thing lags
  behind the finger by that distance. Remember the movement seen in `onMoveShouldSetPanResponder` and add it.
- FlatList keeps the first `initialNumToRender` rows mounted for good (its scroll-to-top optimization). VirtualList lowers
  the number to 0 once the list is measured, so the first rows leave the tree like any other.
- `fill="currentColor"` in `react-native-svg` resolves to the `color` of the `Svg`, not to its stroke (starFilled).
- Tooltip's wrapper is `alignSelf: 'flex-start'`, so an IconButton in a centered row needs a wrapper with
  `alignSelf: 'center'`. `Text` is the same: pass `mfStyle={{ alignSelf: 'center' }}`.
- The velocity of `PanResponder` is that of the last move: treat it as 0 when the finger rested before the release.
- In tests, state updates inside one long `act` are applied only at its end: wait in short steps when timers follow each
  other.
- Numbers in names follow the device locale (a Czech system reads "3,4"): wrap such a test in LocaleProvider.
- `height: fill` becomes `flexGrow: 1`, which in a row widens the part instead of making it higher: use `alignSelf: 'stretch'` with
  `flexGrow: 0` (Divider, Blockquote, SideNav and NavigationRail had this fault).
- Yoga adds growth on top of `minWidth`: equal columns need the same `flexBasis`, not a basis of 0 with a minimum. Round computed widths
  down to 0.01, otherwise the last cell of a row can wrap.
- `alignSelf: 'stretch'` with a `maxWidth` puts the element at the start, not in the middle: use `alignSelf: 'center'` with
  `width: '100%'` (Dialog had this fault on wide windows).
- `fullWidth` of a button works only in a column; in a row (the footer of a Card) wrap it in a View with `flex: 1`.
- There is no subgrid: PricingTable measures the blocks of its plans and gives each row the highest value.
- A horizontal ScrollView in RTL: on iOS the offsets are mirrored, so `scrollToEnd` reaches the logical end; on Android `x: 0` is the left
  edge, which is the logical end (Cascader; read from the React Native sources, not checked on a device).
- The focused element cannot be read: MiniCart goes by the item pressed last, and moves only accessibility focus, not that of a hardware
  keyboard.
- Jest does not see layout faults: bundle the component with react-native-web and look at it in Chromium.
- Props starting with `mf` (`mfPanelRef`, `mfOver`, `mfHandle`, `mfInspect`…) are for composing components only, not for apps.
- A ref of an `Animated.View` is attached after the layout effects of its children: measure in `useEffect`.
- List props (`selectedKeys`, a group's `value`) are read-only arrays in the contracts; take them as they are, never as joined strings.
