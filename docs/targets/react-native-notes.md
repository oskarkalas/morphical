# React Native: notes by behavior and component

How each behavior and component is done on this target and what to watch for. The rules that hold for every component are in
[react-native.md](react-native.md). Do not read this file as a whole: `npm run notes -- <ID|Name>… --target react-native` prints only what concerns the given
components and the behaviors and components they depend on.

Every note is one bullet or paragraph that names its components (name or ID) and stands alone, so that the command finds it. A fact that
holds for any component belongs in `react-native.md` instead.

**D5.** List props (`selectedKeys`, a group's `value`, `pageSizeOptions`) are read-only arrays in the contracts
(`readonly string[]`, `readonly number[]`); components take them as they are, never as joined strings.
`behaviors/liveAnnouncer.ts` (BHV-12) is the one announcement channel of the app: `announce(message, politeness)` calls
`AccessibilityInfo.announceForAccessibilityWithOptions` (polite queues, assertive interrupts), so a repeated message is
read again. React Native core no longer ships a clipboard module, so `behaviors/clipboard.ts` (BHV-22) writes through a
writer the app plugs in once near its root: `setClipboardWriter((text) => Clipboard.setString(text))` with
`@react-native-clipboard/clipboard`, or `setClipboardWriter(Clipboard.setStringAsync)` with `expo-clipboard`. Without a
writer every copy fails and fires `onError`; the package has no clipboard dependency. The CopyButton fixture plugs in an
in-memory writer. Composition by part identity: EmptyState exports `EmptyStateLayout`, which ErrorState fills with its
own part reports, icon style and retry Button; ErrorState takes an internal `mfRetry` report so ErrorBoundary can claim
the retry Button; Banner draws Alert's parts with Alert's tokens under its own identity. ErrorBoundary is a class
`Catcher` inside a function wrapper with `display: 'contents'`; React may retry a failed render synchronously, so the
fixture's flaky child fails for the whole first task of a test. SkipLink renders nothing on iOS and Android (all its
scenarios exclude react-native) and is the web link on React Native for Web. Pagination's page items are pressables with
Button's tokens and the name from `pageLabel` ("Page 3"); `current` on NavItem, the page item and the Stepper step is
carried as selected (the profile). Section, EmptyState and ErrorState draw the title as a Text with the heading role;
React Native has no heading level, so the level scenarios are N/A.

`behaviors/collection.ts` (BHV-09) collects `Tab`, `TabPanel` and `Option` marker elements and holds the selection by
key. Roving focus and typeahead (BHV-07, BHV-08) are not ported: React Native does not route hardware keys to
components, so arrow keys, Home, End and typed letters have nothing to act on, and those scenarios are untestable. On
touch a press selects. A card's surface is a pressable that is not an accessibility element; its title is the only
control, and a footer action keeps its own press because the innermost pressable takes the touch.

**D6.** `behaviors/i18n.ts` (BHV-14) resolves the locale and the direction: `LocaleContext` carries the nearest
LocaleProvider's, at the root the device locale (`Intl.DateTimeFormat().resolvedOptions().locale` in Hermes); a
malformed or unsupported tag (`Intl.getCanonicalLocales`, `supportedLocalesOf`) falls back to the parent. The direction
comes from `Intl.Locale` (text info, or the maximized script) where the engine has it, otherwise from the script subtag
or the language. LocaleProvider (SYS-02) is a View with `style.direction` for its subtree and `accessibilityLanguage`;
it never touches `I18nManager`, which is app-wide. FormattedNumber and FormattedDate are a plain nested `Text` with no
style of their own (text style is inherited only inside a `Text`), formatted by `Intl.NumberFormat` /
`Intl.DateTimeFormat` (`formatNumber`, `formatDate` in the behavior). A calendar date is formatted from its UTC midnight
in UTC; React Native has no machine-readable date element, so the ISO value is not exposed. Jest runs in Node, whose
full ICU matches Hermes for the scenario locales.

