# React (web): notes by behavior and component

How each behavior and component is done on this target and what to watch for. The rules that hold for every component are in
[react.md](react.md). Do not read this file as a whole: `npm run notes -- <ID|Name>… --target react` prints only what concerns the given
components and the behaviors and components they depend on.

Every note is one bullet or paragraph that names its components (name or ID) and stands alone, so that the command finds it. A fact that
holds for any component belongs in `react.md` instead.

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
- **Selection (E5):** the items of ChoiceCard, ColorSwatch and Rating use `useRadioItem` from RadioGroup. A group's tab stop
  is the chosen item, not the last focused one. Up raises a Rating, the opposite of a list, and its horizontal arrows
  follow the text direction. RangeSlider keeps hover, focus and dragging on each thumb: the generated CSS puts these
  states on the root, so `RangeSlider.css` repeats the rules per thumb with the same tokens. When both thumbs lie on one
  spot, the first move that can change a value picks the thumb.
- **Gestures (BHV-24):** `useGestures` builds on `usePointerDrag` with `capture: 'start'`, without pinch. It listens for
  pointerdown in the capture phase, because react-aria stops it on buttons inside, and follows the pointer on the document
  until the slop, because a fast mouse leaves a low handle before its first move. An image inside needs `dragstart`
  prevented.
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
**F6.**
- MessageList and the days and groups of messages: `messages.ts`; the marks of sources of Markdown: `citations.ts`. Both in `behaviors/` are the same on all three targets (React Native differs in the tables of `citations.ts`). Change all copies.
- MessageList: all scrolling is in `components/conversationScroll.ts`. `overflow-anchor` is off and the component keeps the place itself by the first message in view, less what the person scrolled since the last measurement. Whether the
  list is at its end is judged by the last measured height, so content that has just grown does not count as leaving the end. `scrollTo` the current place stops a smooth scroll that still runs.
- MessageList and ConversationList: the nearness to the edge and the number of items for InfiniteLoading must come from the same measurement, otherwise a new batch asks for the next one at once.
- MessageBubble is a size container. Its actions are hidden by opacity only under `(hover: hover)` and stay visible while one of them has `aria-expanded="true"`.
- Composer and MentionInput share `components/mentionField.tsx` (the text, the people, the layer under the textarea); Composer draws it in the frame of PromptInput through its internal props.
- Citation: the pill is `display: inline`, so the line keeps its height. A word joiner before the number keeps it at its word, `unicode-bidi: isolate` keeps it whole in right-to-left text, the hidden name has `user-select: none`, so a copied answer has only the
  number. Citation and SourceCard share `components/sourceAddress.ts`.
- Markdown compares `sources` by content, so a list written in the render does not draw every block again.
- Listbox: only an option with a description gets `aria-labelledby` and `aria-describedby`; its padding shrinks so that the others keep their height in every density.
- AvatarGroup and PresenceAvatars: the status dot is lifted by `z-index` in an isolated root. An opacity on the whole avatar would close it in again, so an idle person has only the picture paler.
- ReasoningDisclosure: a color on the root of Markdown does not reach its texts, they are set to `inherit` in the layer `mf-variants`. Durations are joined by `Intl.ListFormat` of the type unit.
- ModelSelector: Popover clones its trigger with attributes that Button ignores; they go to `buttonProps` of Button and `triggerProps` stays empty.
- ToolCallView shows the input of a request for a permission whole: `whole` of JSONViewer opens every branch and wraps the rows, lines of code wrap too.
- Reactions: ❤ with and without the variation selector is one emoji. The wrapper of Tooltip stays also without names, otherwise the button would be made anew and lose the focus.
- `useRemovedFocus` (`components/removedFocus.ts`) moves the focus when a row of ConversationList or a reaction of Reactions goes away; a keyed row that moves keeps it by itself.
- CommentThread: a dialog opened from an item of a menu cannot return the focus, the item is gone. The thread does it in a microtask after the dialog, and after every render it looks whether the focused element left.
- CodeBlock with the internal `wrap` needs `inline-size: 100% !important`, because ScrollArea writes `max-content` inline.
