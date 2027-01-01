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
- A root with a `button` or `a` element gets a native appearance reset in the `mf-reset` layer.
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

Styles the spec does not describe (the Spinner animation, icon stroke width) belong in `src/components/<Name>.css` next to
the logic. It is LLM output with a header and hash.

## Behaviors and preferences

- **Presence (BHV-10, `usePresence`):** returns the phase (`status`), mounting (`mounted`) and the target appearance (`shown`).
  On enter, the first frame is in the initial appearance and the target comes two frames later, so the CSS transition has
  a starting point. The end of the phase is set by a timer based on the token `--mf-motion-duration-<speed>` read in the element's context (subtree theme),
  not by `transitionend`. The component exposes `data-shown`, `data-status` and, with reduced motion, `data-reduced` (transitions off).
  Content in the exiting phase is `inert`, content kept only because of `keepMounted` is `hidden`.
- **Transition (PRI-17):** the effects are in `Transition.css`: fade (opacity), scale (0.96), slide* (offset `--mf-motion-distance` from the `distance` token,
  start/end by text direction), collapse (height through `interpolate-size`). Curve `motion.easing.enter` on enter,
  `motion.easing.exit` on exit.
- **Media query (BHV-23, `src/behaviors/mediaQuery.ts`):** window and container size class from the breakpoint tokens, orientation, pointer,
  color scheme, reduced motion and contrast; used by Show.