`behaviors/formValidation.ts` (BHV-13) is the form context: FormFields register in their order with a value, their
constraints (required, the input type, maxLength, min, max), a focus and a reset; errors appear after a changed field is
left (validateOn blur) or on submit, and are then re-checked on every change. Form (FRM-01) is a View with `aria-busy`;
React Native has no form element or submit button type, so the app's buttons call `useFormActions()` (`submit`,
`reset`) and the keyboard's submit key of a single-line field submits through `FieldProps.onSubmitEditing`. FormField
0.3.0 tracks a plain child (a TextInput) itself inside a Form; a composing field reports through the internal
`mfValidation` (TextField, InputGroup, NumberInput, FileUpload) and chains `FieldProps.onBlur`. FormField's internal
`mfParts` lets a composing component report the label, error and description as its own parts (FileUpload's error).
Because invalid is N/A in the profile, the Form scenarios verify the submit gate through the events only.

NumberInput (FRM-10) is an InputGroup whose TextInput has `accessibilityRole="adjustable"` (the profile's spinButton),
`accessibilityValue` { min, max, now, text } and the increment and decrement actions; typing changes a draft that is
parsed in the locale, clamped and snapped on blur or the submit key. The harness reads the explicit role of a TextInput
before treating it as a text field. FileUpload (FRM-22) has no drop target (capability `fileDrop` unsupported, the drop
scenarios are N/A) and no instructions; its Button calls the `filePicker` adapter, the app's document picker module
returning `{ uri, name, size, type }[]`, and stays disabled without it. Clipboard (BHV-22) and CopyButton 0.2.0 hold the
copied state for the `motion.hold.<timeout>` token.

**D7.** Panels that must not block the page cannot be Modals. `behaviors/portal.tsx` (BHV-03) is the overlay host:
OverlayProvider (SYS-06) renders a View filling the provider above the app subtree, with one box-none container per
layer in the order of the layer tokens, and `<Portal layer>` hands its content to that host (the theme and the locale of
the portal's place are provided again around it). A nested provider uses the outer host. Without a provider the content
renders in place, absolutely positioned by the component. Modal layers (Dialog, AlertDialog, a modal Drawer, Popover,
Menu, Select) stay Modals: the system stacks them, the back button closes the topmost, and a touch on a lower layer lands
on the upper layer's backdrop first. A non-modal layer takes the Android back button through `useBackDismiss`
(`BackHandler`, last listener first, so one stack for the app). Menu (OVL-04) is a Popover-style Modal panel with the
`menu` role; its items are the exported markers `MenuItem`, `MenuSection` and `MenuSeparator` (collected like `Option`),
`menuitem` elements carrying `aria-checked` in the selection modes. MenuButton (ACT-07) draws Button's tokens under its own
identity so the trigger can carry `aria-expanded`. Breadcrumbs (NAV-06) items are `BreadcrumbItem` markers; the current page
carries selected, the collapsed items become link items of a Menu behind an ellipsis IconButton. AlertDialog (OVL-08) is
Dialog's alert variant with Cancel and the confirming Button in the footer; the back button cancels unless loading. Drawer
(OVL-09) is a Modal with the Overlay when modal and a Portal panel in the overlay layer when not. Toast (FBK-03) renders
through the Portal into the toast layer at the bottom end, or hands its content to a ToastProvider (SYS-05), whose region
(also in the toast layer) shows the first `maxVisible` toasts in render order and queues the rest; a queued toast neither
announces nor starts its timer. Toasts announce through the LiveAnnouncer, pause on pointer hover (not touch), on focus
of their controls, while the region is hovered and while the app is in the background (`AppState`).

**D8.** Combobox (SEL-09) is the one layer with a text field that keeps typing, so its suggestions panel is not a Modal:
a Modal would take the focus and the keyboard from the TextInput after the first letter. The panel (Popover's tokens,
a Listbox inside) renders through the Portal into the dropdown layer at the field's window rect, in place under the
field without an OverlayProvider; it closes on leaving the field, on the toggle and on the Android back button. Filtering
compares with `Intl.Collator` at base strength in the locale from the context; the result count is announced. The
listbox part is a wrapper View carrying `aria-busy` around Listbox (Listbox takes no busy prop). Accordion (DAT-13)
draws each section with Collapsible's tokens under its own identity: the items are `AccordionItem` markers whose
`testID` goes to the trigger, a `heading`-role View wraps the trigger (no heading level, N/A). ItemList (DAT-07) rows
are `ItemListItem` markers (the name `ListItem` is TYP-09 List's item in the same package); an interactive row is a
surface Pressable that is not an accessibility element around the action Pressable (button, or link with `href`, named
by the title, the description as hint) and the trailing slot, so the innermost pressable takes a touch, as in Card. A link
row fires onAction and the app navigates. Table (DAT-15) has `TableColumn`, `TableRow` and `TableCell` markers; columns
take the width of their widest measured cell, the root is a horizontal ScrollView that scrolls and is focusable only
while the content is wider (`scrollable`). Only a scroll container can pin: with stickyHeader the header row is pinned by
the table's own vertical ScrollView (`stickyHeaderIndices`), which works when the app bounds the table's height; a
page scroller cannot pin a nested row.

**D9.** Dates are ISO calendar dates (YYYY-MM-DD) everywhere: date math runs on the UTC calendar and names come from
`Intl.DateTimeFormat` in UTC (Hermes), so no time zone moves a day; today is the device's local date. The first day of
the week comes from `Intl.Locale` week info where the engine has it, otherwise from a CLDR region table (Hermes has no
week info). Calendar (DTM-01) is a View grid of Pressable days (role `button`, named by the full date, `aria-selected`,
`aria-disabled` when unavailable); there is no keyboard grid on touch, the screen reader swipes through the days. React
Native has no current state, and the profile's `current: selected` would announce today as selected, so today is shown
but not exposed. DateField (DTM-03) is a FormField whose field is a `group` View holding one number-pad TextInput per
segment (`accessibilityRole="adjustable"`, named by `Intl.DisplayNames` dateTimeField, increment and decrement actions)
in the order of `formatToParts`. DatePicker (DTM-05) puts the calendar IconButton at the end of DateField's row (internal
`mfEnd`) as a Popover trigger; IconButton passes `aria-expanded` from a cloning Popover to its pressable. With the app's
`datePicker` adapter (its system picker module; the package has no native date picker dependency) the button calls the
adapter instead of opening the Popover and accepts only an ISO answer; a Promise answer is awaited.

**D10.** The app frame. TopBar (NAV-01) is a View with the `banner` role (the landmark roles banner, main,
complementary and contentinfo are role prop values; iOS and Android have no landmarks and read in order), its navigation
a View with the `navigation` role named by navLabel; the menu button is a ghost IconButton with the icon `menu` carrying
`aria-expanded`. SideNav (NAV-02) and BottomNav (NAV-04) take markers (`SideNavItem`, `SideNavGroup`, `BottomNavItem`,
keyed by `id`); SideNav renders vertical NavItems in `listitem` Views, a plain group's list is named by `aria-label`
(iOS has no labelledby), a collapsible group is a Collapsible that starts open when it holds the current key; the list
scrolls in a ScrollView between the header and the footer. BottomNav items are its own link Pressables (Link's role,
the bar's tokens) whose testID tag comes from the marker; the icon and the badge are hidden, the name is label plus
count. Composition with AppShell (LAY-01) goes through two contexts exported by the lower components:
`TopBarMenuContext` (menu, menuExpanded, onMenuPress) and `SideNavContext` (onNavigated, which closes the drawer); both
components work standalone without them. AppShell takes the size class from `useMediaQuery` (useWindowDimensions against
the breakpoint tokens): inline the sidebar is a column, collapsed it lives in a modal start Drawer titled navLabel that
is unmounted while closed, and growing past navBreakpoint closes an open drawer. The main content (a `main` View around
a Container) and, while collapsed, the aside scroll in a ScrollView between the pinned header and footer; SkipLink is
rendered but draws only on React Native for Web. **Safe area:** React Native core has no safe area API and the package
adds no native dependency, so `runtime.ts` has `MorphicalSafeAreaContext` (default all 0) that the app fills once from
its own module (`value={useSafeAreaInsets()}` with react-native-safe-area-context). AppShell pads the top inset above
the header, the bottom inset below the footer (or at the end of the scroll content), the side insets on the root, and
provides all 0 to its subtree; a standalone BottomNav pads the bottom inset itself. PageHeader (NAV-20) wraps its Heading
(level 1, which React Native cannot express) in one accessible View with the heading role named by the title, not a
keyboard stop (`focusable={false}`, `tabIndex={-1}`); focusOnMount calls `AccessibilityInfo.setAccessibilityFocus` on it
once in a mount effect. Page (LAY-02) passes focusOnMount through.

Fixture parts that a composed component renders (the TopBar's menu button inside AppShell, NavItems inside SideNav, a
Button in a ButtonGroup) are listed in the fixture's `names`. Among elements with that name the harness prefers an
accessibility element (`accessible`, not a Text), then an element with its own label, then the first in tree order: a
container that is not an accessibility element (a `listitem`, a Collapsible's group) only appears named by the text
inside it. Of the D10 scenarios almost all AppShell ones (resize, scroll), the Tab order and focus ones of PageHeader
and Page and the geometry ones are untestable in Node; the AppShell narrow, drawer, live-switch and breakpoint flows and
focusOnMount (with `findNodeHandle` mocked) were checked once by a throwaway test driving `Dimensions.set`.

**E1.** Text and indicators. Blockquote (TYP-08) is a row of the rule (a hidden View, start side by the flex direction)
and a body with the quote Text and the attribution row; React Native has no quotation role, so the quote is a plain Text
and the attribution stays outside it. Mark (TYP-10) is one Text: without query it carries the highlight, with query the
matches are nested Texts with the highlight inside the unstyled root, so the whole text stays one accessibility element.
Matching lowercases text and query character by character with `toLocaleLowerCase(locale)` and maps offsets back to the
original (a character that lowercasing expands, İ outside Turkish, never splits a match); the query is never a pattern.
RelativeTime (TYP-15) formats with `Intl.RelativeTimeFormat`; its clock starts at `now` (or the device clock) and advances
in whole seconds, so a value exactly some days away reads as that many days during the first second (rounding toward zero
on a millisecond clock would read one less). One timeout to the next change, paused in the background (`AppState`); the
absolute date is the `accessibilityHint`. ProgressCircle (FBK-06) is a View whose round border is the track, with the arc
a `react-native-svg` Circle (dash = value share of the circumference, rotated to start at the top) over the border.
Meter (FBK-07) is ProgressBar's track and fill with the `progressbar` role (the profile's mapping of `meter`),
`accessibilityValue` with min, max, now and `text` (valueText), and the region state from the HTML meter algorithm.
Sparkline (VIZ-08) is a View with the `img` role named by label and summary (numbers through `formatNumber`); its parts
are hidden View layers (an SVG inside for the line and the area, a plain View per bar). Figure (MED-10) is a `group` View
named by the caption (`accessibilityLabel`, `aria-labelledby` to the caption's `nativeID`); it is not an accessibility
element, so the Image inside keeps its own name.

**E2.** Dragging, resizing and long lists, with no dependency besides core React Native. DragDrop (BHV-16), Sortable (BHV-17)
and Resizable (BHV-18) put `PanResponder` handlers on a View around the handle's Pressable: the View takes the touch over
once the finger moves past `gesture.slop`, which cancels the press, so a drag never counts as a press; the Pressable sets
`blockNativeResponder` so that a ScrollView around it does not take the drag. The way without dragging is a press on the
handle (SplitView: the next preset; SortableList: pick up, then a press on another row) plus `accessibilityActions`
(`increment`, `decrement`, `activate`; Move up, Move down). Hardware keys are not ported; Android's back button cancels a
picked up row. SplitView (LAY-04) sizes the first pane by `flexBasis` in percent; the panes only clip, scrolling content
brings its own ScrollArea (MasterDetail's panes scroll by themselves, E9). SortableList (DAT-21) and VirtualList (DAT-20) reuse ItemList's row: `ItemListRow` with
`ItemListRowExtra` (report, style, end slot, wrapper) and `mfRow` on ItemList are internal extension points, not public
API. VirtualList is a FlatList that is the scrolling region itself; its cells go through `renderScrollComponent` into a
View with the `list` role, so the footer stays outside the list. InfiniteLoading (BHV-21) works from the measured distance
to the end instead of `onEndReached`, which fires once per content length and cannot tell when a batch ended. Jest has no
layout and drives no drag, so the drag, scroll and near-end scenarios are untestable; those flows were checked once by a
throwaway test that called the responder, layout and scroll handlers, and still need a device check.

**E3.** OverflowDetection (BHV-20) measures the items with `onLayout`; Toolbar and ActionBar put those that do not fit in a
More menu, and a separator goes with its group. FAB and ActionBar are absolute in their parent, so they belong next to the
ScrollView, not inside it. An icon-only action shows its tooltip on a long press. Android's back button stands for Escape.
ConfirmButton is disarmed by a press on another Morphical control (`subscribePressStart` of Pressable), not by a press on
the bare screen. LoadingOverlay blurs the field that had focus and gives focus back afterwards. DensityProvider goes
through `MorphicalDensityContext`, which `useMorphicalTokens` applies. Not ported: one tab stop with arrows in Toolbar
(BHV-07) and the return of focus from ActionBar. Pitfalls: the wrapper of a Tooltip or Menu trigger needs
`alignSelf: 'flex-start'`, otherwise it stretches in a column; a Toast without ToastProvider inside AppShell reads zero
safe area insets.

**E4.** PinInput is one TextInput with transparent text over hidden cells (not opacity 0: iOS gives no touches to an
invisible view). React Native reports only the whole new text, so MaskedInput and PhoneInput work out the edit from the old
and new text and put the caret back with `setSelection` (`useCaretAfterFormat` in TextField). A text keyboard on Android uses
`visible-password`, so letters are not held in a composition; React Native does not expose IME composition. TagsInput is
multiline with `submitBehavior="submit"`, because a single-line field loses pasted line breaks. Backspace reaches only the
TextInput: the first marks the last chip, the second removes it, a held key does neither. PhoneInput and CurrencyInput use
Select's internal frameless trigger (`mfTrigger`); names need `Intl.DisplayNames`, without it the rows show codes.
InlineEdit saves `motion.duration.slow` after a blur unless a press or focus lands on Save or Cancel. A ScrollView around it
needs `keyboardShouldPersistTaps="handled"`, otherwise the first tap on Cancel only hides the keyboard and the text is
saved. ImageUpload shows the picker's `uri`; nothing needs releasing. A composing field gives a Form its value through
`mfValidation`; without it a required field never passes. The testing library's `paste` ends with a blur.

The harness models the covering Modal: `press` on an element outside the top open Modal presses its `mfBackdrop`
instead, or nothing when it has none.

**E5.** RangeSlider shares Slider's `useSliderTrack`: the finger's page position against the measured track, because
`locationX` is relative to the view under the finger. Two thumbs on one value are told apart by the first movement that
changes a value. ChoiceCard, ColorSwatch and Lightbox take markers (`ChoiceCardItem`, `ColorSwatchItem`, `LightboxItem`).
HoverCard is no Modal: it renders through the Portal into the popover layer and opens only for a pointer or keyboard
focus. ContextMenu catches the long press on its child, on Morphical controls inside (`LongPressAreaContext`) and on the
rest of the area; a plain React Native Pressable nested deeper keeps its own long press. Gestures (BHV-24) uses
`PanResponder`, without pinch. BottomSheet's body is a ScrollView, so do not put a FlatList in it. An uncontrolled detent
or index starts again at its default with every opening. Lightbox nests ThemeProvider dark inside its Modal; high contrast
stays.

**E6.** Dates and times share their parts instead of copying them. `Calendar.tsx` exports the date math, `useCalendarTexts`,
`CalendarHeader`, `MonthGrid` and `CalendarCell` for RangeCalendar (DTM-02) and MonthPicker (DTM-09); `DateField.tsx` exports
`SegmentedField` (the FormField with its segments) for TimeField (DTM-04), and `useValuePair`, which joins two fields into one
value for DateRangePicker (DTM-06) and DateTimePicker (DTM-08): it reports only a complete pair or its loss, and brings a
controlled value back when the app did not change it. A started range is dropped by Android's back button or the escape
gesture; inside a Popover the back button goes to the Modal, so the calendar hands its drop to Popover's `mfOnEscape`. Only
a mouse, a pen or the keyboard focus previews a range. TimeField reports a first digit that another may follow (3 of 30)
when the segment is full or left, not at once; AM/PM is an adjustable Pressable that a press switches, and it cannot be
cleared by touch (clear the hour). TimePicker (DTM-07) opens its list scrolled to the nearest time (Listbox's
`mfFocusItem`) and moves accessibility focus there (Popover's `mfInitialFocus`); its `timePicker` adapter is awaited like
`datePicker`, one call at a time. The panels take their padding from the picker (`mfPanelStyle`). DateRangePicker's presets
are `DateRangePreset` markers; two months need 584 points at size md, so the picker shows the second month only when it
fits the window beside the presets, also above the size class medium. On a 360 point phone the panel holds one month under the
presets, and the fields wrap when they do not fit, the button with the end field.

**E7.** Navigation. ScrollSpy (NAV-15) reads the scroll from `StickyScrollView`, which besides Sticky's values shares a stable
`StickyScrollArea` (position, subscription, `scrollTo`, `measure`), so following the scroll re-renders only on a change of the
active section. The wrapper may stand inside the scroll view or around it, with a TableOfContents beside it. A jump lands when
the scroll reaches its target or has been still for twice `motion.duration.slow`; a drag of the user ends it. An app's own
marker or link uses `useScrollSpy()` (`active`, `goTo`). AppShell scrolls its main content in a plain ScrollView, so there a
ScrollSpy (like Sticky) needs its own StickyScrollView. LinkList (NAV-19) and TableOfContents (NAV-14) draw their links as
Pressables, because Link is a Text without a minimum height or an edge line; an external link carries Link's hint in its
name. Markers: `TocItem`, `LinkGroup`, `LinkListItem`, `NavigationRailItem`, `NavigationMenuItem`, `NavigationMenuLink`,
`WizardStep`, `Command`. NavigationRail (NAV-03) with hidden labels wraps each item in a Tooltip, which it also opens on
keyboard focus; its list clips (and so cuts the tooltips) only when it has to scroll. NavigationMenu's (NAV-11) panel is no
Modal, so the other buttons of the row stay live: it renders through the Portal into the dropdown layer, and four
transparent areas around the row catch the touches outside. The panel is therefore last in the tree: Android's Tab gets
into it through `nextFocusForward`, a screen reader reaches it only after the rest of the page. Without an OverlayProvider it
is laid out in the entry's box and closes only by a press on a Morphical control. Wizard (NAV-09) has a Form per step, whose
submit is handed to Next outside it; visited steps stay mounted with `display: 'none'`, and a move hides the software
keyboard. CommandPalette (NAV-17) focuses its TextInput in the Modal's `onShow`, and a TextInput of the page that had focus
gets it back; the submit key runs the highlighted (first enabled) command. Below the size class medium the panel is as wide
as the window but not as high, because the scrim under it is the only way to close it on iOS. `behaviors/hotkeys.ts`
(BHV-15) only formats a shortcut for display (⌘J on iOS, Ctrl J on Android); no shortcut fires.

**E8.** Text and data. Prose (TYP-12) doubles the gap above a heading with an empty View before it, so no block gets a margin or a
wrapper; it recognizes a Heading element, not a project component that renders one. Markdown (TYP-17) parses in
`behaviors/markdown.ts`, a pure function to a small tree with the address checks (`safeLink`, `safeImage`): a `//host` address
becomes external https, and lists and quotes deeper than 12 levels are drawn at the last one. An unchanged block keeps its
object and is not drawn again. Blocks cannot stand inside a Text, so ListItem takes them in `mfBlocks` and Blockquote with
`mfBlocks` (internal); `mfStart` is the first number of a list. With `images` a paragraph with a picture is a column of texts and
pictures; in headings and table cells a picture stays its text alternative. As with Link, a handler (`onLinkPress`) replaces the
opening of the address. Relative picture addresses need Image's `imageSource` adapter. The parser is
quadratic in runs of emphasis, open brackets and containers on one line; what is over a limit is hidden from it and put back
into the tree. An app still limits the length of foreign content. CodeBlock (DAT-17) does not draw a trailing line break and gives
the highlighter the drawn code; output that throws, is empty, is a Promise or has another text falls back to the plain code. AvatarGroup
(DAT-02) knows the avatar's size, so it uses only the rule of OverflowDetection (`hiddenItems`) with the overlap as a negative
gap and measures the row before the first paint. Timeline's (DAT-11) line reaches the next marker by a negative margin. TreeView
(DAT-12) rows are each a focus stop (no arrows or typeahead); the level is in the
hint (`levelLabel`) and the actions are named by `expandLabel` and `collapseLabel`. Feed (DAT-10) starts the clock of an item added later at the shared now
plus the time passed. Markers: `AvatarGroupItem`, `FeedItem`, `TimelineItem`, `TreeItem`. Internal props for composition:
Text and Heading `mfStyle`, RelativeTime `mfStyle`, Avatar `mfRing`, Surface `mfSemantics` and `mfStyle`, Table `mfTable`.

**E9.** Records. ItemList's `currentKey` is announced as selected (the profile). MasterDetail (LAY-05) is one SplitView, which shows a
single pane through the internal `mfPane`: the other one stays mounted with `display: 'none'`. The size class comes from the
width of the view, from the window until the first layout. Its panes are ScrollViews. A VirtualList or a virtualized DataGrid in a
pane claims the scrolling (`ScrollHostContext` in `behaviors/virtualization.ts`), and the pane then only gives it its height; an
app's own FlatList in a pane has to call `useOwnScroll()`, otherwise it renders every row, and React Native's warning about nested
lists is silent there. `display: 'none'` measures as zero, so both scroll positions are put back when the pane returns
(`useKeptOffset`). A View around content cannot take the screen reader's focus without hiding that content on iOS; opening
therefore moves it to a hidden element with the detail's name at the start of the pane. Back returns to the element of the list
used last (captured focus, click or touch). FilterBar (DAT-24) uses the markers `FilterBarToggle`, `FilterBarSelect` and
`FilterBarOption`. DataGrid (DAT-16) uses `DataGridColumn`, `DataGridRow` and `DataGridCell`: a horizontal ScrollView holds the header row
above a vertical ScrollView or FlatList, and the header and the cells get the same widths in points (`columnShares`,
`columnWidth`). A pinned column is not a second list: the selection and first cells of each row move against the scroll by a
native-driven `translateX`, like React Native's sticky headers, so heights and reading order stay those of the row; the settled shift
goes into the shadow tree, because Pressability measures presses there. In a right-to-left layout the offset starts at its maximum. The
opacity of a disabled row goes to the content of its cells, so pinned cells stay opaque. Rows and headers are pressable but no
accessibility elements (they would hide their content on iOS): the checkbox, or in single mode the cell of the mark, selects; with
`rowAction` the first cell is the button that opens the row, so it should hold text only. Arrows, Space and the single tab stop are
not ported; every enabled control is a focus stop. Rows are memoized: keep the `children` of a large grid in a `useMemo`. Internal
props: Checkbox, InputGroup and SearchInput `mfHideLabel`; Checkbox, FilterChip and MenuButton `mfRef`; `useResizable` takes a known
`extent` and returns `handleProps`; `useSelection` has `toggleAll` and `coverage`. The resize, focus, claim and right-to-left flows
were checked once by a throwaway test that called the layout, focus and responder handlers, and still need a device check.

**E10.** Charts and media. Markers: `ChartSeries`, `ChartLegendItem`, `ChartTooltipRow`, `CarouselSlide`, `GalleryItem`. The marks of a chart
are `ChartLayer`s, each a View with its own `Svg`: react-native-svg drops the props it does not know, so the report of a part is on
the View. Axes and grid are Views; the widths of the labels are measured in a clipped row out of sight, from an estimate in the first
render. A tap or a finger moving sideways reads a category, a vertical movement stays with the scroll view, and the screen reader reads with
the increment and decrement actions. Touches bubble to `OverlayProvider`, which reports them to the dismissable layers
(`subscribeTouchStart`): a press on an empty place of the page ends the reading only inside an `OverlayProvider`. Plots and the
carousel use the window's width until they are measured. In a right-to-left layout Views are placed by `start`, SVG paths have
physical coordinates and the first page of the carousel is at the largest offset. Carousel (MED-03) is a paging ScrollView; the end of a
programmatic scroll is not reported everywhere, so a timer closes it. With a running screen reader the autoplay does not start by itself,
because its focus cannot be seen; the play button starts it. React Native has no `inert`: a control in a slide that is not shown may
still be reached with a hardware keyboard. Jest's window has `fontScale` 2, so layouts that use it look twice as tall in tests.
Internal props: ChartContainer `mfCursor`, `mfMinBand`, `mfPie` and `mfOver`; TableCell `mfLabel`; the number option `compact` in `i18n.ts`.

**E11.** AI components and screen patterns. Where they belong: SettingsPage (with `saving: manual`) and DataTablePage straight on a screen, not in
a ScrollView, because they scroll inside; DetailPage and RecordForm in the screen's ScrollView; ErrorPage in a parent with a height
(`flexGrow: 1`). AppShell's own ScrollView gives its content no bounded height, so the first two do not go into it yet. RecordForm asks about
unsaved changes when the app sets `askToLeave` from the navigation's `beforeRemove`. PromptInput: iOS and Android report Enter without
its modifiers, so Enter adds a line and the button sends; `submitKey` counts only on React Native for Web and desktop. Files
come from the `filePicker` adapter only, without it the attach button is disabled. React Native cannot tell which element has the focus,
so it returns only after a press: `keptFocus.ts` (Try again, Clear filters) and SettingsPage (its bar). Dialog avoids the software
keyboard (`KeyboardAvoidingView`), so its content stays visible while a field in it is edited. Internal props: PasswordInput and
PinInput `mfInputRef` and `mfValidation` (with `revision`, which clears the shown error of a field the app has emptied), Checkbox `mfHint`,
Page and PageHeader `mfTitleRef`, Page `mfFill`.

**F1.** Abbreviation needs an `OverlayProvider`, otherwise its bubble does not show (a development warning says so); Coachmark falls
back to a place next to its target. Coachmark's button follows the page in the order of focus. Embed, Animation and Coachmark ask for their
place in the window by polling `measureInWindow` (`src/behaviors/windowRect.ts`); no answer counts as visible after `motion.duration.slow`,
and clipping by a nested scroll view is not seen. Embed checks addresses with a strict pattern, because the `URL` of React Native is
not reliable for it, and shows nothing without the `embedView` adapter. ShareButton puts the address at the end of the message on
Android, which has no field for it, and does not call `onShare` there without an adapter, because Android answers "shared" for a dismissed
sheet too. Countdown corrects itself from the wall clock on return, the monotonic clock may stop while the device sleeps; inside
another `Text` its accessible label is not read. React Native has no `inert`, so a hardware keyboard may still reach controls in a
DeviceFrame with `label`. OfflineIndicator needs `online` from the app.

**F2.** Markers: `FeatureItem`, `LogoItem` and `FAQItem` with the same fields as on React. An absolute address opens by itself only when
`onNavigate` has no listener, as with Link. LogoCloud: Image, the Image of React Native and Svg are contained by the platform, other artwork
is measured and only scaled down. Price reads its whole row as one label; a currency that `Intl` refuses renders nothing. NewsletterSignup draws
its label above the row, so the button stays beside the input whatever the error; an app error does not block the next submit
(`mfValidation.retry` of FormField). QuantityStepper moves only the focus of the screen reader to the other button at a limit, not that of a hardware
keyboard. AnnouncementBar fills the top safe area itself: the app gives the tree below it a top inset of 0 while the bar shows, otherwise
AppShell adds it again. Texts and Links in a slot flow through `src/components/textSlot.tsx`.

**F3.** TreeSelect and Cascader draw their field with `SelectTrigger`, exported from Select. The list of Combobox has a maximum height, scrolls and
opens above the field when there is more room there; TimeZoneSelect depends on it (about 420 rows, all rendered). CookieConsent is the first
child of the screen beside the scrolling content, and the app leaves room for it at the end of that content.

**F4.**

- The pickers and MentionInput place their panel with the software keyboard in mind (`useHeightAboveKeyboard` in positioning), and so does Combobox.
  Popover does it only with `mfAvoidKeyboard`; it has no scrolling of its own, ColorPicker scrolls its content in a low window.
- On opening the accessibility focus goes to the panel (ColorPicker: the handle), not into the search, so the keyboard does not cover it. Android's back
  button first empties the search. Each cell of a grid is a button and a focus stop, arrow keys are not ported.
- A multi-line TextInput cannot take both `value` and children: MentionInput uses `value` without mentions and nested Texts with them. Inline Text
  has no rounded corners, so the background of a mention is square. Enter is always a new line.
- Autofill is set per system (AddressInput): `textContentType` on iOS, the native names of `autoComplete` on Android, because the translation of
  React Native is wrong for the lines of a street. There are no sections for shipping and billing.
- `typography.lineHeight` of a part style is a multiplier, points are in `style.lineHeight`. `width: fill` is `alignSelf: stretch`, so a child of a
  fixed height in a row sits at its top without `alignSelf: 'center'`.
- In Jest `fireEvent` skips elements whose `onStartShouldSetResponder` returns false: call the handlers of a PanResponder directly with a `touchHistory`.

**F5.**

- Menu 0.2.0: with a pointer a submenu opens after it rests for 200 ms, on a narrow window it replaces the items of its parent, with a back row. Shortcuts are neither
  shown nor run. Menubar is one Modal whose hit areas lie over its entries.
- TourTarget measures its child. Inside `StickyScrollView` Tour scrolls to it itself, a scroller of the app needs `onShow`. The spotlight moves without
  an animation.
- DiffViewer renders every line that is not folded. OrgChart starts scrolled to the current card and every card is a focus stop. ComparisonTable needs a
  bounded height to keep its header in place.
- A ref of an `Animated.View` is attached after the layout effects of its children: measure in `useEffect`. `place()` knows only the direction of the system. In
  react-native-web `start` needs a View with `dir`.
- A field in a PropertyPanel row reads `FieldRowContext` from FormField. Props starting with `mf` (`mfPanelRef`, `mfOver`, `mfHandle`, `mfInspect`…) are for composing
  components only, not for apps.

**F6.**

- Citation is a nested Text, which takes no padding or margin: the pill is made of narrow no-break spaces (U+202F) on a background, which also keep the number at its word. iOS and Android read a nested link by its visible text, so inside a sentence the name of the source is
  not read (not checked on a device): show SourceCards below the answer. A mouse or a pen opens the preview where it came in, when there is an OverlayProvider.
- Citation and SourceCard: `onPress` replaces the opening of the address, as in Link. The host is read without `URL`.
- Markdown: a paragraph with only a Citation has an empty `plainText`, ask `isBlank`. The tables of `citations.ts` differ from the web, the rest of the file is the same.
- AvatarGroup draws the status dots in a layer after the avatars, because `zIndex` does not lift a view out of its parent.
- Listbox: an option with a description has `aria-label` with its text and the description as `accessibilityHint`.
- ReasoningDisclosure: texts inherit no color, so the content sits in a theme whose `color.fg.default` is the muted one. Without `Intl.ListFormat` the parts of a duration are joined by a space.
- ToolCallView and AIGeneratingState: the focused element cannot be read, so the last press decides where the focus goes after a button leaves. ToolCallView shows the input of a request whole (`mfWhole` of JSONViewer, `mfWrap` of CodeBlock and TreeView).
- ModelSelector is a Popover like Select. Popover overrides `width` of `mfPanelStyle`, so the width is set on the content.
- Reactions: the chosen state is `checked`, the people are the `accessibilityHint`. Without `Intl.ListFormat` (Hermes) the names are joined by commas.
- ConversationList is a FlatList and must not stand in a ScrollView. The gap between rows is inside the row and the focus ring is drawn inside it, because the list would cut it. With `hasMore` and no rows the first batch is asked for at once. Without `onAction` an
  absolute `href` opens through Linking.
- `useRemovedFocus` (Reactions, ConversationList): the focus cannot be read, so the item pressed last counts until something else is pressed. Only the accessibility focus moves, not that of a hardware keyboard.
- Tooltip (OVL-02): an absolute View without a width wraps its text at the width of its parent, so the bubble lies in a box of the largest width; it is measured in the window and shifts or flips.
- Pressable (PRI-12): `usePressable` returns `disabled: undefined` instead of false. React Native lets a false win over `aria-disabled`, and a loading Button would be read as usable.
- MessageList: a FlatList with `maintainVisibleContentPosition`, `minIndexForVisible` 1, because row 0 is the day and its key changes when older messages of the same day come. Gaps lie inside the rows, a `gap` of the content would shift the list. A long list
  needs `initialScrollIndex` near the place where it opens. `initialNumToRender` may be 0 only once the list stands in its place, a newly keyed FlatList that starts with 0 stays blank. react-native-web has no `maintainVisibleContentPosition`, so its picture of the list misleads.
- MessageList in Jest: the fixture field `scroll` reports the sizes of a scrolling part, because Jest lays nothing out and the list would never open.
- MessageList: when older messages of the same author are added within five minutes above the first one, that message loses its name and moves by its height.
- Composer and MentionInput share `components/mentionField.tsx`, Composer uses the frame of PromptInput through its internal props.
- MessageBubble: a Reactions that renders nothing still leaves the gap of its row, because a parent cannot tell it; pass `reactions` null when there are none and none can be added.
- CommentThread starts with a hidden heading with its `label`, because VoiceOver and TalkBack skip a group; it is also the last place for the focus. After Reopen only the accessibility focus goes to the reply field, so the keyboard does not open; an edit opens it.
- CommentThread, Menu: an action of a Menu that opens another Modal or the keyboard waits one motion step longer than the exit of the menu (not checked on a device).
- CommentThread in Jest: the mock of TextInput returns undefined from `isFocused`, mock `TextInput.prototype.isFocused` to test the focus.