- **Controlled state (BHV-02, `useControllableState`):** the mode is decided at the first render, `onChange` only when the value changes.
- **Collections (BHV-07 to 09):** `useRovingFocus` (tab stop, arrows, Home/End, loop, memory), `useTypeahead`, `useSelection`
  and `collectItems`. Items are elements that carry data: `<Tab id>`, `<TabPanel id>` (Tabs), `<Option id>` (Listbox).
  Extra attributes (`data-fixture`) go to the rendered item element. Key lists (`selectedKeys`, a group's `value`) are
  `list` props, `readonly string[]` in the contract; Listbox reports `{ keys: string[] }`, Select passes its single key
  as a one-item list.
- **Live announcer (BHV-12, `src/behaviors/liveAnnouncer.ts`):** `announce(message, politeness)` writes into one pair of
  visually hidden live regions (polite, assertive) at the end of `body`, one frame after clearing them, so a repeated
  message is read again. The container carries `data-mf-layer`, so a modal Dialog does not make it inert.
- **Clipboard (BHV-22, `useClipboard`):** `navigator.clipboard.writeText`; only after the write resolves it turns on
  `copied` for the timeout, fires `onCopy` and announces the message politely; a rejected write fires `onError` only.
  The timeout is the enum `short | normal | long`, read like presence durations from the token
  `--mf-motion-hold-<timeout>` in the context of the element the hook gets (`element`, CopyButton's button).
  The test browser grants the clipboard permission (`contextOptions` in `vitest.config.ts`).
- **I18n (BHV-14, `src/behaviors/i18n.tsx`):** `useI18n({ locale, direction })` resolves the locale (an explicit tag
  that `Intl.getCanonicalLocales` accepts and Intl has data for, otherwise the nearest provider's, at the root
  `navigator.language`) and the direction (`Intl.Locale` text info, otherwise the likely script; without an own locale
  the parent's direction). `I18nScope` hands the result to a subtree; `numberFormatter` and `dateFormatter` cache Intl
  objects; `parseNumber` parses typed text in the locale (separators and digits from `formatToParts`). LocaleProvider
  is a `div` with `lang` and `dir` and wraps React Aria's `I18nProvider`. FormattedNumber and FormattedDate format
  through Intl only (FormattedNumber exports `numberFormatOptions` / `formatNumber`, reused by NumberInput) and render
  nothing for invalid input. FormattedDate is a `time` element with `dateTime`; a calendar date is formatted in UTC
  from its UTC midnight, so it never shifts a day.
- **Form validation (BHV-13, `src/behaviors/formValidation.tsx`):** Form uses `useFormValidation` on a `form` element
  (`noValidate`, `aria-busy` while submitting) and provides `FormValidationScope`. Every FormField inside registers
  through `useFieldValidation`: constraints are read from the field element by its id (an empty value with `required`,
  `validity.typeMismatch` for email and url, `validity.tooLong`, an unchecked required checkbox role), so fields need
  no changes to be validated. Input and focus events bubble to the FormField root: the first `input` marks the field
  changed, leaving it (focusout outside the field) shows its error with `validateOn` blur or after a submit, and once
  shown every `input` re-checks it. The check after leaving runs in a timeout, after the control's own blur handling
  (NumberInput commits its text). Inside a Form the field carries an explicit `aria-invalid="false"` when valid, and the
  form's error adds `invalid` to the root's `data-state` (also over a composer's, so TextField's frame turns red). The
  submit handler orders the registered fields by document position, focuses the first invalid one (or the first
  focusable inside it) and fires `onInvalid`, otherwise `onSubmit`. Reset lets the native reset run, then calls each
  registration's reset: FormField clears its error and calls `onFormReset` (TextField returns to `defaultValue`,
  NumberInput passes its own through InputGroup's `field`). Built-in messages are English (`Fill in this field`,
  `Enter an email address`).
- **Portal (BHV-03, `Portal`):** a `data-mf-layer` container at the end of `body` with the z-index of its layer token (`--mf-layer-*`, FND-10:
  dropdown < sticky < overlay < modal < popover < toast < tooltip; Popover uses `popover`, so it shows above a Dialog). It takes over `data-theme`, `data-brand`, `data-density`, `dir` and `lang` from the nearest
  ancestor of the place where the portal stands (a hidden marker element) and follows their changes. Inside an
  OverlayProvider (SYS-06, `OverlayHostContext`) the container goes into the provider's layer host (its last child)
  instead of `body`, and waits for the host on the first render. A modal layer makes inert every sibling on the way from
  its layer container up to `body` that is not a layer container, so it also works with the host inside the page.
- **Positioning (BHV-04, `usePositioning`):** its own computation with `position: fixed`: side and alignment (start/end logically by text direction),
  offset from `--mf-space-inline-<offset>`, flip to the opposite side, shift into the viewport with padding
  `--mf-space-inset-<collisionPadding>` (always overlapping the anchor), anchor width, arrow centered on the anchor away from rounded corners.
  Recomputed on scroll, window resize and anchor or content size changes. On the floating element it sets `data-side` and the variables
  `--mf-available-width` and `--mf-available-height`. It takes elements, not refs, so it reacts to content mounted into the portal later.
- **Dismissable layer (BHV-05, `useDismissableLayer`):** a shared layer stack. Escape and a press outside close only the top layer,
  a press into a lower layer closes the layers above it, a press on the trigger does not close the layer (the trigger toggles it itself), `pointerdown` decides.
- **Focus scope (BHV-06, `useFocusScope`):** initial focus (`initialFocus`, `[data-autofocus]`, the first focusable, otherwise the container),
  trapping with Tab and `focusin` (only the top scope; focus in a layer container opened later, a Popover from a
  Dialog, is not pulled back), focus return. The return runs in a microtask after commit: after the mutation phase, React
  returns focus to the element that had it at the start of the commit, and would overwrite focus moved in a layout effect cleanup.
- **Scroll lock (BHV-11, `useScrollLock`):** counted locks on `html` with scrollbar width compensation.
- **Overlays:** Popover (non-modal, Tab from the end of the panel goes to the element after the trigger and closes the panel), Dialog (modal: trapped focus,
  locked scroll, page content outside the layers is `inert`), Tooltip (delay on hover, immediate on keyboard focus, not on touch,
  warm-up 500 ms, the pointer can move onto the bubble). A composing component passes Popover its own trigger attributes, the panel role
  and initial focus (Select), IconButton turns off `aria-describedby` on the Tooltip (the tooltip text is its name).
- **Alert:** `role` by `live` (`off` → `group`, `polite` → `status`, `assertive` → `alert`) and always `aria-live`. With a live region,
  the content is inserted one frame after mounting, so the screen reader announces it.
- **FormField:** the field gets its attributes by cloning `children`; a composing component (TextField) instead passes
  `renderControl(field)` and its classes and `data-state` through `rootProps` (one root for both components).
- **Groups (D4):** the items `Radio` (RadioGroup) and `Segment` (SegmentedControl) are exported; group children are arrays in fixtures.
  Existing components were extended for composition: Checkbox passes `data-fixture`, Fieldset `rootProps`, ToggleButton `value` and
  `buttonProps`, IconButton `buttonProps`, TextField slots, `rootData` and `inputRef`. PasswordInput's input has an explicit
  `role="textbox"` (a password input has no implicit role). RemovableChip restates the remove button size in its own CSS, because
  IconButton's size variant otherwise wins.
- **Composition (D5):** a composing component passes its part classes and states to the composed one: IconButton
  `iconClassName` and `extraStates` (CopyButton `copied`), Button `leadingIconClassName`, `labelClassName`,
  `buttonProps` and `extraStates` (BackButton, Pagination `current`), Alert `partClassNames` and `rootProps` (Banner),
  EmptyState `partClassNames`, `rootProps`, `contentProps`, `live` and `actionLoading` (ErrorState), ErrorState
  `retryClassName` (ErrorBoundary), VisuallyHidden `rootProps` (SkipLink), Heading `id` (Section, EmptyState). The
  composed component is imported before the composer's generated CSS, so the composer's rules win at equal
  specificity (Banner over Alert, ErrorState over EmptyState).
- **Navigation (D5):** NavItem, Pagination and Stepper carry `current` as `aria-current` with the specific token (`page`
  for a link or page item, `step` for a step). SkipLink is a Link inside VisuallyHidden with `revealOnFocus`; the
  target gets `tabindex="-1"` only when it has none. ErrorBoundary is a function around an internal class
  (`getDerivedStateFromError`, `componentDidCatch`) with a `display: contents` root; every reset (retry, new `resetKey`)
  remounts the children with a new key and fires `onReset`.
- **Forms and files (D6):** FormField takes `partClassNames` (FileUpload's `error` class on its ErrorMessage) and
  `onFormReset`. NumberInput is an InputGroup with a controlled text: the typed draft is kept apart from the committed
  number and parsed, clamped and snapped on blur or Enter (Enter is not prevented, so it still submits a form); the
  input carries `role="spinbutton"`, `aria-valuenow` and `aria-valuetext` through `field.inputProps`, the step
  IconButtons (`tabIndex -1`, mouse down prevented, no tooltip) sit in `field.end`, and `NumberInput.css` restates
  their icon size in `mf-variants`, because IconButton's size variant otherwise wins. FileUpload is a FormField whose
  control is a `role="group"` drop zone (drag events with `Files` in `dataTransfer.types`; a drop is always prevented,
  so the browser never opens the file) with a Button that clicks a hidden `input type="file"`, or calls the
  `filePicker` adapter when one is plugged in.
- **Menus and notifications (D7):** Menu is a Popover with `role="menu"` (Popover takes `panelProps` for the id and
  `aria-labelledby` of the trigger). Items are `MenuItem`, `MenuSection` and `MenuSeparator` elements; the list is
  mounted fresh on every opening, so roving focus starts on the first item (or the last after ArrowUp). Menu wires its
  trigger itself: a plain element gets the attributes and `onClick`, a Button or IconButton gets them through
  `buttonProps` and toggles through `onPress` (MenuButton, the Breadcrumbs overflow). Link and CloseButton pass
  `data-fixture`, Dialog takes `rootProps` (AlertDialog's data attributes) and exports `useInertOutside` (Drawer).
  Toast renders into the region of the nearest ToastProvider through `createPortal` (`ToastRegionContext` in
  `Toast.tsx`), otherwise alone in the toast layer. React events bubble through the React tree, not the DOM, so the
  region does not see pointer or focus events of the toasts portaled into it: it listens on its DOM element
  (`pointerenter`, `focusin`). The queue is the registration order of open toasts; only the first `maxVisible` mount,
  announce and run their timer (remaining dwell time from `--mf-motion-dwell-<duration>`, kept across pauses).
- **Collections and data (D8):** Combobox is a TextField (`slots.inputProps` carry the combobox role, `aria-expanded`,
  `aria-controls`, `aria-activedescendant`) with a Listbox in virtual focus mode (`virtualFocusKey`: items are not
  focusable, carry ids from `listboxOptionId`, a press prevents focus; `busy` sets `aria-busy`) in a Popover anchored to
  the field frame (`anchor`: positions the panel, sets its width and counts as the trigger for outside presses; an
  anchored Popover does not return focus on closing, because focus never left the input, and a return would pull focus
  back from the element Tab moved to: React commits the close in a microtask between the input's `blur` and the next
  element's `focus`). Filtering is React Aria's `useFilter` with base sensitivity (locale-aware, case-insensitive).
  Accordion items are `AccordionItem` elements rendered as Collapsibles; Collapsible takes `headingLevel`,
  `headingClassName`, `triggerId` and `triggerProps` (an `h<level>` with an explicit `aria-level`, since a native heading
  has no attribute to read), and the arrows use `useRovingFocus` movement without its single tab stop. ItemList rows are
  `ItemListItem` elements (List, TYP-09, already exports `ListItem`); the row action (`actionProps` for its attributes)
  is a button or a link with an `::after` stretched over the positioned row, the trailing slot sits above it with
  `z-index`. Table items are `TableColumn`, `TableRow` and `TableCell`; the scroller measures overflow with a
  ResizeObserver and gets `overflow-x: auto` and `tabIndex 0` only while scrollable, so without overflow a sticky header
  sticks to the page (an `overflow` scroller would otherwise become its sticky container).
- **Dates (D9):** values are ISO calendar dates held as plain year, month and day numbers; arithmetic and formatting go
  through UTC midnight (`Date.UTC`, Intl with `timeZone: 'UTC'`), so no time zone shifts a day, and only "today" is read
  in local time. The components are written by hand rather than with React Aria's date hooks (no direct dependency on
  `react-stately` or `@internationalized/date`, and exact names: React Aria adds "Today" and "selected" to the day
  names). The date and time functions are shared in `src/behaviors/calendarDate.ts` (see E6).
  Calendar is a `table` with `role="grid"` named by the heading; weekday headers are `th` named by the full weekday
  (the short name is `aria-hidden`); each day is a `td` gridcell with the full date as `aria-label`, `aria-selected`
  on every day, `aria-current="date"` for today and `aria-disabled` when unavailable (still focusable). The first day of
  the week comes from `Intl.Locale` week info (region fallback). The focused date decides the visible month; keyboard
  moves set it and a layout effect focuses the new cell after the render, Previous / Next move the tab stop to the
  selected day, today or the 1st. Unavailable days are also struck through (not color alone). DateField is a FormField
  whose control is a `role="group"` frame of `role="spinbutton"` segments (order and separators from `formatToParts`,
  names from `Intl.DisplayNames` `dateTimeField`); typed digits stay a draft until the segment is full or left, so
  only complete dates are reported (a year is complete at four digits), and shown as reported (February 31 becomes the
  last day). Segments and the draft are mirrored in refs:
  moving focus inside a key handler blurs the segment synchronously, and its blur handler must see the state the key
  handler just set. A complete date losing a segment reports `null`. DatePicker's root (`mf-DatePicker`) is the row of
  the DateField frame and the calendar IconButton, passed to DateField through `renderField`, so the label and the
  messages stay outside the row; the button triggers a Popover (`triggerProps={}`, attributes through `buttonProps`)
  whose initial focus is the calendar's tab stop, or calls the `datePicker` adapter instead.
- **Dates and times, shared parts (E6):**
  - `src/behaviors/calendarDate.ts`: date math, week start, HH:mm times, unit names, digits. Its `calendarFormatter`
    formats in UTC and switches a locale with other months (fa-IR) to the Gregorian calendar, which the grids show.
    `timeFormatter` picks the locale's clock or the forced one.
  - `src/behaviors/composedValue.ts` (`useComposedValue`): a value of parts filled one by one (segments, two dates, date
    and time). It reports complete values only, the empty value once when a part is lost, and after every render makes the
    parts agree with the value, so a change a controlled parent refuses goes back.
  - `calendarParts.tsx`: header, month table, gridcell, keyboard moves, focus after a turn, announcement (Calendar,
    RangeCalendar, MonthPicker). `segmentedField.tsx`: typing, stepping and clearing (DateField, TimeField).
    `pickerPopover.tsx`: the button with its panel or adapter (DatePicker, TimePicker, DateRangePicker).
  - Left and Right move to the neighbouring segment on the screen (by its rectangle). In right-to-left text hour and minute
    stay left to right (`ltr` group), and so does a date whose separators carry no right-to-left mark (Hebrew).
    A separator is a flex item, so it needs `white-space: pre` to keep its spaces ("16. 12. 2026").
  - RangeCalendar keeps the first visible month apart from the focused day and turns no further than needed. Days next to
    each other in a range and a week get `data-joined` (`before`, `after`), which squares the corners into one band. The
    previewed day under the pointer or focus is `inRange`; `rangeEnd` is only a chosen end. Escape stops at the calendar
    only while a range is started; DateRangePicker calls `cancelRef` when focus is on the presets.
  - The picker panels anchored to the row pass the button as `pressExempt`, otherwise a press on it would close and reopen
    the panel. The DateRangePicker panel carries its state `stacked` itself (a part inside a portaled part). Presets are `DateRangePreset` elements (`id`, `start`, `end`).
  - The class of the TimePicker and DatePicker root is on the row of the frame and the button, not on the FormField, so
    DateTimePicker sizes its flex items by `.mf-DateField` and `.mf-TimeField`.
- **App frame (D10):** TopBar is a `header` with an explicit `role="banner"`, the nav part a `nav` named by
  `navLabel`, the menu button an IconButton with `aria-expanded` through `buttonProps`. SideNav and BottomNav are `nav`
  elements with `ul`/`li` lists; their items are `SideNavItem` / `SideNavGroup` (`listProps` to the group's list,
  `toggleProps` to a collapsible group's trigger) and `BottomNavItem` elements. A SideNav group list is named by
  `aria-labelledby` (the plain label or the Collapsible trigger through `triggerId`); a collapsible group holding the
  current key starts open (`defaultOpen`). BottomNav items are links written with `useLink` like NavItem; the badge sits
  on the icon before the label, so a counted item gets `aria-label` "label count". Their list items are positioned,
  so a fill width resolves against the item's slot. PageHeader is a `div` (a `header` outside `main` would be a
  banner); its heading group is `flex: 1 1 max-content`, so it grows into the space the actions leave and takes its own
  line when they do not fit; with `focusOnMount` an effect gives the h1 `tabindex -1` and focuses it once (no ring on
  `:focus`). AppShell supplies the TopBar menu contract through `TopBarMenuContext` (exported by TopBar) and closes the
  drawer through `SideNavNavigatedContext` (exported by SideNav, provided only around the drawer's content); both
  components read them optionally. The sidebar renders only from `navBreakpoint` up (window size class); below it the
  same node goes into a modal start Drawer titled `navLabel`, and growing past the breakpoint closes an open drawer (a
  transition from collapsed, not on mount). The header and the sidebar are sticky on the sticky layer; the sidebar sits
  below the header's measured height (`--mf-app-shell-header-size`). `main` has an id and `tabindex -1` (SkipLink
  target; SkipLink takes `linkClassName`, so the AppShell part class is on the focusable link), the aside an explicit
  `role="complementary"`, the footer `role="contentinfo"`.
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
- **Text, progress and data (E1):** Blockquote is a `figure` (margin 0) with the decorative rule span, a `blockquote`
  for the quote and a `figcaption` for the attribution (the source a `cite`), outside the quotation. Mark without query
  is a `mark`; with query a `span` of plain runs and `mark` matches, found with `indexOf` (literal) on text lowercased
  per code point with `toLocaleLowerCase(locale)` and an index map back to the original (lowercasing may change the
  length). RelativeTime is a `time` with `dateTime`, text from `Intl.RelativeTimeFormat`; its clock (`now` plus the
  real time elapsed since mount) ticks in whole seconds, so an instant exactly a unit away keeps its count for its first
  second instead of truncating at once; one timeout to the next multiple of the unit or the next unit threshold (at
  most a day). The absolute date is a `hidden` span referenced by `aria-describedby` and the `title` of an inner span:
  a `title` on the time element itself would become its accessible name. ProgressCircle and Meter use react-aria's
  `useProgressBar` / `useMeter` (which clamp `aria-valuenow` themselves; the components clamp too, for the fill).
  ProgressCircle's track is the root's border; the arc is the fill element laid over the root's border box (inset by
  the stroke) with its intent-colored border cut by `mask-image: conic-gradient(…)`, which starts at the top, runs
  clockwise and does not mirror in right-to-left; the sweep is a registered custom property, so it transitions. Meter
  computes the region with the HTML meter algorithm (`meterRegion`) and passes it as the interaction states. Sparkline
  is an SVG (`role="img"`, `aria-label` of label and summary) with a 100 × 100 viewBox, `preserveAspectRatio="none"`
  and `vector-effect: non-scaling-stroke` on the line; its own CSS paints the parts (`stroke`, `fill`) from the same
  tokens the generated CSS writes as border and background, pads line plots by half a stroke, and mirrors the drawing
  with `:dir(rtl)`. Values outside a given range are held at its edge. Figure is a `figure` with `role="group"` and
  `aria-labelledby` to its `figcaption`, the picture an Image with the part class.
- **Actions, overflow and loading (E3):** `useOverflowDetection` (`src/behaviors/overflowDetection.ts`, BHV-20) measures the
  items of a row and says which do not fit; Toolbar and ActionBar draw those in a More menu. Items are `ToolbarItem` (id,
  label, icon, disabled) and `ToolbarSeparator`: data, because the same action is drawn in the row and in the menu.
  react-aria stops `click`, `pointerdown` and Enter from bubbling out of a Morphical Button, so a parent that reacts to a
  press of a projected button (Toast) listens in the capture phase and on the key release. React events bubble through
  portals: a handler on a component with a menu checks `currentTarget.contains(target)`. Focus leaves an area that becomes
  inert in the layout effect of the same commit, before the browser drops it (LoadingOverlay).
- **Form fields (E4):** fields that rewrite what is typed share `src/components/textEditing.ts`: `useTextEditing` reports each
  edit once and leaves the text alone while an IME composes, `splitEdit` reads an edit as the user's characters before it,
  the inserted text and the characters after it (a deleted separator deletes its neighbor), `useDataCaret` restores the
  caret by the number of the user's characters, also after a refused edit. PinInput is one transparent input over
  `aria-hidden` cells. Groups of digits need `dir="ltr"` on the input, otherwise they change order in right-to-left text.
  Select has an `embedded` trigger for another field's frame, NumberInput an `amount` mode, FileUpload exports its checks,
  drop and picker, RemovableChip `useChipRemoval`. React events of a Popover opened from a field frame bubble to the frame
  through the portal: check `currentTarget.contains(target)`. ImageUpload turns off the project's `imageSource` adapter for
  object URLs. Parts without a role or a name (PinInput cells, tags) are tagged by the fixture's Scene with a MutationObserver.
- **Dragging, sorting and long lists (E2):** `usePointerDrag` (`src/behaviors/pointerDrag.ts`, part of BHV-01) tells a press
  from a drag on one element: past `--mf-gesture-slop` a drag starts, the element captures the pointer, Escape and
  `pointercancel` cancel. The browser fires a click after a drag as well (on the capturing element); `isDragClick()` tells it
  apart, so every handle that also reacts to a press must ask it. `useResizable` and `useDragDrop` build on it, `useSortable`
  on `useDragDrop`. Presses on handles come from the native `click`, which covers the pointer, Enter, Space and screen
  readers alike (`detail` 0 = not a pointer). SplitView passes the size to the layout as `--mf-split-view-size`; the
  pressable area is a `::before` of the handle, `size.target.min` across. With an item picked up without dragging,
  capturing listeners on `document` take the next press, so a control inside the target row is not activated. Sortable
  finds the row under the pointer by the rectangles measured at the pick up plus the scrolling since then, moves the preview
  by transforms only, and clamps the dragged row to the list (its transform would otherwise extend the scroller and
  autoscroll forever). Only the position along the list counts: past its ends the row takes the first or the last place. After a drop the
  transforms go away without a transition in the same render in which the elements get their new order; React gives focus
  back to a moved element itself. VirtualList's rows are in the flow, the rest of the length is the padding of the
  list; a focused row outside the window is absolutely positioned at its offset, in its order in the DOM, so React
  never moves its element (a move would blur it). The first row in view is the anchor that measured sizes and added
  rows must not move (`overflow-anchor: none`); the estimate for unmeasured rows is fixed after the first measurement,
  because a changing average would shift every row above. The window is rendered with `flushSync` in the scroll event,
  before the frame is painted. With rows of very different heights, a correction during a smooth End scroll may stop it
  short of the end; the next End finishes it. For composition ItemList takes `rootProps`, `ref` and `extendRow(key)`
  (`rowProps` with className and `data-state` joined to the row's own, `end` for a control after the trailing element),
  ScrollArea takes `rootProps`.
- **Deviations from platform hints:** Checkbox has the `checkbox` role and focus on the root (spec contract and scenarios), not a native
  `input` in a `label`. For forms it submits a hidden field `name=value`. A trigger part that is a `button` inside the component
  (Collapsible) has a native appearance reset in the component's own CSS, the generator resets only the root.
- **Selection (E5):** the items of ChoiceCard, ColorSwatch and Rating use `useRadioItem` from RadioGroup. A group's tab stop
  is the chosen item, not the last focused one. Up raises a Rating, the opposite of a list, and its horizontal arrows
  follow the text direction. RangeSlider keeps hover, focus and dragging on each thumb: the generated CSS puts these
  states on the root, so `RangeSlider.css` repeats the rules per thumb with the same tokens. When both thumbs lie on one
  spot, the first move that can change a value picks the thumb.
- **Gestures (BHV-24):** `useGestures` builds on `usePointerDrag` with `capture: 'start'`, without pinch. It listens for
  pointerdown in the capture phase, because react-aria stops it on buttons inside, and follows the pointer on the document
  until the slop, because a fast mouse leaves a low handle before its first move. An image inside needs `dragstart`
  prevented.
- **Native and React enter and leave:** React fires `onPointerEnter` before the native `pointerleave` of the other element.
  Do not mix them on a trigger and its card. HoverCard uses native listeners on both, which also works with Link, because
  Link forwards no handlers.
- **Focus on a button that becomes disabled:** Chromium blurs it during the commit, so `activeElement` is already `body`
  in a layout effect. Remember the last focused element (the arrows of Lightbox).
- **Escape and tooltips:** the tooltip of a focused IconButton is the top dismissable layer and takes the first Escape, so
  Lightbox handles Escape on its root. Any overlay whose initial focus is an IconButton has the same problem.
- **ContextMenu:** a long press dispatches `pointercancel` to the element beneath, as react-aria does. The click,
  `contextmenu` and emulated mouse events of that touch are ignored until 400 ms after the release.
- **BottomSheet:** while dragging, the height and offset are inline styles. Clearing them in the same task as the state
  change lets the CSS transition continue from there.
- **Navigation (E7):** items are data elements as in SideNav: `ScrollSpySection` (a real element), `TocItem`, `LinkGroup` and
  `LinkListItem`, `NavigationRailItem`, `NavigationMenuItem` and `NavigationMenuLink`, `WizardStep`, `Command`. For
  composition Link takes `linkProps` and `extraStates`, List `rootProps`, Heading `ref` and `rootProps`, Form `id`.
  - ScrollSpy: the reading line is the `scroll-margin-top` of the sections and the code reads it back, so a plain `#key`
    address and a jump land on the same line. During a jump nothing is measured until `scrollend`; the target then stays
    active until the next scroll, also when the page ends before it reaches the line. A wheel, touch, press or scrolling
    key during the jump hands the scroll back to the user. An address with a key is followed on mount unless the browser has
    restored a scroll position.
  - TableOfContents reads `ScrollSpyContext`. A plain click calls its `goTo` and writes the address with `pushState`; a click
    with a modifier, or without a ScrollSpy, is the browser's.
  - NavigationRail: with hidden labels the Tooltip wraps the link with `describe={false}`; a disabled item shows it on hover.
  - NavigationMenu: the panel is in the list item next to its button (`position: fixed` on the dropdown layer, no portal), so
    the tab order needs no bridge; an ancestor with a transform would become its containing block. Leaving by focus is
    decided for the row and the panel together, not by `closeOnBlur`: it waits a task, because in the middle of a focus
    change FocusScope finds focus nowhere and takes it back, and it is ignored while a button of the row is pressed, so
    moving to another panel fires once.
  - Wizard: Next is a submit button outside the forms (`form="id"`), its second click of a double click is ignored, because
    it would submit the step that has just appeared. Unvisited steps are not in the tree.
  - CommandPalette is built like Dialog (`useInertOutside`), with its own list, because Listbox has no groups. The highlight is
    stored with the text it was made for, so another text starts at the first enabled command again. Kbd caps come from
    `hotkeyCaps`; a command is named by its label and described by its shortcut.
- **Text and data (E8):** items are data elements again: `AvatarGroupItem`, `FeedItem`, `TimelineItem` and nested `TreeItem`.
  For composition Avatar takes `rootProps`, Surface `as` (`article` for UserCard), Table `tableClassName`.
  - Prose: plain elements are styled by `:where` selectors of zero specificity in `Prose.css`. They skip every element with an
    `mf-` class and everything below one that is not Prose, so a Prose inside a component inside another Prose does not style its
    plain elements. The extra space above a heading is a margin on the direct child.
  - Markdown: `src/behaviors/markdown.ts` turns the source into a small tree without DOM or React: HTML nodes become text,
    `safeAddress` decides about every address, nesting is drawn to 24 levels and the rest is text. The parser is quadratic in
    runs of emphasis, open brackets and containers on one line, so what is over a limit is replaced by private-use characters
    before parsing and put back into the tree. The worst 40 kB input measured takes about a second, so an app still limits
    the length of foreign content. Blocks are keyed by order and memoized by their object, which `reuseBlocks` keeps when nothing changed. The
    browser build of the parser decodes named character references through `innerHTML` of a detached element (letters and
    digits only), which a page with enforced Trusted Types would refuse.
  - CodeBlock: the row with the gutter is the content of the ScrollArea, always `dir="ltr"`. The highlighter runs inside an error
    boundary, and its text is compared with the code after the render; a difference shows the plain code. One trailing line break
    is cut before the highlighter gets the code, the copy button copies the prop.
  - AvatarGroup: hidden avatars are not in the tree, so `useOverflowDetection` gets `itemSize` (all have the size of the one that
    is there) and `overlap` instead of measuring elements.
  - Timeline: the connector ends with a negative margin as large as the space above the next marker, so it touches it.
  - TreeView: a row removed with its closed branch sends no blur, so the last focused key is still known and a layout effect
    moves focus to the branch. The chevron has its own `usePress`, which keeps the press from the row; the spinner is drawn in the same
    element, so it stays pressable. `levelLabel`, `expandLabel` and `collapseLabel` are accepted and not used, the web has
    attributes for both.
  - Feed keeps one clock: an item added later gets the feed's current time as its `now`, not the original one.
- **Working with records (E9):** items are data elements: `DataGridColumn`, `DataGridRow` with `DataGridCell`, `FilterBarToggle`,
  `FilterBarSelect` with `FilterBarOption`.
  - DataGrid layout: a native table with `table-layout: fixed`. A `col` element has `max(N * one percent, minWidth)`, where one percent
    comes from `100cqi` of the scroller (a size container, so a grid in a shrink-to-fit parent collapses) without the selection column: `max()` with real
    percentages is ignored on `col`. What the columns leave free takes a pseudo cell (`::after` of the rows), so resizing one
    never moves the others. The generated CSS makes a header an `inline-flex`, which is no table cell any more; `DataGrid.css` returns `table-cell`
    and the flex layout is on an inner element.
  - DataGrid backgrounds: cells inherit the opaque background of their row. A disabled row fades its content
    (`mf-DataGrid__content`), not the row, otherwise a pinned cell would show the cells under it. Focus rings are drawn inside the cells.
  - DataGrid focus: `gridCells.ts` gives the app's controls in the cells `tabindex` -1 until their cell is entered and watches the table
    with a MutationObserver, because the app renders them when it likes. `scroll-margin` keeps a focused cell clear of the header and
    the pinned columns, also when the browser scrolls to it. A removed element sends no blur, so a layout effect knows that focus was lost and
    puts it in the nearest row, also after a row was deleted from its own menu. Rows are memoized; keep `children` stable (`useMemo`) in an app with many rows.
  - Virtual rows of a table cannot use padding or absolute items: `useVirtualization` also returns `start`, `end` and `length`, from which DataGrid
    makes gap rows, and takes `keep`, a key that is always in the tree (the tab stop, or a row about to get focus). A region with `display: none`
    keeps its window of items.
  - Shared parts: `useSelection` has `add` and `setAll` (which leaves keys that are not shown), `useResizable` takes `length`, Checkbox `labelHidden` and
    `excludeFromTabOrder`, SearchInput `labelHidden` and `inputRef`, MenuButton `buttonRef` and `extraStates`, SplitView `pane`, `rootProps`,
    `startPaneProps` and `endPaneProps`.
  - MasterDetail: a SplitView with `pane` `start` or `end` in a narrow container. The scroll positions of the pane and of every scroller inside it are
    recorded in the capture phase and put back when it is shown. `useMediaQuery` measures its container in a layout effect and returns `measured`;
    before that no focus moves. When the list never had focus (an address that opens the detail), back goes to its current item, otherwise to its first tab stop.
  - FilterBar: selected keys that belong to no filter in the bar are ignored and left out of the next change.
- **Charts and media (E10):** items are data elements: `ChartSeries`, `ChartLegendItem`, `ChartTooltipRow`, `CarouselSlide`,
  `GalleryItem`. A series takes `id`, because React keeps `key` for itself.
  - ChartContainer hands the scale to its marks through `useChart()`. Marks are SVG elements in the coordinates of the plot box
    and carry `data-key` and `data-index`; their color is the inline property `--mf-chart-color`. `chartLayout.ts` places the axes,
    the widths of the labels come from canvas `measureText` with the computed font. The arithmetic (`behaviors/chart.ts`) is the same
    file in all three packages: change it in all of them.
  - Points outside `min` and `max` are not drawn and lines are clipped there. A horizontal chart grows through `min-block-size`
    when its categories need more room.
  - The tooltip stands above the highest mark of the category. Touch reading leaves vertical scrolling to the page
    (`touch-action: pan-y pinch-zoom`).
  - Tick numbers are isolated (U+2068), values are in `<bdi>`, so a sign keeps its side in a right-to-left page.
  - `mf-ChartContainer-stage` and `mf-Carousel-row` are wrappers outside the anatomy.
  - Carousel: the viewport has `overflow: clip`, so focus and find in page cannot scroll it. Only `:focus-visible` holds the autoplay, and
    not on the play button.
  - ImageGallery: a ResizeObserver counts the columns from `size.gallery.<size>` and the real gap. Grid has the internal props `as`, `ref` and
    `rootProps`.
- **AI components and screen patterns (E11):**
  - Composing components use internal props that are not part of the contracts: `rootProps` (Page, Checkbox), `inputProps` and `inputRef`
    (PasswordInput), `revealField` (Form). `revealField` gets the first invalid field before it takes the focus; SettingsPage
    switches the tab there inside `flushSync`, so the field is visible in time.
  - `accountForm.tsx` is the column shared by Login, SignUp and ResetPassword. A refused password or code is emptied by giving the field a new
    `key`: the fresh field has no "required" error. An error from the server (`emailError`) hides once the field is edited, until the
    prop brings another value; otherwise it would block the next submit.
  - `keptFocus.ts`: when a change of status removes the element with the focus (Try again, Clear filters), the focus goes to the
    content (`tabindex` -1), on a missing record to its heading.
  - `SettingsSection` is a data element with `id`, `title`, `description` and children.
  - PromptInput announces an `errorMessage` that appears later, not one present at the first render. A pasted piece of a document or a
    spreadsheet (text with a picture of itself) stays text. Safari ends a composition before the keydown of its Enter, only key code
    229 tells it.
  - AlertDialog gives Cancel the initial focus also when its content has a field (`data-autofocus`).
- **Hotkeys (BHV-15, `src/behaviors/hotkeys.ts`):** `useHotkeys(options, host)` listens on the host (region) or the document
  (global) in the bubble phase, so the innermost instance wins. A global shortcut is blocked while the topmost
  `aria-modal` element does not contain the host. `formatHotkey` and `hotkeyCaps` give the displayed keys.
- **Short forms, sharing, embeds and hints (F1):**
  - OfflineIndicator is a Banner with `live="off"` and an internal `icon`; both messages go through the live announcer.
  - Abbreviation shares Tooltip through the internal `keepOpen(reason)`, ShareButton shares Menu through `wireTrigger`, DurationInput shares
    the segments of DateField (`segmentedField.tsx`: `typedMax`, `stepAll`, `draftOnDelete`).
  - Embed: an iframe from the app's own origin gets no `allow-same-origin`, because with scripts it could remove its own sandbox. A
    loaded iframe has a white background in dark mode too, pages without a background expect it. After Load the focus is in the
    iframe, but Chromium does not match `:focus` on it, so no ring is drawn.
  - Coachmark's button has `tabindex="-1"` and a capturing Tab handler on the window puts it right after the target. The focus returns
    to the target in a layout effect, in its cleanup it would be too early.
  - Masonry is one grid row with a computed column and top margin for every item, so items added at the end do not move the earlier ones.
  - Built-in English sentences sit in `<bdi dir="ltr">`, otherwise a right-to-left page reorders them.
  - QRCode draws one path of `src/behaviors/qr.ts`, an encoder of our own without a dependency.
- **Marketing (F2):**
  - Item elements: `FeatureGridItem` (`id`, `title`, `description`, `icon`, `linkLabel`, `href`), `LogoCloudItem` (`id`, `name`, `logo`,
    `href`) and `FAQItem` (`id`, `question`, the answer as children). Other attributes go to the list item, for FAQ to the question's button.
  - FeatureGrid's columns are CSS only: `auto-fill` with a minimum of the larger of `size.featureGrid.minWidth` and the share of the most columns.
  - NewsletterSignup: the row is padded by the height of the label and the field pulled up by it, so the button sits beside the input also
    with an error below it. A label that wraps to two lines breaks this.
  - `useFocusAfterRemoval` (`src/behaviors/focusScope.ts`): Alert, Banner and AnnouncementBar give the focus to the next focusable element
    when they are removed with it inside, or to the last one before them.
  - QuantityStepper remembers which button had the focus, Chromium drops it when the button gets disabled. Announcements wait, so quick
    presses say only the last quantity.
  - React writes `hidden="until-found"` as a plain `hidden`: Transition sets the attribute on the element in a layout effect, otherwise the
    search in the page does not reach content kept by `keepMounted`.
  - `foreground: none` in a spec generates no CSS: `Link.css` makes `tone="inherit"` inherit. Text rendered as `p` has no margin of its own.

**F3.** TreeSelect and Cascader share the field and the panel with Select (`components/selectField.tsx`); TimeZoneSelect is a Combobox with its own
matching (`behaviors/timeZone.ts`, the same file on all three targets). `--mf-anchor-width` on a positioned panel is the width of its anchor.
`focusableAfter(root)` in the focus scope finds where the focus goes when a component removes itself (CookieConsent). Button and LinkButton are
`fit-content`, so `align-items: stretch` does not widen them: use `fullWidth`. PricingTable aligns the plans of a row with CSS subgrid; without its
support the plans are shown, only their lines are not level. Import the composed components before the generated CSS of the composing one, so that it
wins at the same specificity.

**F4.**

- EmojiPicker and IconPicker share the panel, grid and search in `components/glyphGrid.tsx`; ColorPicker and IconPicker draw their field with
  `components/selectField.tsx`, whose trigger can now be a plain button that opens a dialog.
- The algorithms in `behaviors/` are the same files on all three targets: `color.ts`, `glyphSearch.ts`, `address.ts`, `mentions.ts`, `signature.ts`,
  `cropArea.ts`. Change all three copies.
- The emoji are a module of their own, imported with the first opening.
- `.mf-Image[data-ratio]` sets the inline size in the layer `mf-variants`: a composer that sizes the picture itself does not pass `ratio`.
- A Button that gets `disabled` loses the focus. To keep it after its own press, use `aria-disabled` with `extraStates: ['disabled']` until blur
  (SignaturePad).
- Insert text with `document.execCommand('insertText')`, so that the undo of the browser keeps working; an `inputType` starting with `history`
  needs its own way. A mention brought back by undo is plain text.
- A layer behind a textarea is `inert` and takes its width from `clientWidth` (the scrollbar). Letters keep the color of the field, a mention has
  only its background.
- The content of a Popover cuts focus rings and handles at its edge, so a panel with handles takes over the padding.
- Not checked by a Form: a `required` ColorPicker, IconPicker or drawn signature (the Form reads only inputs and checkboxes).

**F5.**

- Menu 0.2.0: a submenu opens after the pointer rests for 200 ms and the focus stays where it was; on a narrow window it replaces the items of its parent and its
  back row is named by the label of that item. NavigationMenu and MegaMenu share `components/navigationRow.tsx`.
- `json.ts`, `diff.ts` and `treeLayout.ts` in `behaviors/` are the same files on all three targets. Change all three copies.
- A field in a row of PropertyPanel takes its name from `behaviors/fieldRow.ts` and draws no label of its own when its label is empty or equal to the one of the
  row.
- TourTarget registers its child through `ref`, so the child must pass it on. When a target disappears, Tour goes on to the next step whose target is there.
- ComparisonTable is a CSS grid with explicit roles, and its scroll area clips only while the columns do not fit, otherwise the header would not stick to the
  window.
- OrgChart places the cards with `inset-inline-start`; in right-to-left text only the SVG of the lines is flipped.
- Code, paths and shortcuts are written in `dir="ltr"` on an inner `<bdi>`: on the element itself it would also turn its logical margins.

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

The test page must not navigate away: for the duration of the test, the harness cancels navigation through the Navigation API (`navigate`).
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
