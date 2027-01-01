# Changelog

Changes in the Morphical project: schemas, specs, tokens, tools and documentation.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the package follows
[Semantic Versioning](https://semver.org/) (rules in [CONTRIBUTING.md](CONTRIBUTING.md#versioning-and-releases)).
New changes go into the **Unreleased** section; a release turns it into a version section.
Individual specs (`version` in YAML) have their own semver. This file records that a spec was added or changed and why.

The repository history before the public release (2026-12-11) was private and has been squashed into one initial
commit. Commit hashes mentioned in the entries below refer to that private history.

## [Unreleased]

### Added

- Specs of thirteen items, the first ones of phase 3 (F1): Abbreviation (TYP-16), ShareButton (ACT-13), DurationInput (DTM-10), Countdown
  (DTM-13), Embed (MED-05), QRCode (MED-06), Animation (MED-09), Masonry (LAY-07), DeviceFrame (LAY-10), OfflineIndicator (FBK-16),
  TypingIndicator (COM-04), Coachmark (OVL-13) and FullscreenView (OVL-14).
- Adapters `shareSheet`, `embedView` and `animationPlayer`; tokens `size.qrCode`, `size.masonry`, `size.deviceFrame` and
  `size.coachmark`.
- Specs of ten marketing items (F2): Hero (MKT-01), FeatureGrid (MKT-02), Testimonial (MKT-04), LogoCloud (MKT-05), CTASection (MKT-06), FAQ
  (MKT-07), NewsletterSignup (MKT-08), Price (MKT-10), QuantityStepper (MKT-11) and AnnouncementBar (MKT-14), and of a new catalog
  item they need, LinkButton (ACT-15), a link with the look of a button.
- Tokens `space.band`, `size.featureGrid` and `size.logoCloud`; the visual keyword `textDecoration: line-through` (Price).
- Accordion (DAT-13) 0.2.0 spec: `keepMounted` keeps closed sections in the tree, so a search in the page finds them (FAQ).
- The thirteen items of F1 on React, Angular and React Native, eleven of them in the Figma library (groups 43 to 45; Countdown and
  Masonry have no look of their own).
- Icons `share`, `link`, `mail`, `wifiOff` and `maximize`.
- QR encoder without a dependency (`src/behaviors/qr.ts` in the three packages) and its tests, `npm run test:qr`, also in CI.
- The ten marketing items of F2, LinkButton and Accordion 0.2.0 on React, Angular and React Native, all of them in the Figma library
  (groups 46 to 48).
- Specs of nine items (F3): TreeSelect (SEL-16), Cascader (SEL-17), TransferList (SEL-18), TimeZoneSelect (DTM-11), PricingTable (MKT-03), ProductCard
  (MKT-09), CartItem (MKT-12), CookieConsent (MKT-13) and MiniCart (MKT-15), split off from CartItem as an item of its own.
- TreeView (DAT-12) 0.2.0 spec: `selectableItems: leaves` lets only the last items be selected (TreeSelect).
- Tokens `size.cascader`, `size.transferList`, `size.pricingTable` and `size.cartItem`.
- A project's own icons: SVG files in `morphical/icons/` replace icons of the default set by name or add new names, in code and in Figma
  (`morphical generate --target figma`); `icons.yaml` for other file names, mirroring and icons drawn only by code. `check` lists what is own,
  added and default and refuses a file with several colors or unsupported elements ([docs/icons.md](docs/icons.md)).
- Icon catalog `core/icons/catalog.yaml`: every icon name with its meaning, mirroring and the components that draw it. Icons `trash` and `cart`.
- `npm run test:icons`, also in CI, and tests of mirrored icons and the icon adapter in the three packages.
- TreeView 0.2.0 (`selectableItems`) on React, Angular and React Native.
- The nine items of F3 on React, Angular and React Native, eight of them in the Figma library (groups 49 to 51; TimeZoneSelect has no look of its
  own).
- `core/data/time-zones.json`, the names of the IANA time zones and their older names (TimeZoneSelect), and `tools/vendor-time-zones.mjs`, which
  refreshes them.
- Specs of seven items (F4): ColorPicker (SEL-20), EmojiPicker (SEL-21), IconPicker (SEL-22), MentionInput (FRM-17), SignaturePad (FRM-24),
  AddressInput (FRM-25) and ImageCropper (MED-11).
- `core/data/emoji.json` (EmojiPicker) and `core/data/address-formats.json` (AddressInput) with the tools that refresh them, `tools/vendor-emoji.mjs` and
  `tools/vendor-address-formats.mjs`; their sources are credited in `NOTICE`.
- Adapters `emojiNames` and `iconNames`; tokens `size.colorPicker`, `size.glyphPicker`, `size.signaturePad` and `size.imageCropper`.
- The seven items of F4 on React, Angular and React Native and in the Figma library (groups 52 to 54).
- Specs of nine items (F5): MegaMenu (NAV-12), Menubar (NAV-13), Tour (OVL-12), NotificationCenter (FBK-15), DiffViewer (DAT-18), JSONViewer
  (DAT-19), PropertyPanel (DAT-23), OrgChart (DAT-25) and ComparisonTable (DAT-26).
- Menu (OVL-04) 0.2.0 spec: submenus, shortcuts shown at items, a danger look and single toggles among actions, also for everything that uses its items.
- TreeView (DAT-12) 0.3.0 spec: `content` draws an item its own way, the text stays its name (JSONViewer).
- The role `menuBar`, the icon `bell` and the tokens `size.megaMenu`, `size.tour`, `size.notificationCenter`, `size.propertyPanel`, `size.orgChart` and
  `size.comparisonTable`.
- The nine items of F5, Menu 0.2.0 and TreeView 0.3.0 on React, Angular and React Native and in the Figma library (groups 55 to 57).
- Specs of thirteen items (F6): MessageBubble (COM-01), MessageList (COM-02), Composer (COM-03), CommentThread (COM-05), Reactions (COM-06), PresenceAvatars
  (COM-07), ConversationList (COM-09), Citation (AIX-04), ReasoningDisclosure (AIX-05), ToolCallView (AIX-06), ModelSelector (AIX-08), AIGeneratingState
  (AIX-09) and SourceCard (AIX-10), split off from Citation as an item of its own.
- Markdown (TYP-17) and StreamingMessage (AIX-02) 0.2.0 specs: `sources` turn marks `[^key]` in the text into Citations. Citation moves to phase 2 with them.
- AvatarGroup (DAT-02) 0.2.0 spec: a state of a person, as a dot and in words. Listbox (SEL-08) 0.4.0 spec: an item shows its description.
- Icons `bellOff`, `smile` and `tool`; tokens `size.messageBubble` and `size.modelSelector`.
- The thirteen items of F6, AvatarGroup 0.2.0, Listbox 0.4.0, Markdown 0.2.0 and StreamingMessage 0.2.0 on React, Angular and React Native and in the Figma library (groups 58 to
  61; Markdown has no builder).
- Figma builders can leave out combinations of a set with `exclude`.
- Gestures (BHV-24) recognize a pinch with two fingers, on the web also the wheel with Ctrl.
- Angular: a test of typing into controlled fields (`test/typing.test.ts`).
- `npm run notes -- <ID|Name>…` (`tools/target-notes.mjs`): prints the implementation notes that concern given components and their
  dependencies, with tests (`npm run test:notes`, also in CI).
- `docs/targets.md`: how many components are generated at once (Adding many components at once).

### Changed

- Icon (PRI-15) 0.4.0: the drawing comes from the icon set, the project's own over the default one, and Icon itself mirrors an icon that points along
  the text (chevrons, `send`, `externalLink`, `trendingUp`, `trendingDown`). Components no longer mirror icons themselves: after `upgrade`, regenerate
  Icon together with the components that depend on it, otherwise a chevron can be mirrored twice.
- `IconName` is the list of icon names instead of any string, so a wrong name is a type error.
- React no longer depends on `lucide-react`; `icons.set` in the seed is `morphical` (`lucide` still works) or `project`, which requires the project's own
  drawings.
- Exported projects get the small page the Embed tests load (`test/embed-ok.html`, React and Angular).
- PromptInput (AIX-01) 0.1.1: the send icon is mirrored in right-to-left text.
- Figma builders honor `variants.exclude` of a spec.
- F2 specs clarified during implementation: FeatureGrid and LogoCloud report the link that was activated (`onNavigate`), QuantityStepper brings a
  quantity outside its limits back in whole steps, editing the email of NewsletterSignup hides the error of the server.
- F3 specs clarified during implementation: the back row of Cascader has its visible text in its accessible name, an option says that its level
  loads, and `onLoad` comes once; a later error of CartItem is announced; the picture of a sold-out ProductCard is dimmed; a plan of PricingTable is at
  most twice its least width; after a choice in CookieConsent the focus goes on into the page.
- React Native: the list of Combobox (SEL-09) scrolls within a maximum height and opens above the field when there is more room.
- Text (TYP-01) rendered as a paragraph on the web has no margin of its own, so the description of Section takes less space (React).
- F4 specs clarified during implementation: a stroke added to a stored signature of another size is kept whole, the reported SVG then covers the whole
  pad; a stroke the system takes away is dropped; the handle of ColorPicker has a light ring in every theme; Escape forgets a code that was not applied;
  the category of EmojiPicker is decided by the opening; a chosen mention may exceed `maxLength`; AddressInput hides the city where the country
  does not use it.
- F5 specs clarified during implementation: OrgChart has the props `levelLabel`, `expandLabel` and `collapseLabel` for platforms without attributes for them, and its
  scroll area is not a tab stop; a press on a range of JSONViewer opens it and does not select it; code, values and numbers of lines are written from
  left to right; the panel of Tour goes across or to the bottom of the window when its side has no room; a field in PropertyPanel does not draw its own label; the
  badge of ComparisonTable stands below the name.
- F6 specs clarified during implementation: ToolCallView shows the input of a request for a permission whole, with every branch open and long lines wrapped, also when it changes
  (tested); CommentThread has a button that leaves an edit, says that a comment is being saved and lets every text be translated; MessageList names a message by `messageFromLabel`;
  Reactions count an emoji with and without the variation selector as one; the empty content of ConversationList is not shown after an error.
- The React and Angular test harness takes an element outside the window for invisible.
- Combobox (SEL-09): text that the browser fills in while the focus is elsewhere no longer opens the list (React, Angular).
- React Native: the panel of Combobox stays above the software keyboard.
- The documents of React, Angular and React Native hold only the rules for every component; notes on single behaviors and components moved to
  `docs/targets/<target>-notes.md`.
- CI runs in parallel jobs (checks, React, React Native, Angular and its two idiom variants);
  each job derives the tokens itself.
- Web CSS generator: a part with the role `control` that is rendered as a button loses its native look, not only the root.

### Fixed

- React and Angular test harness: a press on a link with `target="_blank"` no longer opens a real tab, which left the test page in the background and slowed the tests after it.
- Stepper (NAV-08), vertical: the connector stands below the indicator and long labels wrap (React, Angular, React Native).
- Web CSS generator: the styles of a part inside a control that stands beside the root (the chevron of ModelSelector) had a selector that never matched.
- React Native: a loading Button and other blocked controls are read as disabled (PRI-12 Pressable); the names in a Tooltip (OVL-02) on a small trigger no longer wrap into a narrow column and the bubble stays in the window; a
  virtualized list (BHV-19) that started empty shows the rows that come later.
- React Native: the chevron of Collapsible (DAT-14) has its muted color; the initials of Avatar (DAT-01) are readable in the dark theme.
- Angular: the `iconArtwork` adapter also draws the icons inside other components (Button, Alert, Menu), before only a standalone Icon.
- Generated web CSS: states of repeated parts inside a panel in a portal apply (Cascader options).
- Angular: typing in the middle of a text of a controlled TextField, TextArea, SearchInput, InputGroup, PromptInput, Combobox or CommandPalette no longer
  moves the caret to the end.
- Angular: Listbox, Select and Combobox no longer throw when the app changes the options while the list is open.
- Angular: TextArea takes part in the validation of a Form.
- Angular contracts: a component with several controllable values in one event reports each under its own name (AddressInput).
- React Native: the height of TextArea follows its number of rows, the track of Slider and RangeSlider is level with the handle, and a long list of
  NativeSelect scrolls on Android.
- Angular: a controlled Combobox (SEL-09) reported a press on an item twice, and a long list did not scroll to the chosen item when first opened.
- React Native: on a window wider than its maximum width Dialog (OVL-07) stands in the middle, not at the start.
- Pagination in right-to-left text: the arrows of Previous and Next point the right way (React, Angular, React Native).
- React ImageUpload drew an icon outside the catalog when the chosen picture could not be shown.
- Figma library: arrows of Tooltip and Popover touch their panel, there was a small gap.
- Alert (FBK-01) and Banner (FBK-02) on the web: when they are removed with the focus inside, the focus moves to the next element.
- Link (TYP-05) with `tone="inherit"` on the web has the color of the text around it.
- React: the search in the page opens sections kept by `keepMounted` (PRI-17 Transition, DAT-14 Collapsible).
- Angular: a space typed at the start of an email field no longer moves the caret (FRM-06 TextField, FRM-07 InputGroup).
- React Native: a vertical Divider (PRI-07) in a row is visible and does not take the width of the row; Blockquote (TYP-08), SideNav (NAV-02),
  NavigationRail (NAV-03) and the separators of Toolbar (ACT-11) keep their width.
- Web CSS generator: the styles of a part outside the root that composes nothing (the scrim and the spotlight of Tour, the submenu of Menu) had a
  selector that never matched; Tour no longer repeats them in its own CSS.
- The triggers of Select, TreeSelect, Cascader, ColorPicker and IconPicker kept a part of the native button look on the web (a 1 px padding, the
  default cursor, in some of them the font).

## [0.8.0] - 2026-12-30

Forty-three new components, 196 in total on React, Angular and React Native: navigation (NavigationRail, Wizard, NavigationMenu,
TableOfContents, ScrollSpy, CommandPalette, LinkList, Footer), text and data (Prose, Markdown, CodeBlock, AvatarGroup, Stat, Feed,
Timeline, TreeView, UserCard, DataGrid, FilterBar, MasterDetail), charts and media (LineChart, AreaChart, BarChart, PieChart with their
frame, legend and tooltip, Carousel, ImageGallery, Illustration), AI interfaces (PromptInput, StreamingMessage, SuggestionChips,
ResponseFeedback) and the first screen patterns (Login, SignUp, ResetPassword, SettingsPage, DataTablePage, DetailPage, RecordForm,
ErrorPage, DestructiveConfirmation).

**What projects need to do:** the series colors `color.dataViz.categorical.*` look different once the tokens are derived again. ItemList
0.2 has the new prop `currentKey`; its code only needs to change when you use it. Markdown needs three small parser packages
(see Added). Nothing changes until you run `npx morphical upgrade` and accept its proposals.

### Added

- Thirteen items for AI interfaces and screen patterns (E11) on React, Angular, React Native and Figma (library groups 39 to 42),
  196 in total: PromptInput (AIX-01), StreamingMessage (AIX-02), SuggestionChips (AIX-03), ResponseFeedback (AIX-07), Login (PAT-01),
  SignUp (PAT-02), ResetPassword (PAT-03), SettingsPage (PAT-05), DataTablePage (PAT-07), DetailPage (PAT-08), RecordForm
  (PAT-09), ErrorPage (PAT-14) and DestructiveConfirmation (PAT-20). They include the first specs of the kind `pattern`: layout,
  states, focus and default words, with data, addresses and server calls left to the app.
- Scenario expectation `announced` with `value: false`: the text must not be announced (React, Angular, React Native).
- Icons `send`, `stop`, `paperclip`, `thumbsUp`, `thumbsDown` and `refresh`.
- Ten components for charts and media (E10) on React, Angular, React Native and Figma (library groups 36 to 38), 183 in total: ChartContainer (VIZ-01), LineChart (VIZ-02), AreaChart (VIZ-03), BarChart
  (VIZ-04), PieChart (VIZ-05), ChartLegend (VIZ-09), ChartTooltip (VIZ-10), Carousel (MED-03), ImageGallery (MED-04) and
  Illustration (MED-08), with the adapter `illustrationArtwork` and the tokens `size.chart.*`, `size.carousel.*`, `size.gallery.*`,
  `size.illustration.*` and `opacity.chartArea`.
- Icons `play` and `pause`, the basic illustration set `core/illustrations/basic.json` (empty, noResults, error, offline, success,
  welcome) and the shared arithmetic of charts `src/behaviors/chart.ts` in the React, Angular and React Native packages.
- Scenario action `pressOutside` on React, Angular and React Native: a press beside the component with a mouse or a finger.
- Figma groups can carry the builder of another component (`with`) and the drawings of Illustration (`illustrations`).
- Three components for working with records (E9) on React, Angular, React Native and Figma (library group 35), 173 in total:
  DataGrid (DAT-16), FilterBar (DAT-24) and MasterDetail (LAY-05). The grid reports sorting and never sorts, filters or
  pages. Accessibility states `sort`, `rowIndex` and `rowCount` in the vocabulary and the platform profiles, token
  `size.dataGrid.column.minWidth`.
- ItemList (DAT-07) 0.2.0: `currentKey` marks the row whose detail is open, for assistive technologies too.
- Nine components for text and data (E8) on React, Angular, React Native and Figma (library groups 33 and 34), 170 in total:
  Prose (TYP-12), Markdown (TYP-17, no look, so not in Figma), AvatarGroup (DAT-02), Stat (DAT-09), Feed (DAT-10), Timeline
  (DAT-11), TreeView (DAT-12), CodeBlock (DAT-17) and UserCard (COM-08). Roles `tree` and `treeItem`, adapter
  `highlighter`, icons `trendingUp` and `trendingDown`, tokens `color.syntax.*` (with a contrast check),
  `size.avatarGroup.*.overlap`, `size.timeline.dot` and `size.timeline.track`.
- Markdown treats content as untrusted: HTML is text, only safe addresses become links, pictures load only with `images`,
  and input made to slow the parser down is limited without losing text. The reference packages depend on
  `mdast-util-from-markdown`, `mdast-util-gfm-table` and `micromark-extension-gfm-table`.
- Eight navigation components (E7) on React, Angular, React Native and Figma (library groups 31 and 32), 161 in total:
  NavigationRail (NAV-03), Wizard (NAV-09), NavigationMenu (NAV-11), TableOfContents (NAV-14), ScrollSpy (NAV-15, no look, so not
  in Figma), CommandPalette (NAV-17), LinkList (NAV-19) and Footer (LAY-08). Tokens `size.navigationRail.width`,
  `size.navigationMenu.panel.width` and `size.commandPalette.list.height`.
- Hotkeys (BHV-15) on React and Angular, used by CommandPalette. On React Native it only formats a shortcut for display.

### Changed

- The series colors `color.dataViz.categorical.1–8` alternate between a lighter and a darker step: at one lightness some neighbors
  looked the same with protanopia or deuteranopia. Hues and order stay. `npm run tokens` now warns when neighboring series are too
  close, for typical vision and with both simulations.
- For composition, React's Link takes `linkProps` and `extraStates`, List `rootProps`, Heading `ref` and `rootProps`, Form `id`.
- Figma: a component set without states lays out the values of its last axis in columns.
- React Native: `StickyScrollView` shares its scroll position and `scrollTo` with ScrollSpy.
- React: AlertDialog gives Cancel the initial focus also when its content has a field, as the spec says.
- Angular: TextField, PasswordInput and PinInput register with the validation of a surrounding Form themselves.
- React Native: a Dialog moves above the software keyboard while a field in it is edited.
- Figma: states that depend on a given text are drawn (`errorMessage` of PromptInput), and `mfText` overrides a text inside an instance.

### Fixed

- Angular: the rule of Blockquote had zero height.
- Generated tests (React, Angular, Compose) press Shift+Tab for `{ do: tab, modifiers: [shift] }`; the modifier was ignored.
- React and Angular test harness: the last announcement of a test no longer counts in the next one.
- React and Angular test harness: resetting the pointer before a test no longer waits for a page whose live region has just
  been cleared (an occasional 15 s timeout).
- Angular: the lockfile has the `@emnapi/*` entries again that npm on macOS drops, so `npm ci` passes on Linux.
- Angular: a FocusScope (BHV-06) that has just closed no longer pulls focus back until the next render.
- Figma scenario check and reverse import: the text color of an instance without an icon and the width of a line on one side
  of a part are read.
- Figma: rebuilding a group no longer leaves empty space at the top of its section.

## [0.7.0] - 2026-12-29

Fourteen new components, 153 in total on React, Angular and React Native: choices, previews and sheets (ChoiceCard,
RangeSlider, Rating, ColorSwatch, HoverCard, ContextMenu, BottomSheet, Lightbox) and ranges, times and months (RangeCalendar,
TimeField, DateRangePicker, TimePicker, DateTimePicker, MonthPicker).

**What projects need to do:** some types now say `null` where the components already reported it (see Changed), so a handler
may need to accept it, and the `datePicker` adapter returns a promise. Combobox and DateRangePicker style parts nested in a
popover: after generating again, put `data-size` on Combobox's empty text (docs/targets/react.md). Nothing changes until you
run `npx morphical upgrade` and accept its proposals.

### Added

- `nullable: true` on a controllable prop and payload types with a trailing `?` (`string?`, `number?`, `integer?`, `key?`):
  a field can be controlled and empty, and an event can report that it was cleared. `async: true` on an adapter that opens
  system UI: the contract types a promise. Conventions in `docs/component-spec.md`.
- Six date and time components on React, Angular, React Native and Figma, 153 in total (E6): RangeCalendar (DTM-02, one or
  two months, no range over an unavailable day), TimeField (DTM-04, the clock of the locale, value always HH:mm),
  DateRangePicker (DTM-06, two date fields, one calendar, presets from the app), TimePicker (DTM-07, a list of times or the
  system picker through the adapter `timePicker`), DateTimePicker (DTM-08, a DatePicker and a TimePicker with one value
  without a time zone) and MonthPicker (DTM-09, months or years). Convention for date, time and range values in
  `docs/component-spec.md`, abstract icon `clock`, Figma library groups 29 and 30.
- Eight components on React, Angular, React Native and Figma, 147 in total (E5): ChoiceCard (SEL-12, options drawn as
  cards, one or several), RangeSlider (SEL-14), Rating (SEL-15, whole stars as an input, halves read-only), ColorSwatch
  (SEL-19), HoverCard (OVL-03), ContextMenu (OVL-05, secondary press, long press or Shift+F10), BottomSheet (OVL-10, with
  detents) and Lightbox (OVL-11). Behavior Gestures (BHV-24) on the three code targets, pan and swipe without pinch. Figma
  library groups 27 and 28.
- Scenario action `secondaryPress` with the capability `secondaryPointer`; the React and Angular harness also translate
  `longPress` and the `modifiers` of `keyDown`, which they ignored before.
- Tokens `size.hoverCard.maxWidth` and `size.sheet.*`, abstract icons `star` and `starFilled`.
- Figma runtime: filled icons, `states` of a builder for a repeated part, a component in a fixed mode of the variables.

### Changed

- Types that now allow `null` (0.2.0 of each spec): `onChange` and `value` of DateField, DatePicker, NumberInput and
  CurrencyInput, `onSelectionChange` and `selectedKey` of Combobox, `value` of Calendar, RadioGroup and ColorSwatch. The
  components already reported `null`, the types hid it; a handler in a project may need to accept it. The adapter
  `datePicker` returns a promise. New scenarios `cleared` (DateField) and `controlled-empty` (RadioGroup, ColorSwatch).

### Fixed

- Web generator: the style of a part inside a part in a portal started at the root and never matched. It now starts at the
  portaled part, states and props are read from the part itself. The text "no results" of Combobox had no padding, size or
  color because of it; its scenario now checks the style.
- Calendar: a locale with another calendar (fa-IR) named Persian months over the Gregorian grid. Days always state whether
  they are disabled on the web, and on Angular another prop change no longer turns the month back.
- DateField: on React separators keep their spaces ("16. 12. 2026"), Hebrew dates are no longer reversed, digits follow the
  locale, and a change that a controlled parent refuses goes back; on Angular Backspace in one segment keeps the others.
- DatePicker: a form reset on React Native restores the default date, Tab past the edge closes the panel on Angular, and
  React ignores an adapter result that is not a date.
- React RadioGroup: `value: null` switched the group to uncontrolled instead of showing nothing checked.
- Angular: the close button in Alert, Banner, Dialog, Drawer, ActionBar and AppShell had no hover look and no focus ring.
- React Native Slider: a touch on the thumb was measured from the thumb instead of the track, handlers kept the callbacks of
  the first render, the position ignored right-to-left text and decimal steps gave values such as 0.30000000000000004.

## [0.6.0] - 2026-12-28

Morphical installs from npm: `npm i -D morphical@0.6.0`. Nineteen new components, 139 in total on React, Angular and
React Native: actions and loading (SplitButton, FAB, Toolbar, ActionBar, ConfirmButton, Snackbar, LoadingOverlay,
ResultPage, InlineConfirmation, SuspenseFallback, DensityProvider) and form fields (PinInput, MaskedInput, PhoneInput,
CurrencyInput, TagsInput, InlineEdit, ImageUpload, MultiSelect). No existing spec changed and the schema only gained
optional values, so projects need no action; `npx morphical upgrade` proposes the new schemas, profiles and recipes.

### Added

- Density at runtime: `[data-density]` in the generated token CSS (React, Angular), `MORPHICAL_DENSITIES` and
  `MorphicalDensityContext` on React Native; portals carry the density of their opener.
- Eleven components on React, Angular, React Native and Figma, 131 in total (E3): SplitButton (ACT-06), FAB (ACT-08),
  Toolbar (ACT-11, one tab stop, hidden actions in a More menu), ActionBar (ACT-12, actions for a selection),
  ConfirmButton (ACT-14, a second press or an AlertDialog), Snackbar (FBK-04), LoadingOverlay (FBK-10), ResultPage
  (FBK-13), InlineConfirmation (FBK-17), SuspenseFallback (SYS-04) and DensityProvider (SYS-08). Behavior
  OverflowDetection (BHV-20) on the three code targets.
- Figma: a boolean prop in `variants.axes` is a variant axis (false, true); builders and library groups 23 and 24 for E3.
- Abstract role `toolbar` (web and React Native toolbar; not applicable on iOS and Android).
- Tokens `density.<density>.control.*` (control sizes of all three densities, for DensityProvider) and `size.fab.*`.
- Eight form components on React, Angular, React Native and Figma, 139 in total (E4): PinInput (FRM-12), MaskedInput
  (FRM-13), PhoneInput (FRM-14, always an international number), CurrencyInput (FRM-15), TagsInput (FRM-16), InlineEdit
  (FRM-18), ImageUpload (FRM-23) and MultiSelect (SEL-07). Figma library groups 25 and 26.
- Morphical is an npm package. `npm run test:package` installs the packed archive into an empty project and runs it on
  every platform, `tools/release-check.mjs` allows publishing only from a release tag. The install commands in the docs,
  the project README and the MCP launcher of the plugin use npm instead of GitHub.
- Scenario action `paste` with the capability `pasting` (React, Angular and React Native harness), visual property
  `minHeight`, tokens `size.imagePreview.*` and the abstract icon `pencil`.
- `core/data/calling-codes.json`: calling codes and trunk prefixes by country for PhoneInput, vendored from the
  libphonenumber metadata with `tools/vendor-calling-codes.mjs` and generated as `callingCodes.ts` for
  React, Angular and React Native with the helpers `callingCodeOf` and `withoutTrunk`.

### Changed

- `yaml` 2.9.1 and `ajv` 8.21.0 (published advisories in the versions used before). The installed package no longer
  contains the test and vendoring tools of the repository.

### Fixed

- React: a Toast whose action is a Morphical Button closes after the action. The button stops the click from bubbling, so
  the toast stayed open.
- React Native: Toast and ToastProvider respect the safe area; the icon of EmptyState and ErrorState is drawn in the size
  the spec gives.
- React Native contracts: a prop of type list can have a default value (the generated code did not typecheck).
- Figma: paints carry the color of their variable instead of a black placeholder, which stayed visible when the same
  variable was assigned again.
- Token CSS: `[data-theme]` sets only the tokens that differ between modes, a nested theme no longer resets the rest.
- Figma: the focus ring shows on layers without a fill (ghost and outline Button and IconButton, CloseButton, Link, Tab,
  Collapsible, CopyButton, BackButton, NavItem, ToggleButton, FilterChip, Segment, ListItem, BottomNav Item). It is a
  stroked layer `focusRing` bound to `focus/ring/*`, because Figma draws no spread shadow around a transparent frame.
  SortableListItem uses the same layer. The reference library is updated in place, node IDs and links stay.
- React Native: Select, NativeSelect, Combobox and TextArea give their value to a Form (a required one never passed the
  validation); Select's trigger fills its row; RemovableChip's remove button shows the keyboard focus ring.
- `npm run test:one` fails when the runner reports errors outside the tests, which it passed over before.
- SwiftUI and Compose: the generated contracts of InlineEdit and TagsInput compile (`minHeight` was missing in the part
  style of both runtimes).
- Figma: the focus ring of fields is no longer cut off at the edges of the component (22 sets, updated in place).

## [0.5.0] - 2026-12-28

Ten new components, 120 in total on React, Angular and React Native: quotes, progress and small charts (Blockquote,
Mark, RelativeTime, ProgressCircle, Meter, Sparkline, Figure) and panes and long lists (SplitView, SortableList,
VirtualList), with behaviors for dragging, sorting, resizing, virtualization and infinite loading. New tokens for
imagery and data visualization. No existing spec changed and the schema only gained optional values, so projects need no
action; `npx morphical upgrade` proposes the new schemas, profiles and recipes.

### Added

- E2 implementations on React, Angular and React Native (catalog ☑ with Figma): SplitView (LAY-04), SortableList
  (DAT-21) and VirtualList (DAT-20) with the behaviors DragDrop (BHV-16), Sortable (BHV-17), Resizable (BHV-18),
  Virtualization (BHV-19) and InfiniteLoading (BHV-21), written on core platform APIs without new dependencies;
  120 components, React and Angular 740 scenarios full, React Native 454 full, 36 partial, 7 N/A, 239 untestable in Node.
  Not covered by the tests: scrolling while dragging, the long press that starts a touch drag, horizontal sorting,
  right to left, reduced motion and screen readers; on React Native also real drags and scrolling, which need a device.
- Icon `grip` (lucide GripVertical) in the brand set, for the handle of a sortable row.
- Figma group 22 "Panes and long lists" (SplitView, SortableListItem with SortableList, VirtualListFooter with
  VirtualList) built in the reference library, and `build/figma/icons.js`, which adds only the icons a library is
  missing, so a new icon does not rebuild group 1. The scripts carry only the runtime sections they run.
- E2 specs with guardrails (catalog ◐): behaviors DragDrop (BHV-16), Sortable (BHV-17), Resizable (BHV-18),
  Virtualization (BHV-19) and InfiniteLoading (BHV-21), and the components that use them: SplitView (LAY-04),
  VirtualList (DAT-20) and SortableList (DAT-21). Reordering and resizing always have a way with the keyboard and with
  single presses, without dragging.
- Scenario action `drag` (`onto` a part or `toward` a viewport edge; `release` drop, hold or cancel) with the capability
  `dragging`, translated for React and Angular; untestable in React Native's Jest, not translated yet for the paused
  SwiftUI and Compose.
- Abstract states `positionInSet` and `setSize` for items of a collection that is only partly in the tree (web
  `aria-posinset` and `aria-setsize`).
- E1 implementations on React, Angular and React Native (catalog ☑ with Figma, plus FND-18): Blockquote, Mark,
  RelativeTime, ProgressCircle, Meter, Sparkline and Figure; 117 components, React and Angular 704 scenarios full,
  React Native 437 full, 33 partial, 7 N/A, 223 untestable in Node. The React and Angular style probes resolve `fill`
  against the parent's content box when the parent is not positioned, so a fill check no longer needs a fixture area.
- RelativeTime spec before its first release: weeks run below 30 days (28–29 days read "4 weeks", not "0 months"), the
  clock advances in whole seconds, the hover title sits on an inner element; Mark's whitespace query test uses a single
  space, which occurs in the text.
- Figma group 21 "Quotes, meters and figures" (Blockquote, Mark, ProgressCircle, Meter, Sparkline, Figure) built in
  the reference library, with the E1 token variables; the runtime skips a scenario that sets a boolean prop without a
  component property (Sparkline `full-width`) instead of failing it.
- E1 specs with guardrails (catalog ◐): behaviors Hotkeys (BHV-15), OverflowDetection (BHV-20) and Gestures (BHV-24);
  components Blockquote (TYP-08), Mark (TYP-10, marks the whole text or every literal, locale-aware match of a query),
  RelativeTime (TYP-15, refreshes when its text would change, absolute date as the description), ProgressCircle
  (FBK-06, determinate), Meter (FBK-07, low / high / optimum regions recolor the fill), Sparkline (VIZ-08, line, area or
  bar, named by a summary generated from the data) and Figure (MED-10, an Image named by its caption).
- Tokens for illustration and imagery (FND-17): named aspect ratios `ratio.*`, `color.media.*` (placeholder, scrim
  for text over pictures) and `color.illustration.*`; and the data-viz palette (FND-18): `color.dataViz.categorical.1–8`
  (the primary hue rotated at one lightness and chroma, each checked 3:1 against the page), `sequential.1–7`,
  `diverging.1–7` (orange and blue around a neutral midpoint), `other`, `grid`, `axis`. New recipe function
  `oklch`. Also `gesture.*` thresholds, `size.progressCircle.*` and `size.sparkline.*` (`docs/tokens.md`).
- Schema additions (specVersion and contract unchanged, nothing to regenerate): the abstract role `meter` (web meter,
  React Native progressbar, SwiftUI progressIndicator, Compose ProgressBarRangeInfo) for Meter, and `items: number` for
  list props with decimals (TypeScript `number[]`, Kotlin `List<Double>`, Swift `[Double]`), for Sparkline values.

### Changed

- Sortable and SortableList before their first release: a drop past the ends of the list takes the nearest place, the
  announcements carry the position ("Inbox, position 2 of 4"); VirtualList moves the focus to its region when a pressed
  footer button disappears.
- `npm run test:angular:idioms -- --variant N` repeats one variant.
- ItemList (all three targets) and ScrollArea (React) have an internal extension point for the components composed from
  their rows; their public API is the same.
- React Native profile: a `separator` may also be `adjustable` (the movable handle of SplitView).
- `docs/mcp.md`: setup for Codex (`~/.codex/config.toml`) and Gemini CLI, the project path for clients that start the
  server elsewhere, and which clients need a remote server (ChatGPT, claude.ai).

### Fixed

- RelativeTime on React Native: a refresh more than 24 days away overflowed the timer and fired at once, and the later
  change of the text was missed.
- RelativeTime scenario `future` sat exactly on the boundary of three days, so a test slowed down by a second failed;
  it now has an hour to spare.

## [0.4.1] - 2026-12-21

The Morphical MCP server: `npx morphical mcp` gives AI clients the catalog, manifests, the context for writing one
component on one target, and `check` and `verify` results, read only. No spec, schema or contract changes: projects
need no action.

### Added

- MCP server (`npx morphical mcp`, `docs/mcp.md`): a read-only Model Context Protocol server over stdio for AI clients
  (Claude Code, Cursor, VS Code, Claude Desktop …). Tools `catalog`, `get_component`, `get_context` (manifest,
  dependency interfaces, tokens, platform profile and idioms, input hash, implementation files for one component on one
  target), `check`, `verify` and `get_doc`, resources for the docs and the project's manifests, instructions on
  connect. Nothing it does writes to the project; stamping stays with the user. The Claude Code plugin declares it
  (`tools/mcp-launch.mjs`: the project's Morphical, else the plugin's copy, else its pinned GitHub release). Tests
  `npm run test:mcp`, also in CI. New dependency `@modelcontextprotocol/sdk` (loaded only by `mcp`).

### Changed

- `tools/project.mjs` prints the results of functions in the new `tools/project-lib.mjs` (catalog, check, guardrails,
  verify), which the MCP server shares; the commands behave as before.
- The Figma reference library is public to view (`docs/targets/figma.md` links it, view only), and morphical.io shows
  static previews of every component set on the component pages.

## [0.4.0] - 2026-12-20

Phase 1 of the catalog: 110 components (38 new since 0.3.2) on React, Angular and React Native with no conformance
debt, and the Figma reference library covering every component with a look of its own (83 components).

**Schema additions (`specVersion` and `CONTRACT_VERSION` unchanged):** prop type `list` with `items`, the `textAlign`
keyword, new abstract roles and states (menus, tables, landmarks, `current`), adapter result `files` and the scenario
steps `drop` and `chooseFiles`. Existing manifests stay valid. Listbox `selectedKeys`, CheckboxGroup and ToggleGroup
`value` are now `list` props: projects regenerate those components after `npx morphical upgrade`.

### Added

- The Figma reference library is rebuilt from scratch in a new file: tokens, cover and groups 1–8, 35 component sets,
  44 scenarios (43 passed, 1 skipped); groups 6–8 (D5, D6) are now in the library.
- Figma builders for the D2–D4 components in groups 9–14 (Text and status, Media and toggles, Chips and selection,
  Groups and text area, Field variants, Search and slider): 28 component sets (plus the SegmentedControl and RadioGroup
  composites), 37 scenarios (36 passed, 1 skipped: ProgressBar `value` is a preview value, not an axis).
  The verifier reads `justify`, skips `figma.unsupportedProps` (Badge `count`, Image `src`) and reads a repeated part's set with a composite
  (SegmentedControl's track); builders may list their own `axes`. Show, Sticky, ScrollArea and Truncate get no builder
  (no look of their own). ☑ in the catalog for the D2–D6 components verified in Figma and for those four.
- Figma builders for Breadcrumbs (trail of Link instances, chevron separators, the collapsed state as the
  "show overflow" property with an ellipsis IconButton) and MenuButton (a Button instance with chevronDown, 36
  variants) in group 15 (Menus and trails), 2/2 scenarios.
- Figma builders for D7–D10 in groups 16–20 (Overlays and notices, Data and lists, Dates, App bars, App pages):
  Menu (MenuItem set and Menu composite), AlertDialog, Drawer, Toast, Accordion, ItemList (ListItem set), Table,
  Combobox, Calendar (Day set and Calendar composite), DateField, DatePicker, TopBar, SideNav, BottomNav (with a
  BottomNav Item set), PageHeader, Page and AppShell (wide, plus an "AppShell narrow" composite); 17/17 scenarios. The
  library now covers every component with a look of its own; Form, the providers, ErrorBoundary and the formatters
  have no set by their specs.
- Figma verifier: reads `minWidth`, and looks up a scenario target missing in a repeated part's variant in its
  composite (Calendar's `day16`).
- Docs: Figma status after D11 in `README.md`, `README.cs.md`, `docs/targets.md` (Figma column of the status table and
  the library paragraph: 83 components, 98/100 scenarios, 2 skipped), `CATALOG.md` and `docs/generation-flow.md`.
- D10 on React, Angular and React Native: TopBar, SideNav, BottomNav, PageHeader, AppShell and Page (☑ in the
  catalog, with MediaQuery BHV-23). AppShell provides the TopBar's menu button contract and lets the SideNav close the
  drawer after a destination, through contexts on React and React Native and a DOM scope plus a bubbling navigate
  event on Angular; both bars work standalone. Angular items are the app's own list items (`li[mfSideNavItem]`,
  `li[mfSideNavGroup]`, `li[mfBottomNavItem]`). React Native gets `MorphicalSafeAreaContext` for the app's safe area
  insets (no native dependency). React 659/659, Angular 661/661 (idioms green), React Native 433 passed and 220
  untestable; check and verify OK.
- Scenario steps before `render` run before the component mounts (React and Angular generators and harnesses), so a
  scenario can set focus or the window width first; `{ expect: focused, value: false }` holds for a target that is not
  in the tree. The React Native harness prefers the accessible control when several elements match a fixture name.
- Specs for D10: NAV-01 TopBar, NAV-02 SideNav, NAV-04 BottomNav, NAV-20 PageHeader, LAY-01 AppShell and LAY-02
  Page, all with guardrails (◐ in the catalog). AppShell switches the SideNav between a permanent column and a modal
  Drawer at navBreakpoint (MediaQuery) and drives the TopBar's menu button (expanded from navOpen); a destination
  activated in the drawer closes it. PageHeader takes focus on its level 1 title with focusOnMount after client-side
  navigation; Page passes it through. PageHeader's heading group fills the space the actions leave, so the title and
  description wrap on a narrow window (found in the Figma preview). Catalog dependencies refined: SideNav uses Collapsible (not Accordion) for its
  groups, BottomNav its own stacked item (Link, Icon, Badge) instead of NavItem, AppShell adds Drawer, SkipLink and
  MediaQuery; the frame edges are Dividers.
- Abstract landmark roles `banner`, `main`, `complementary` and `contentInfo`, translated in every code profile (iOS
  and Android: none); tokens `size.topBar.height`, `size.sideNav.width`, `size.bottomNav.height`; icon `menu`.
- D9 on React, Angular and React Native: Calendar, DateField and DatePicker (☑ in the catalog; React 617,
  Angular 619, React Native 413 passed and 199 untestable). Dates are ISO strings with UTC date math; first day of the
  week from Intl week info (a region table where the engine has none). DatePicker on React Native uses the datePicker
  adapter when the project plugs one in, otherwise the Calendar in a Popover; no native dependency.
- React and React Native harnesses find fixture parts by accessible name (`names` in the fixture) when the component
  renders the part itself (calendar days, date segments).
- Specs for D9: DTM-01 Calendar, DTM-03 DateField and DTM-05 DatePicker, all with guardrails (◐ in the catalog).
  Values are ISO calendar dates; minValue, maxValue and unavailableDates (a list) mark days that cannot be picked.
  DateField has spin-button segments in the locale's order. DatePicker opens the Calendar in a Popover; on mobile the
  system picker (native targets directly, React Native through the new datePicker adapter; author's decision).
- Abstract roles `grid` and `gridCell` (the Calendar month), translated in every code profile; icon `calendar`.
- D8 on React, Angular and React Native: Combobox, Accordion, ItemList (items `ItemListItem`, on Angular
  `[mfItemListItem]`, since List owns `ListItem`) and Table (☑ in the catalog). Listbox gets a virtual focus mode for
  Combobox (focus stays in the input), Popover on React an anchor prop, Collapsible on React heading props for
  Accordion.
- Specs for D8: SEL-09 Combobox, DAT-13 Accordion, DAT-07 ItemList and DAT-15 Table, all with guardrails (◐ in the
  catalog). Combobox selects from the items by default (allowsCustomValue accepts any text), filters by contains,
  startsWith or not at all (asynchronous data with loading) and keeps focus in the input with a virtual focus in the
  list. ItemList rows are static or have one action each (a button, or a link with href), without selection. Table is
  static (caption, column and row headers, stripes, sticky header, a scroller focusable when it overflows).
- Abstract roles `table`, `row`, `columnHeader`, `rowHeader` and `cell`, translated in every code profile.
- D7 on React, Angular and React Native: Menu, MenuButton, Breadcrumbs, AlertDialog, Drawer, Toast, ToastProvider and
  OverlayProvider (☑ in the catalog). Portal (BHV-03) renders into the OverlayProvider's layer host when there is one;
  React Native gets its first Portal, an overlay host above the app for layers that cannot use a Modal (non-modal
  Drawer, toasts). Harnesses: step `unmount` (removes the component, keeps the scene) on React and Angular, Jest
  timeout 30 s on React Native for the toast waits.
- Specs for D7: OVL-04 Menu, ACT-07 MenuButton, NAV-06 Breadcrumbs, OVL-08 AlertDialog, OVL-09 Drawer, FBK-03
  Toast, SYS-05 ToastProvider and SYS-06 OverlayProvider, all with guardrails (◐ in the catalog). Menu 0.1 has action,
  checkbox and radio items (one selection mode per menu), sections and separators; submenus and destructive item
  styling follow as a minor version with ContextMenu and Menubar. Drawer is modal (Dialog contract) or non-modal (no
  overlay, trap or scroll lock). Toast is declarative (open, onOpenChange) and joins the ToastProvider region, which
  queues toasts beyond maxVisible.
- Abstract roles `alertDialog`, `menu`, `menuItem`, `menuItemCheckbox` and `menuItemRadio`, translated in every
  code profile (React Native: menu items with checked, iOS and Android: buttons).
- Tokens `size.menu.minWidth`, `size.drawer.sm|md|lg`, `size.toast.width` and `motion.dwell.short|normal|long`
  (how long a toast stays, 4, 6 and 10 s); icon `ellipsis`.

- Specs for D6: BHV-13 FormValidation, BHV-14 I18n, TYP-13 FormattedNumber, TYP-14 FormattedDate, SYS-02
  LocaleProvider, FRM-01 Form, FRM-10 NumberInput and FRM-22 FileUpload, all with guardrails (◐ in the catalog).
  Form validation 0.1 covers field state, error timing (blur or submit), the submit gate with focus on the first
  invalid field and the busy guard; per-field asynchronous validators and named fields follow as minor versions.
  FileUpload 0.1 is the drop zone, the picker button and the type, size and count checks; the file list with progress
  (FBK-05) follows as a minor version, so the catalog dependency moved to FormField.
- Abstract role `spinButton` (NumberInput) translated in every code profile (web `spinbutton`, React Native and iOS
  adjustable, N/A on Android).
- Files in the spec language: payload and adapter return type `files`, scenario actions `drop` and `chooseFiles` with
  the named test files `test-file-text`, `test-file-image` and `test-file-large`, capabilities `fileDrop` and
  `filePicker` (React Native has no file drop). Contracts type `files` per target (`File[]` on the web,
  `{ uri, name, size, type }[]` on React Native, `[URL]` in Swift, `List<Uri>` in Kotlin); list adapter params are typed
  as read-only arrays.
- Tokens `motion.hold.short|normal|long` (1, 2 and 4 s, independent of the seed and of reduced motion): how long a
  transient confirmation holds.
- Abstract icons `upload` and `file` in the vendored set.

- Specs for D5: ACT-10 CopyButton, FBK-02 Banner, FBK-11 EmptyState, FBK-12 ErrorState, NAV-16 SkipLink, NAV-18
  BackButton, NAV-10 NavItem, NAV-08 Stepper, NAV-07 Pagination, LAY-03 Section and SYS-03 ErrorBoundary, all with
  guardrails (◐ in the catalog). New abstract roles `navigation` and `region` and the state `current` in the schema
  vocabulary, translated in every code profile and described in `docs/component-spec.md`. New abstract icons `copy`
  (CopyButton) and `inbox` (EmptyState's default picture) in the vendored set.
- Prop type `list` with `items: string | integer` in the component schema: an ordered list of values, typed as a
  read-only array in every contract (`readonly string[]`, Kotlin `List<String>`, Swift `[String]`, OpenUI `array`).
  The validator checks list defaults and `given` values and allows only a null test in conditions. Described in
  `docs/component-spec.md` (Prop types). Author's decision 2026-12-15.
- Keyword property `textAlign` (`start`, `center`, `end`) for lines of text in a part, mapped to `text-align` on the
  web, `textAlign` on React Native (end as right, mirrored in RTL), `TextAlign` in Compose and a style field in SwiftUI.

- D6 on React, Angular and React Native: FormattedNumber, FormattedDate, LocaleProvider, Form, NumberInput and
  FileUpload, with the behaviors BHV-13 FormValidation and BHV-14 I18n (☑ for both behaviors and for the four items
  without a Figma component set; NumberInput and FileUpload stay ◐ until the Figma library gets them in D11).
  Clipboard, CopyButton and FormField regenerated for their new spec versions; TextField and InputGroup report their
  value to a Form. 89 components: React 492 scenarios full, Angular 492 full, React Native 310 full, 20 partial, 6 N/A
  and 152 untestable in Node, no debt. Harnesses handle `drop` and `chooseFiles` with the named test files (React
  Native: chooseFiles through a test filePicker adapter, drop N/A). Figma builders for NumberInput and FileUpload in a
  new group 8 (Form inputs); the Figma runtime binds `iconSize` of a composed control on its nested icon.
- D5 on React, Angular and React Native: CopyButton, Banner, EmptyState, ErrorState, ErrorBoundary, SkipLink, BackButton,
  NavItem, Stepper, Pagination and Section, with the behaviors BHV-12 LiveAnnouncer and BHV-22 Clipboard (☑ for both and
  for ErrorBoundary; the components with an appearance stay ◐ until the Figma library gets them in D11). 83 components:
  React and Angular 453 scenarios full, React Native 287 full, 18 partial, 2 N/A, 142 untestable in Node, 0 debt on
  all three. React Native takes the clipboard from the app (`setClipboardWriter`), Angular's ErrorBoundary guards an
  `<ng-template mfGuarded>`, Angular's Icon draws rect, polyline, polygon and ellipse. The React and Angular harnesses
  read any `aria-current` token but `false` as current and measure `hug` against the element sized to its content.
  The status table in `docs/targets.md` now also lists the D4 components.
- Figma builders for D5 in two new library groups after the existing five: `6-states-layout.js` (Banner, EmptyState,
  ErrorState, Section) and `7-navigation.js` (CopyButton, BackButton, SkipLink, NavItem, Stepper, Pagination). The Figma
  runtime passes `textAlign` to text layers and reads a stretched bar or an unbound fixed-width root as `fill`.
  Described in `docs/targets/figma.md`; pushing into the library file happens in D11.

### Changed

- README (English and Czech), docs/targets.md (status and table) and the React Native status brought up to date after
  session D9: 104 components on React, Angular and React Native.
- DAT-07 is ItemList in the catalog (was List / ListItem; List is TYP-09), with dependencies PRI-02, PRI-07, PRI-12
  and TYP-01 instead of BHV-09: rows have actions, not selection (author's decision 2026-12-17).
- Catalog dependencies of OVL-04 (adds PRI-07, PRI-15, BHV-09), NAV-06 (adds ACT-02, PRI-15) and OVL-09 (OVL-06,
  PRI-17, BHV-06, BHV-11, ACT-09 instead of OVL-07: a non-modal drawer cannot compose Dialog).
- BHV-22 Clipboard 0.2.0 and ACT-10 CopyButton 0.2.0: `timeout` is the enum `short | normal | long` (default normal)
  mapped to `{motion.hold.$timeout}` instead of milliseconds, following "no numbers in options".
- FRM-02 FormField 0.3.0: inside a Form it registers its field with the form's validation (BHV-13) and shows the
  form's error when the app sets none; outside a Form nothing changes.

- SEL-08 Listbox 0.3.0 (`selectedKeys`, `defaultSelectedKeys`), SEL-02 CheckboxGroup 0.2.0 and ACT-05 ToggleGroup
  0.2.0 (`value`, `defaultValue`) and BHV-09 CollectionSelection 0.3.0 (`selectedKeys`, `defaultSelectedKeys`,
  `disabledKeys`) type their lists as `list` instead of `string`. Angular drops its space-separated keys; the
  implementations on the active targets are regenerated against the new contracts (SwiftUI and Compose in their
  catch-up block).
- `verify` (and `npm run check`) defers stale implementations of a paused target (`status: paused`, today SwiftUI and
  Compose): they are listed as stale on a paused target and do not fail; `generate` labels them the same way and `--strict`
  (the first step of the test commands) ignores them. Spec
  changes reach paused targets only in their catch-up block (author's decision 2026-12-15).
- `stamp --target <ids>` stamps only the folders of the named targets (react, angular, react-native, swiftui, compose,
  figma), for agents working one target each; `--reviewed` skips files of a paused target unless `--target` names it,
  so a review on the active targets cannot mark an unchanged paused implementation as current.
- Icon paths for Compose (`nodePath` in `tools/generate/icons.mjs`) also convert `rect` (with rounded corners),
  `polyline`, `polygon` and `ellipse`, which the new icons use.

### Fixed

- Figma runtime: an instance property the composing spec does not define (`undefined`, Label's `required` in
  SearchInput) keeps the instance's default instead of failing `setProperties`.
- Figma: a transparent token bound to an instance's fill keeps the variable's alpha (`mfFill` sets the paint
  opacity from the resolved value); Pagination drew its other pages as solid squares, which no scenario caught.
- Figma: NumberInput's step buttons are frames from IconButton's ghost tokens with their own `icon` layer, because
  Figma ignores size and variable overrides on layers inside an instance; the scenario check and the reverse import
  read `iconSize` of a frame part from its `icon` layer. The NumberInput `tokens` scenario now passes in Figma.
- DTM-01 Calendar: the keyboard scenario expected December 23 one week after December 17; it is the 24th.
- React Native IconButton passes expanded through to its button (a Popover trigger).
- Wrong IDs in prose: Select (SEL-05) and Listbox (SEL-08) named Combobox SEL-06 (it is SEL-09), List (TYP-09) pointed
  to List/ListItem (now ItemList). SEL-09 scenario typing-filters types "lem" (Apple contains "le"); its React Native
  note puts the list in the dropdown layer instead of a Modal.
- React FocusScope (BHV-06): a trapping scope no longer pulls focus back from a layer opened above it (a Popover
  opened from a Dialog could not take focus). React Dialog makes the page inert also when the layers sit inside an
  OverlayProvider.

## [0.3.2] - 2026-12-15

### Added

- Figma: `build/figma/cover.js` builds the library's cover, a "Cover" page first in the file with a 1920 × 960 frame:
  the library name from the seed in its display typeface, "Component library", the Morphical butterfly in Figma colors
  and "Built with Morphical" linked to morphical.io (the badge's `platform` theme for `figma`, at cover size). Without
  a thumbnail set by hand, Figma shows it as the file thumbnail; the script also tries `setFileThumbnailNodeAsync`,
  which the Figma MCP host refuses. `docs/brand.md` lists the cover among the allowed uses of the mark.

## [0.3.1] - 2026-12-15

### Fixed

- `upgrade` keeps the other files `export` copied current, not only the manifests: `schema/`, `platforms/`,
  `tokens/recipes.yaml` and the folder's `README.md` (`seed.yaml` stays the project's). Before, an upgraded manifest could
  need a newer schema than the project's copy, and `check` failed on it. `export` records what it copied in
  `manifest.json` (`files`); an unchanged file is updated with `--apply`, a changed one gets a proposal in `upgrade/`,
  accepted with `--accept <file>`. Projects exported before this version are recognised by the files of every released
  version (`tools/released-support.json`, written by `tools/support-hashes.mjs` at each release).
- `check` suggests `npx morphical export <ID>` for a missing dependency (was `node tools/project.mjs export …`), and the
  folder's README names `npx morphical stamp` / `verify`.

## [0.3.0] - 2026-12-15

### Added

- Export to the [OpenUI](https://openuispec.org) specification format: `npx morphical openui` writes `openui.yaml`
  (or `openui.json`) from the project's manifests, `npm run openui` from the core (`build/openui/`). Lossy by design:
  props (type, description, default, enum, required), events as `function` props and an example with the required
  props; anatomy, states, accessibility, invariants and conformance stay in the manifests (`tools/openui.mjs`,
  documented in `docs/cli.md` and `docs/targets.md`, Export formats). It is the openuispec.org format, not OpenUI by
  Thesys (openui.com), and the docs say so.

- "Built with Morphical" badge for projects that want to credit Morphical: shapes `full`, `compact` and `mark`, sizes
  `sm`, `md` and `lg`, themes `light`, `dark`, `platform` (the butterfly in a platform's color, as on morphical.io), `mono` and `tokens` (the project's own tokens), snippets for
  `html`, `markdown`, `react`, `angular`, `react-native`, `swiftui` and `compose`. Web snippets are inline SVG with no
  external request; fixed themes are checked for WCAG AA. `npx morphical badge` prints a snippet, `npm run badge`
  builds the hosted SVGs, `badges.json` and a preview for the website (`tools/badge/`). Rules and variants are in the new
  `docs/brand.md`; `NOTICE` now allows the unchanged official badge.
- D4 on React, Angular and React Native: CheckboxGroup, RadioGroup, ToggleGroup, SegmentedControl, InputGroup, PasswordInput,
  SearchInput, Slider, RemovableChip, ScrollArea and Show (72 components per target); BHV-23 MediaQuery implemented on React,
  React Native and Angular. React and Angular 380 scenarios full, React Native 231 full, 15 partial, 2 N/A, 132 untestable.
  SwiftUI and Compose stay paused at 39. Documented in `docs/targets.md` and `docs/targets/{react,react-native,angular}.md`.
- Icons `eye` and `eyeOff` (lucide `eye`, `eye-off`) in the icon set and `core/icons/lucide.json`, for PasswordInput.
- Specs for D4: SEL-02 CheckboxGroup, SEL-03 RadioGroup, ACT-05 ToggleGroup, SEL-10 SegmentedControl, FRM-07
  InputGroup, FRM-09 PasswordInput, FRM-11 SearchInput, SEL-13 Slider, DAT-05 RemovableChip (catalog name
  "RemovableChip / Chip (removable)"), PRI-11 ScrollArea and PRI-18 Show (one component for show and hide by size
  class), all with guardrails (◐ in the catalog). New abstract roles `radio`, `radioGroup` and `slider` in the schema
  vocabulary, translated in every code profile and listed in `docs/component-spec.md`. PasswordInput uses the new
  abstract icons `eye` and `eyeOff`, which the icon set gets with the implementations.
- Adapters (D13) at runtime on React, Angular and React Native. Contracts emit `<Name>Adapters` and
  `use<Name>Adapters()` / `inject<Name>Adapters()`. Each runtime has one place to plug implementations in
  (`MorphicalAdapters`, `provideMorphicalAdapters`; nested ones add to the outer). A scenario can test the composed
  component with `adapters: [name]`: the harness plugs in the fixture's test implementation. The `adapters` capability
  is in `_capabilities.yaml`; it is unsupported on paused SwiftUI and Compose until block S. Documented in
  `docs/component-spec.md`, `docs/guide.md`, the platform documents and skills.
- Icon (PRI-15) 0.3.0: the `iconArtwork` adapter. The project's own artwork for an abstract icon name replaces the seed's
  set inside the same root with the same size, color and semantics. Two scenarios cover it.
- Logo (MED-12) 0.1.1: a fixture with a test `logoArtwork` and an `adapter-artwork` scenario. Logo and Image now call
  their adapters (`logoArtwork`, `imageSource`) on the three active targets, where before they always used the fallback.
- `npm run test:one -- <ID|Name>… [--target react,react-native,angular]` (`tools/test-one.mjs`): conformance tests of
  selected components only, with a short report (one line per component and target, a failure as its test name and the
  first lines of its message, type errors of the selected components first). For the write-test-fix loop of
  generation sessions, where the full suites and their output cost time and LLM context. Documented in `docs/targets.md`.
  It regenerates only the chosen targets, so agents on different targets can test in parallel.
- Specs of session D2 (phase 1): PRI-09 Container, PRI-04 Grid, LAY-06 Sticky, TYP-09 List, TYP-11 Truncate,
  DAT-08 DescriptionList, DAT-03 Badge, FBK-14 StatusIndicator, FBK-05 ProgressBar, FBK-09 Skeleton and MED-12 Logo
  (the first core manifest with an adapter, `logoArtwork`; without it the logo falls back to a wordmark). Container and
  Grid take a fixed margin and column count in this version; values per window size class (MediaQuery, BHV-23) follow
  as minor versions. Truncate's "more" toggle and Badge placement on an icon or avatar follow later as well.
- D2 components on React, React Native and Angular (11, all scenarios pass, no debt): Container and Grid are ☑ (layout,
  nothing to build in Figma), the other nine ◐ until their Figma builders (D11). React Native exports
  `StickyScrollView` (a view cannot pin itself) and the item components `ListItem` and `DescriptionItem`. SYS-07
  IconProvider is postponed: its API (a map of icons or an adapter) needs a decision first.
- Session D3 (phase 1, specs and components on React, React Native and Angular, all scenarios pass, no debt):
  PRI-08 AspectRatio (☑, layout), PRI-16 Image (states loading/loaded/failed, adapter `imageSource`), DAT-01 Avatar
  (initials fallback, status dot), ACT-03 ButtonGroup (attached look deferred, it needs a group context in Button),
  ACT-04 ToggleButton, SEL-04 Switch, SEL-11 FilterChip (catalog name "FilterChip / Chip (filter/choice)"),
  DAT-04 Tag, FRM-05 Fieldset, FRM-08 TextArea and SEL-06 NativeSelect; all but AspectRatio ◐ until their Figma
  builders. New role `switch` and state `pressed` (schema and every profile), tokens `size.tag.*` and
  `size.switch.*`, a 3:1 contrast check of the primary solid background against the default background, named test
  image sources in scenarios (`test-image-ok`, `test-image-missing`, docs/component-spec.md).
- Abstract roles `list` and `listItem` (schema `a11yRole`, all platform profiles; SwiftUI has no list role, `na`).
- Tokens `size.dot.sm–lg` (status dot), `size.track.sm–lg` (progress track) and `size.badge.sm–md` (badge height and
  minimum width), documented in `docs/tokens.md`.
- A state the component measures itself names the component in `from` (Sticky `stuck: { from: LAY-06 }`); schema,
  validator and `docs/component-spec.md`.

### Fixed

- React and Angular harness: an element whose role reads its content (`listitem`, `term`, `definition`, `paragraph`,
  like `generic`) is named by its accessible text; `centeredOn` compares a target inside `of` (a container in the
  viewport) horizontally instead of vertically. FBK-09 Skeleton has a fixture (a positioned area), so the `fill` probe
  measures the same box. Documented in `docs/targets/react.md` and `docs/targets/angular.md`.
- `docs/tokens.md` no longer says that breakpoints, z-index and the layout grid have no recipe.
- Harnesses: React and Angular resolve the named test image sources to local data URLs, and `type` continues at the
  end of a text field's text (programmatic focus left a textarea's caret at the start). React Native fires the image
  load or error for the test sources and reads `checked` of a toggle button from `aria-checked` /
  `accessibilityState` (RNTL reads it only for checkbox, radio and switch). Documented in `docs/targets/*.md`.

### Changed

- React generator: states of parts nested inside a repeated part (RadioGroup `circle`) go on the item's `data-state`, not the root.
  Existing components extended for composition (Checkbox, Fieldset, ToggleButton, IconButton, TextField; Angular interactions
  and CloseButton part; React Native IconButton `mfChecked`).
- `docs/cli.md` (published at morphical.io/docs/cli) lists only the active targets React, Angular and React Native
  (plus Figma); SwiftUI and Compose stay in the repository, paused.
- Angular contracts expose `<name>Selector`, `<name>Idioms`, `<name>Models`, `<name>Slots`, and `contract().rootClass` /
  `rootAttributes`; the seven Angular components use them instead of a literal selector and `classes.root` /
  `dataAttributes`.
- **SwiftUI and Compose are paused** (`status: paused`, new in the platform schema): their existing components stay
  generated and tested, new ones are deferred and listed as such by the generator, and ☑ in the catalog counts the active
  targets. They catch up at the end of the catalog. Angular (22.x) is the next reference target.
- **Renamed to Morphical** (was Morfical); the website moved to https://morphical.io (morfical.com redirects there) and the
  repository to `oskarkalas/morphical`. Everything that carried the name follows: the CLI (`bin/morphical.mjs`), the
  lockfile (`morphical.lock.json`), the header of LLM-written files (`@morphical-generated`), the skills
  (`morphical`, `morphical-react`, …), the Claude plugin, the reference packages (`@morphical/react`,
  `@morphical/react-native`, Swift `Morphical`, Kotlin `dev.morphical`), type names (`Morphical…`) and the
  `MORPHICAL_*` environment variables. CSS keeps the `mf-` prefix.
- **Migration for projects:** nothing breaks. The generators and `verify` still read `@morfical-generated` headers and
  `morfical.lock.json` (and `MORFICAL_MODEL` / `MORFICAL_VIA`); `stamp` renames the lockfile and rewrites the header of
  every file it touches. Every CLI command moves a project's `morfical/` folder to `morphical/` and replaces the
  `<!-- morfical:start -->` block in AGENTS.md / CLAUDE.md; `check` reads the project's schemas by their own `$id`, so
  copies with `https://morfical.dev/…` ids still validate. Reinstall the Claude plugin under its new name, and rename
  `morfical` to `morphical` in the project's package.json (dependency and scripts).

- CATALOG: the 23 MVP foundations and behaviors are ☑ (all 57 MVP items are done); TYP-06 is named Code. Of the D1 items,
  FND-10, 11, 12, 14, PRI-05, PRI-06 and TYP-03 are ☑; Code and Kbd wait for their Figma builders, the three behaviors
  for their first components (◐).

### Added

- Angular (session A2): Heading, Paragraph, Label, Code, Kbd, HelperText, ErrorMessage, Divider, Surface, Spinner, Icon,
  ThemeProvider, then Pressable, Slot, Transition, Button, Link, Checkbox, Card, FormField and TextField, with the first
  Angular behaviors in `packages/angular/src/behaviors/`: Interactions (`MfInteractions`, `MfHover` directives),
  ControllableState (`controllableState()`) and Presence (`presence()`), hand-written with signals. 28 components, 120
  tests (118 scenarios, no partial, N/A or debt), both idiom variants pass. Slot is a layout-transparent host that merges
  the forwarded attributes onto its single child and fires `press` after the child's handlers. IconButton and
  CloseButton move to A3, after Tooltip (OVL-02), which IconButton depends on. Spinner exports the internal
  `span[mfSpinnerGlyph]` drawing for Button.
- Angular (session A3, part 1): Tooltip, IconButton, CloseButton, Collapsible, Tabs (item components `[mfTab]`,
  `[mfTabPanel]`) and Popover, with the behaviors Portal (`MfPortal` directive, hand-written instead of the CDK overlay),
  Positioning, DismissableLayer, FocusScope and RovingFocus. 34 components, 156 scenarios (no partial, N/A or debt), both
  idiom variants pass. `interactions.ts` exports `isFocusVisible()` for Tooltip.
- Angular (session A3, part 2): Listbox (item component `[mfOption]`, list logic `listboxCore()` shared with Select),
  Overlay, Alert, Dialog and Select, with the behaviors Typeahead, CollectionSelection and ScrollLock; CloseButton's
  markup is the internal `mf-close-button-part` reused by Alert and Dialog. The MVP is complete on Angular: 39
  components, 186 scenarios (all full, no partial, N/A or debt), both idiom variants pass. Platform skill
  `skills/morphical-angular`, listed with the other platform skills.
- **Stack idioms** (`idioms` in the platform profile, first on Angular): API-shape choices a project makes so the
  generated components fit its own architecture, without changing the DOM contract or the scenarios. Angular has
  `hostAttributes` (forward `class`, `id`, `aria-*`, `data-*` from the host to the root, or leave them on the host),
  `namedContent` (template input, content projection with a marker attribute, or both), `controllableValues`
  (`model()` or input + output) and `selector` (element or attribute, prefix). The core sets defaults; a project records
  `chosen` in its copy of the profile, a component may override in `platforms.<target>.idioms`. Resolution and checks
  live in `tools/generate/idioms.mjs`, shared by the validator, `project.mjs check` (lists the idioms in effect and the
  unset ones) and the Angular generator. Schemas: `idioms` in `platform.schema.json`, `platforms.<target>.idioms` in
  `component.schema.json`. Docs: `docs/targets.md`, `docs/targets/angular.md` (Stack idioms), `docs/guide.md`,
  `docs/cli.md`, `docs/component-spec.md`, skill `morphical`.
- Angular runtime: `forwardHostAttributes`, `modelControl` / `outputControl` (`MfControl`), `MfOutlet` (named content as
  a template or text) and `MfPresent` (a part that exists only while it has content); the harness projects named content
  and wraps `model()` outputs into the spec payload.
- `npm run test:angular:idioms` (`tools/test-angular-idioms.mjs`, also in CI): the Angular suite with two non-default
  idiom variants that together use every option; `packages/angular/test/idioms.test.ts` checks the selector and host
  attributes.
- **Angular target** (session A1): Angular 22.3 as a reference target and a second stack on the web. Profile
  `core/platforms/angular.yaml` (`platform: web`, the same WAI-ARIA semantics as `react.yaml`); generator
  `tools/generate/angular.mjs` (the same token and component CSS as React, a contract per component with an abstract
  `<Name>Contract` directive of signal inputs and outputs, tests from the shared React step translation, package index,
  `build/conformance/angular.json`); package `packages/angular` with its own `package-lock.json` (Angular needs
  TypeScript 6.0), standalone OnPush zoneless components with `mf-` element selectors and a layout-transparent host, and
  a harness with the React harness API on the official `@angular/build:unit-test` builder (Vitest browser mode in
  Chromium). First components: PRI-01 Box, PRI-02 Stack, PRI-03 Inline, PRI-05 Center, PRI-06 Spacer, TYP-01 Text and
  PRI-14 VisuallyHidden, 25/25 scenarios without debt. `npm run test:angular`, a CI step, `--target angular` in
  `tools/project.mjs` (D9) and the Angular folders in `stamp`/`verify`. Documented in `docs/targets/angular.md`. The
  package lockfile is written on Linux (a macOS lockfile lacks nested `@emnapi/*` entries and fails `npm ci` in CI).
- Phase 1, session D1: tokens for FND-10 Z-index (`layer.*`), FND-11 Breakpoints (`breakpoint.*`, window size classes
  compact to extraLarge), FND-12 Layout grid (`layout.<class>.columns / margin / gutter`, `layout.container.*`) and FND-14
  Density (`density.mode`; control sizes by density already existed), plus `typography.prose.*` and `size.measure.prose`.
- Specs and implementations on React, SwiftUI, Compose and React Native: PRI-05 Center, PRI-06 Spacer, TYP-03 Paragraph,
  TYP-06 Code and TYP-07 Kbd.
- Specs for BHV-12 LiveAnnouncer, BHV-22 Clipboard and BHV-23 MediaQuery. They are implemented with their first
  components (CopyButton, Toast, AppShell), which verify them.

### Fixed

- Angular harness: a model whose spec payload key differs from the prop (`selectedKeys` → `{ keys }`) is found by the
  output name without `Change`; `mount` resets the sequential focus navigation starting point (the intermittent failure
  of SYS-01 `switch-keeps-focus` when a previous test's focused layer was removed on the shared page).
- Angular harness: a `model()` output is subscribed through the model signal (the instance has no `<prop>Change` property).
- Compose, SwiftUI and React Native mapped a typography token to the first family in its list. A named font that is not
  installed ("JetBrains Mono") fell back to the proportional system font, so code text was not monospaced. All three now
  take the first available named font, otherwise the first generic name (monospace, serif, sans). React Native uses a
  named font only after `registerFonts`.
- SwiftUI: system fonts from typography tokens now scale with Dynamic Type (body font metrics); named fonts scale relative
  to body.
- React: Portal takes its z-index from the new layer tokens (`--mf-layer-*`), and Popover uses the `popover` layer, which
  sits above `modal`, so a Popover opened inside a Dialog is no longer hidden behind it.

### Removed

- SYS-07 IconProvider from the catalog (322 items): a project's icon artwork goes through the `iconArtwork` adapter of
  Icon, plugged in with the other adapters in one place.

## [0.2.0] - 2026-12-13
- Both READMEs call Morphical an open source **AI UI specification** and link to its definition, the website, the
  library overview and the glossary on morphical.io.
- `CLAUDE.md` keeps only what contributors need (layout, commands, rules); the maintainer's working notes moved to a
  gitignored `CLAUDE.local.md`, which Claude Code loads automatically. Contact e-mail `developer@morphical.io` in
  `package.json` and the plugin manifests.

### Removed

- `.claude/` (the maintainer's local Claude Code settings and development hooks) is no longer tracked and is gitignored.

### Added

- **React Native target:** platform profile `core/platforms/react-native.yaml` (new platform family
  `mobile`), generator `tools/generate/react-native.mjs` (tokens, lucide icons, contracts with resolved part styles,
  Jest conformance tests), hand-written `runtime.ts` and harness (React Native Testing Library in Node), package
  `packages/react-native` with all 34 MVP components and the behaviors BHV-02, BHV-04, BHV-05, BHV-09 and BHV-10
  (113 scenarios run, 53 untestable without a device: keyboard, focus, typing, layout). Overlays are transparent
  Modal layers with a backdrop that receives outside touches. `npm run test:react-native`, CI job,
  `project.mjs --target react-native`, document `docs/targets/react-native.md`. CI installs the package with npm 11:
  npm 10 (Node 22) rejects its lockfile on Linux.
- Skill `morphical-react-native`: writing React Native components against the contract, stamping and verification,
  and what the Node tests cannot see. The guide skill, `docs/guide.md` and both READMEs list it.
- The docs data (`tools/docs-data.mjs`) carries the React Native conformance results.
- GitHub Sponsors: `.github/FUNDING.yml` (Sponsor button on the repository) and a Support section in both READMEs.
- **CI on GitHub Actions** (`.github/workflows/check.yml`): `npm run check` and the React conformance tests on every push
  to main, every `v*` tag and every pull request.

## [0.1.0] - 2026-12-11

First public release. It collects everything below up to the public release; the dated sections that follow are the
private history before it.

### Added

- **Versioning and releases:** rules and the release checklist in `CONTRIBUTING.md`, the changelog sorted by version,
  and the install pinned to a release tag in the docs (`github:oskarkalas/morphical#v0.1.0`).

### Changed

- `docs/cli.md`: command sections have short headings (the command name) with the usage in a code block below.
- README (both languages) and the GitHub description open with the main purpose: Morphical is the source of truth
  that an AI coding agent connects to when it builds UI components.
- Skill `morphical`: the trigger examples in its description are English, with a note that requests in other languages
  apply too.

### Added

- **`docs/cli.md`:** installing the CLI (npm, npx, a checkout for projects without Node), a quick start, what export
  puts in the project, every command with its options, everyday tasks, CI and use with AI tools. Linked from both
  READMEs and the guide, and published on the website as /docs/cli (synced from this file).
- **Public release:** the repository history is squashed into one initial commit (the private history held work notes and
  early commit messages in Czech and a private Figma file key); the content is unchanged.
- **Installable CLI (`morphical` 0.1.0):** `package.json` is now a package (`bin`, `files`, metadata; reference
  implementations stay out, only the runtime and scaffold files `generate` copies ship). `npm i -D github:oskarkalas/morphical`
  then `npx morphical <command>`: `catalog` (new: the catalog with spec availability and ● for what the project has),
  `export`, `check`, `generate`, `stamp`, `verify`, `upgrade`, `tokens`. The project folder defaults to the current
  folder; flag parsing no longer mistakes an ID for the project. `export` records `source` (package, commit or version,
  path, repository) in `manifest.json` and writes a Morphical block (between markers, nothing else touched) into the
  project's `AGENTS.md` and `CLAUDE.md`, so AI tools find the manifests and look in the catalog before writing their own
  component (`--no-agents` skips it). Exporting a catalog item without a spec explains how to write it as an own
  manifest. Icon data vendored to `core/icons/lucide.json` (`npm run icons:vendor`, ISC license kept). Verified by
  packing (124 files, 458 kB) and installing into a scratch app: catalog, export, check, generate for React, SwiftUI and
  Compose, stamp, verify, upgrade. Guide, skill `morphical`, both READMEs and the README written into projects use `npx morphical`.

- **Scenarios for review-only invariants (D11):** seven new scenarios (OVL-07 `alert-press-outside`, TYP-02
  `size-keeps-level`, FRM-02 `part-order`, FRM-04 `icon-hidden`, PRI-10 `no-padding`, TYP-05 `underlined`) and a
  narrowed TYP-04 invariant; 144 invariants, 17 left to review (listed in `docs/review-mvp.md` §4). OVL-07 spec: the
  CloseButton is absent for the alert variant (`presentWhen`), the BHV-05 entry documents that the alert variant ignores
  a press outside, and the old `alert-variant` invariant was split (safe focus stays review). Patch versions bumped.
  React 167/167, SwiftUI 142 XCUITests (48 skipped, 0 failures), Compose 167 (2 N/A, 0 failures).

- **Guardrails for all MVP specs (D11):** the remaining 32 components and 11 behaviors got `rationale`, `mustNot` and
  `change: fixed` on the entries their contract depends on; components got `invariants` with `covers` on existing
  scenarios (no scenario steps changed), behaviors keep their `rules` as invariants. In total 142 component invariants
  (120 verified by scenarios, 22 by review), 80 behavior rules, 172 prohibitions, 68 fixed entries. Minor version bump
  of every spec; all implementations re-stamped after review, no code change; React 161/161, SwiftUI 139 (0 failures),
  Compose green. Invariants that existing scenarios verify only partly are marked review and listed in
  `docs/review-mvp.md` (section 4), including a spec gap in the OVL-07 alert variant.

- **Guardrails in the manifest (D11, schema 0.3):** `invariants` (each verified by a scenario through `covers`, otherwise
  a validator error), `mustNot` prohibitions, `rationale` (spec, invariants, props, events, states, parts) and change rules
  `change: fixed | extendable | overridable` on props, events, states and parts. `deviations` (path and reason) record a
  deliberate departure in a project copy; the core validator rejects them. Shown on ACT-01 Button 0.2.0 (five invariants,
  five prohibitions, fixed `label`, `onPress`, `loading`, `disabled`) and ACT-09 CloseButton 0.2.0 (three invariants,
  three prohibitions). `docs/component-spec.md` (Guardrails), `docs/generation-flow.md` (D11–D13).
- **Generated code as build output (D12):** every LLM file header carries an output hash next to the input hash
  (`inputs:… output:…`), `stamp` writes both and the lockfile `morphical.lock.json` (ID, version, hashes, model, skill or
  prompt, date, generator commit; `--model`, `--via`). New `npm run verify` (part of `npm run check`) and
  `project.mjs verify <project>` fail on a file edited after stamping, unstamped, missing from the lockfile or stale.
  All 230 reference files stamped and recorded as `reference implementation (pre-D12)`.
- **Project tools for the guardrails and upgrades (D11, D13):** `export` keeps snapshots of adopted manifests in
  `morphical/origin/` (filled in for older exports while the core has the same file). `check` compares every modified
  manifest with its snapshot (fixed entries unchanged, extendable ones only extended, invariants, their scenarios,
  `mustNot` and `a11y` only extended, otherwise a deviation with a reason), checks invariant coverage, reports the
  interface hash (`--json`) and lists adapters in use. New `upgrade <project> [--apply] [--accept ID…]`: updates
  unchanged manifests, writes proposals for modified ones to `morphical/upgrade/`, never merges silently.
  Tried on a scratch project: extension accepted, a changed fixed prop, a removed invariant and a removed prohibition
  rejected, a deviation accepted; a hand edit and a stale file caught by `verify`; upgrade fast-forward, proposal and accept.
- **Adapters (D13):** named extension points with a typed interface in the manifest (`params`, `returns`, `fallback`);
  a project copy points to its own implementation (`implementations`), which `check` requires outside generated files.

### Changed

- **Input hash over dependency interfaces (D12):** the hash covers the component's own manifest and the interface of each
  direct dependency (`interfaceOf` in `tools/generate/lib.mjs`: props, events, parts, states, role, adapters,
  invariants), not the full dependency specs recursively. A change inside a dependency (look, scenarios, descriptions)
  makes only the dependency stale: a Spinner summary change now marks FBK-08 only, a new Spinner prop FBK-08 and ACT-01.
  New `dependentsOf` for the impact set. All implementations re-stamped after review (no code change).
- **specVersion 0.3** in all 57 specs and both schemas (backward compatible additions only). D3 now says how it is enforced.
  The open question on `extensions/overrides` and core upgrades is closed by D11 and D13. Guide steps 6 to 8, the
  `morphical` and platform skills (guardrails, patch regeneration, `--model`/`--via`, `verify`, `upgrade`),
  `morphical-new-target`, `docs/targets.md` (input and output hash, lockfile, verify, upgrade, Angular as the next
  target), both READMEs and the README written into projects updated.

### Verified

- After the changes: `npm run check` clean (verify 230 files OK), React 161/161, SwiftUI 139 XCUITests (47 skipped,
  0 failures), Compose `testDebugUnitTest` green.

- **`tools/docs-data.mjs` (`npm run docs:data`):** one JSON for the documentation website with the catalog (sections
  and items), every spec (components and behaviors, full content plus dependents) and the conformance results per
  target (React, SwiftUI, Compose; Figma library coverage). Output `build/docs/morphical-docs.json`.
- **Accent color in the seed** (`color.accent`, seed schema): a second brand color, primary when no value is set. New palette
  `color.palette.accent.*` and intent `color.intent.accent.*` (341 tokens instead of 310, 93 contrast checks instead of 81).
  The default brand keeps all other values unchanged; React 161/161, Compose and the Swift type check passed, Figma
  updated through `tokens.js` (see Verified). On GardenHut: the lime `#C7E37A` lands exactly on step 200
  of the palette, the solid intent background is olive `#647A00` for contrast. MVP components do not offer the intent yet.
  `docs/tokens.md` and the guide (image → seed table) updated.
- **Guide skills (D10)** in `skills/` (`SKILL.md` format, in English): `morphical` (two opening questions and the guide
  steps with confirmation points), `morphical-react`, `morphical-swiftui`, `morphical-compose` (writing and changing components,
  verification by tests, based on `docs/targets/<platform>.md`) and `morphical-new-target` (a new platform or stack).
- **Claude Code plugin and marketplace** (`.claude-plugin/plugin.json`, `marketplace.json`, icon): the whole
  repository is a plugin, so the skills have the tools available. The hook `hooks/check-manifest.mjs` runs
  `project.mjs check` after a manifest, seed or profile in `<project>/morphical/` changes; it returns the result to the agent
  and asks it to fix any error. `claude plugin validate .` passed (only the warning that `CLAUDE.md` is not loaded from
  a plugin remains). Described in `docs/guide.md` (Skills in this repository), a section in both READMEs, layout in `CLAUDE.md`.
- **Generation from the local set for SwiftUI and Compose too:** `project.mjs generate|stamp --target swiftui|compose`.
  The `swiftui.mjs` and `compose.mjs` generators read paths from `CTX` like React (core output unchanged, compared).
  The `TARGETS` table in `project.mjs`: package configuration (`package.json` and Vitest, `Package.swift` and the Xcode project,
  Gradle) is copied only on the first run and then belongs to the project, runtime support and the harness every time. Verified
  in a project with all three targets: 34/34 current on each, SwiftUI and Compose output identical to core, React tests 161/161,
  Compose 161 (2 N/A), SwiftUI 139 XCUITests (47 skipped) with no failures after a retry. "In a project" sections
  in `docs/targets/swiftui.md` and `compose.md`, guide steps 7 and 8, README and `CLAUDE.md` updated.
- **Generation from the project's local set (D9), React for now:** `project.mjs generate <project> --target react --into
  <folder>` runs the check, derives tokens from the project's seed and generates tokens (CSS), component CSS and contracts,
  conformance tests, the index, `runtime.ts` and the harness into a package in the project; it reports current, stale and missing
  implementations (`--strict` = error). `project.mjs stamp <project> [--reviewed ID…]` fills in the hash from the local set.
  Verified end to end: export of the whole set + reference implementations → 34 current, typecheck and 161/161 tests in Chromium;
  a change to the PRI-12 manifest in the project marked 12 components as stale, `stamp --reviewed` cleared them.
- `tools/generate/lib.mjs`: `CTX` and `configure()`, where the generator reads from (manifests, profiles, tokens, contract version)
  and where it writes. Defaults = core, core output is unchanged (verified by comparing all targets).
  `tools/generate/stamp.mjs` exports `stamp(dirs, reviewed)`.
- **Guide `docs/guide.md`:** a step-by-step process from any input (image, Figma, conversation, catalog)
  through the seed and local manifests to components in the project. An "image → seed" table, questions for the brand and for
  a custom component, changes per D9, confirmation points, support status of each step and an overview of gaps in the tools
  (generation from the local set, checking internal references in the project, token preview, mapping from Figma).
- **Decision D10: a guide, not a dependency** (`docs/generation-flow.md`). An AI skill or plugin is optional,
  the process is in `guide.md` and the logic in the tools. Links in both READMEs (step 0 of the process, documentation) and `CLAUDE.md`.
- **`tools/project.mjs` (`npm run project`): manifests in the project (D9).** `export --to <project> [--target …] [ID…]`
  copies into `<project>/morphical/` the component manifests with their dependencies, schemas, platform profiles, token
  recipes, the seed, a `README.md` with rules for AI tools and a `manifest.json` with provenance (ID, version, hash, commit).
  It never overwrites existing files, a repeated export only adds. `check <project>` verifies the local set (schema,
  file name, dependencies, cycles, layers), shows adopted, modified and own manifests and the input hash of each
  component. The project's own components use numbers 90–99. Described in `docs/targets.md`, linked from `generation-flow.md`,
  README and `CLAUDE.md`.
- `tools/generate/lib.mjs`: `hashInputs(specs, id, contractVersion)`, input hash computation over any set of specs
  (used by `inputHash` and the project check).
- **Decision D9: manifests in the project** (`docs/generation-flow.md`). Generation also carries the manifests of components
  and their dependencies into the project. From then on the local copy is the source of truth for the project and its AI
  tools: project-specific changes go into the local manifest first, then into the code and tests, the dependency graph is held
  by the local set. The original manifest in core is not consulted again, provenance (ID, version, hash) is recorded for information only.
  Reflected in D3, the open questions (folder structure in the project, optional manual adoption of core changes instead of
  `extensions/overrides`), `docs/targets.md` (input hash over the local set), both READMEs and `CLAUDE.md`.
- **Apache 2.0 license** (`LICENSE`) and `NOTICE`: the Morphical name and logo are not part of the license (section 6).
- **`README.md` in English** for the open source release. The Czech version moved to `README.cs.md`,
  both link to each other and now have sections on contributing and the license.
- **`CONTRIBUTING.md`** (in English): project status (0.x, specs in `draft`), language (issues and PRs in English or Czech),
  what helps most, how to make a change and the DCO sign-off (`git commit -s`) instead of a CLA.
- `CLAUDE.md`: layout extended with `README.cs.md`, `CONTRIBUTING.md`, `LICENSE` and `NOTICE`; `package.json` with `"license": "Apache-2.0"`.
- `TODO.md`: tasks for releasing the project as open source (license, English README, CONTRIBUTING, demo, switching the repo).
- `TODO.md`: result of the repository check before release (no secrets in files or history) and open
  decisions (author's email in the commit history, Figma file key, internal notes in `CLAUDE.md`).
  The email stays in history, later commits will use a Morphical email.
- **Website: dark mode.** Follows the system setting, a toggle in the header (moon/sun) stores the choice in
  `localStorage` and applies it before the first render. Colors are tokens on `:root` (light by default, dark through
  `prefers-color-scheme` and `data-theme`). In dark mode the logo is white and the butterfly and the hero heading shift
  into lighter shades. Smaller header spacing on mobile, buttons do not wrap. Described in `docs/site.md`.

### Fixed

- **Compose Dialog** ignored the alert variant: it closed on a scrim press and showed the close button. **Compose
  ErrorMessage** exposed its decorative icon to accessibility services. Both found by the new scenarios and fixed as
  patches of the LLM files (`stamp --reviewed`, `via: morphical-compose (patch)`).

- **Modes from the seed in a project:** `project.mjs generate` always generated light, dark and highContrast, and with a seed
  `modes: [light, dark]` it failed on a missing `highContrast.json` (found by a trial session with the plugin). `MODES`
  in `tools/generate/lib.mjs` is now a live binding set through `configure({ modes })`, the project takes it from the seed
  (light required). Core unchanged. Guide: without highContrast, modify the local SYS-01 manifest.
- **Guide, grays:** `{ chroma }` tints the grays with the hue of the primary color; grays with a different hue (warm next to petrol)
  are given as hex. The "image → seed" table and the conversation question now say so.
- **Heading font (`typography.fontFamily.display`) was not applied:** the seed had the key, the recipe did not use it
  and headings took `family.sans` (found by the session with the GardenHut image, Lora for headings). New token
  `typography.family.display` (without `display` = `sans`), `typography.heading.*` reference it. The default brand keeps
  its values (310 tokens instead of 309). React 161/161, Compose and the Swift type check passed. Figma updated
  through `tokens.js` (see Verified). `docs/tokens.md`: accent color, overriding part of a composite
  token and an intermediate shape step as open questions; the guide mentions them for images.

### Verified

- **Figma after the new tokens:** `tokens.js` run unchanged in the library file created 32 variables (accent palette
  and intent, `typography/family/display`), 335 in total. Groups 1–5 were not rebuilt (neither specs nor builders
  changed): 5 sections, 23 component sets, 11,540 variable bindings, 0 broken. `docs/targets/figma.md`: a change only
  in tokens needs only `tokens.js`.
- **Plugin for real:** a Claude Code session with `--plugin-dir` in an empty project (input: conversation, React, ACT-01).
  The `morphical` skill loaded on its own, ran export, seed, tokens, `generate`, then `morphical-react` wrote 4 components
  and 2 fixtures, `stamp`, 21/21 tests in Chromium (40 steps, 2.5 min). The session's findings are fixed above.
- **Plugin with an image as input** (GardenHut UI sample, React, ACT-01, SEL-01, DAT-06): a seed with a rationale for every
  value (primary `#2E6B2E`, green-tinted grays as hex, cream background and text through `overrides`, Inter, scale 1.25),
  contrast 81/81, 12 manifests, 10 components, 48/48 tests (28 steps, 2.5 min). After the heading font fix the headings use
  Lora and the tests pass 48/48 again.

### Changed

- `CLAUDE.md`: the Figma test file key is gone (it is the author's private test instance, not part of the
  repository); the note says the file still has Czech page and section names.
- **Repository translated to English** (specs, schemas, profiles, recipes, catalog, docs, tool messages, code comments,
  sample UI strings, changelog). Czech remains only in `README.cs.md`. Commit messages are in English from now on.
  Sample keys in Select and Listbox scenarios and fixtures renamed too (`apple`, `banana`, `lemon`, `date`,
  `optApple`…). Tool output is English (`implementations 34 current…`, `ready for ☑`); `project.mjs check` reports
  manifests as `adopted`, `modified` or `own`; the reverse import from Figma uses the marker `(layer)` and the values
  `yes`/`missing` (re-capture older `build/figma-import/*.json`). The Figma page is `Components` with sections
  Foundation, Actions, Forms, Navigation and data, Feedback and overlays. All 230 LLM files restamped after review
  (`stamp --reviewed`, prose-only changes); scenario results unchanged: React 161/161, SwiftUI 80 full,
  12 partial, 60 N/A, 7 untestable, Compose 145 full, 14 partial, 2 N/A, 0 debt everywhere.
- **`docs/targets.md` split by platform.** The shared base stays in `targets.md` (D1 template × LLM, input
  hash, manifests in the project, profiles and conformance results, status) with a new Platforms section. The process for each
  target is in `docs/targets/react.md`, `swiftui.md`, `compose.md` and `figma.md` (tokens in the platform format,
  contract, behavior, tests, harness). Each document is the source for a platform skill (D10). Compose and SwiftUI pitfalls
  moved from `CLAUDE.md` into the Pitfalls sections of the platform documents. The outdated intro ("Compose is a vertical slice so far")
  fixed. Links in docs, README, `CLAUDE.md` and `tools/test-compose.mjs` updated.
- `tools/derive-tokens.mjs`: paths in `--seed`, `--recipes`, `--specs`, `--out` are relative to the current folder
  (previously to the repository root), so tokens can be derived from a project too. Defaults do not change.
- **Component catalog renamed from `TODO.md` to `CATALOG.md`** (heading "Component catalog"). The validator
  reads it as the default catalog (`--catalog CATALOG.md`), references in README, CONTRIBUTING, `CLAUDE.md`, `docs/`,
  the component schema and the changelog hook are updated. Tasks outside the catalog (release, promotion) are
  in a private `TODO.md`, which is in `.gitignore` and does not belong in the public repo.
- `CLAUDE.md`, profile `core/platforms/swiftui.yaml`: "user's decision" → "author's decision" (clear
  to outside contributors too).
- Website: the heading "Your design system, generated." in upright type (no italics) and on one line.
- Website: the closing section heading "Your design system, generated." 25% smaller (`clamp(2.25rem, 5.25vw, 4.5rem)`).
- Website: hero moved further from the header (~52 px instead of ~22 px on a MacBook), the butterfly smaller by the same amount.
- Website: hero content 20% larger (heading, lead, buttons, tags), smaller vertical spacing so everything fits on
  a MacBook screen. The heading may extend past the column, so it stays on two lines even on a wide monitor.
- Website: the header with the logo and menu is a full-width bar, always white (dark mode too); content stays
  in a centered column aligned with the page. `theme-color` white only.

### Removed

- The morphical.io website moved to a separate repository `../morphical_web` (`site/`, `tools/serve-site.mjs` → `tools/serve.mjs`,
  `docs/site.md`, the `npm run site` preview). Links in `README.md` and `CLAUDE.md` updated.

## 2026-12-09 (README, Figma from current specs, website hero, `f73ad1c`)

### Added

- `README.md`: what Morphical is, how the flow works (seed → tokens → components, optionally Figma), target status,
  repository layout, commands and the process for using it in a project and for adding a component.

### Changed

- Website: the cards in the Platforms section are centered and the dividers (bars) all have the same height even when a description
  wraps to two lines (shared rows through CSS `subgrid`).
- Website: in the Platforms section each platform has a butterfly in its typical color (React blue, Swift orange, Android
  green, Figma colors). The black and white butterfly below the section removed.
- Figma: library rebuilt in all five groups from the current spec versions (set descriptions match the specs,
  all scenarios passed, part tree check with no findings). `docs/targets.md` and notes in `CLAUDE.md` updated.
- Website: the line "Generate everywhere." uses the same type as the first heading line (upright, weight 500, no italics).
- Website: the whole second heading line "Generate everywhere." is colored with one gradient (previously only "Generate").
- Website: larger hero heading line height (`line-height` 0.98 → 1.1), the lines are no longer so close together.
- Website: new hero heading "One spec to rule them all. *Generate* everywhere." (also in `og:description`).
- Website: slightly larger letter spacing in the hero heading (`-0.04em` → `-0.03em`).
- Website: the hero butterfly no longer moves when the colors change (no hover animation and fixed gradient centers). The word
  "Generate" in the heading is colored with the same colors as the butterfly (shared `@property` colors on `.hero-fold`).
- The description in `package.json` matches the project direction (context maintainer, Compose among the reference targets).

## 2026-12-09 (morphical.io website, spec prose without `aria-*`, `979a97a`, `44ce34b`)

### Changed

- Website: the hero (butterfly and text) fits on the first screen of a MacBook Pro and grows on larger resolutions.
  Fluid font size on `html`, all dimensions in `rem`/`em`, the butterfly takes the height the text leaves. Shorter
  intro paragraph (2 lines). Described in `docs/site.md`.

### Fixed

- Website: the bottom of the butterfly wings was clipped (the crop ended 3 px above the end of the wings). New crop 834 × 467 with the same
  margin on all sides for all variants (hero mask, white, logo, favicon).

### Changed

- Website: the hero butterfly slowly shifts into random shades (CSS mask from `mark-black.png`, animated `@property`
  colors and gradients, shade selection in JS). With reduced motion it stays black. Described in `docs/site.md`.
- Website: the logo in the header and footer is a solid black butterfly without a gradient and without ®, the same silhouette in the favicon.
  The gradient illustration remains only in the hero and the dark section.
- **Spec prose without `aria-*`:** descriptions, accessibility notes, fixture parts and scenario titles of 20 components use
  abstract roles, states and relations in words (for example "the text is the field's description" instead of `aria-describedby`, `tabList` instead of
  `tablist`, alert dialog instead of `alertdialog`). The web mechanism remains only in `platforms.react`. Patch versions:
  ACT-01, ACT-02, DAT-06, DAT-14, FBK-01, FBK-08, FRM-02, FRM-03, FRM-04, FRM-06, NAV-05, OVL-01, OVL-02, OVL-06,
  OVL-07, PRI-14, SEL-05, SEL-08, TYP-02, TYP-04. The code did not change, implementations are reviewed (`stamp --reviewed`).

### Added

- **The morphical.io website** (`site/`): a static landing page in a black and white editorial style (hero with the logo, the flow
  seed → tokens → library → conformance, a manifest sample, platforms, principles, catalog). The logo is a butterfly
  with a transparent background for light and dark surfaces. Described in `docs/site.md`.
- `npm run site` and `tools/serve-site.mjs`: a local static server for previewing the website.
- The validator reports a mention of `aria-*` in general spec prose (outside `platforms`) as an error.

## 2026-12-09 (SwiftUI without debt, MVP ☑, `79711a3`)

### Added

- **SwiftUI without debt:** 80 full, 12 partial, 60 N/A, 7 untestable, 0 debt (33/33 ready for ☑, PRI-13 Slot
  is a modifier on iOS with no scenarios). The whole XCUITest suite passes (139 tests, 47 skipped per the profile).
- The SwiftUI harness translates `visible`: an element in the tree with a frame in the window larger than 1 × 1 point whose snapshot is not
  a single color. XCUITest reports the frame without ancestor clipping, so only the snapshot reveals visually hidden content.
- Profile `swiftui`: `valueNow` → accessibility value (progress in percent, an indeterminate indicator has no percentage).
- SwiftUI inspector: `MorphicalInspect(…, item:)` and `inspect(…, item:)` in contracts. A part repeated for collection items
  is also reported under the item's identifier, so the state of a specific tab or option can be checked (`fixture.<name>`).

### Changed

- **`TODO.md`: all 34 MVP components ☑** (conformance without debt on React, SwiftUI and Compose, Figma for components
  with a visual look). Behaviors and foundations stay ◐ (verified through components). The ☑ legend clarified.
- SwiftUI Tabs: the panel is a container, the panel content keeps its own identifier. Tabs and Listbox report item states.

## 2026-12-09 (Compose: MVP complete, `ba72dd9`)

### Added

- **Compose: the remaining 13 MVP components** (Card, Collapsible, IconButton, CloseButton, FormField, TextField, Alert, Tooltip,
  Tabs, Listbox, Popover, Dialog, Select). Compose has **34/34 components, 161 scenarios (145 full, 14 partial, 2 N/A),
  0 debt, all ready for ☑**.
- Behaviors on Compose: collections and selection (BHV-09, `behaviors/Collection.kt`: `MorphicalItem` and `MorphicalPanel` registry,
  `morphicalSelect`, roving focus `MorphicalRoving`, typeahead) and field context (FRM-02, `behaviors/Field.kt`:
  `LocalMorphicalField`, `Modifier.morphicalField()`).
- `LocalMorphicalTrigger` (`Support.kt`): the trigger modifier in a slot (Popover, Select), used by Pressable
  and `FixtureAction`. `MorphicalAnchoredPosition`: popup position next to the trigger with flipping and shifting into the window.
- The Compose harness translates `announced` (live region), `geometry` (on-screen rectangles across windows), `resize`
  (display size), `type` character by character, and state and style on scene parts (`fixture.<name>`).
- Platform profile: optional `conventions.pressFocus` (schema `platform.schema.json`). On Android, focus on
  the pressed element, and its return after closing, is N/A (touch mode). The rule is in `buildScenario` (`tools/generate/lib.mjs`).

### Changed

- The Compose harness emulates Android windows: keys go to the topmost focusable window (popup, dialog), a press outside
  a popup sends `ACTION_OUTSIDE`, touch mode applies in all windows, a press targets the uncovered part of the element.
  `setProps` immediately announces the state write (`Snapshot.sendApplyNotifications`).
- Compose generator: `inspect(…, tag)` gives a part its own test tag and a `MorphicalPartKey` key, the harness looks up both.
- Presence (Compose) attaches content in the same composition as `present`, not later in an effect.

### Removed

- The helper script `tools/_dump.mjs` (dumping generated tests while debugging).

## 2026-12-09 (Compose: layers 0 to 2, `408affa`)

### Added

- **Compose: 17 more components** (layers 0 to 2: Box, Stack, Inline, Surface, Text, ThemeProvider, Slot,
  VisuallyHidden, Divider, Heading, Label, HelperText, ErrorMessage, Link, Checkbox, Transition, Overlay) and the
  Presence behavior (BHV-10). Compose 21/34 components, 74 full, 4 partial, 1 N/A, all ready for ☑.
- `Support.kt`: shared style and layout (`morphicalStyle`, `MorphicalProvide`, `MorphicalFlex`, `MorphicalPlainText`),
  linking a label to a field (`LocalMorphicalFields`, `morphicalFieldId`).
- Compose harness: name from content, `FixtureAction` and `FixtureText` for fixtures.

### Changed

- The Compose harness imitates an Android window: touch mode (a press turns it on, a key turns it off, a navigation key that
  thereby focuses the first element is consumed), a manual animation clock (`wait`), Robolectric native graphics. Visibility
  is visual, independent of hiding from TalkBack. Pressable has a `keys` parameter (Link activates only on Enter, Checkbox on Space).
- The previous batch (Compose generator and vertical slice) is in commit `3054c06`.

## 2026-12-09 (Android, phase 2)

### Added

- **Compose (Android) reference target** – a vertical slice of PRI-12 Pressable, PRI-15 Icon, FBK-08 Spinner, ACT-01 Button,
  21/21 scenarios (20 full, 1 partial: Android has no `busy`), 4/4 ready for ☑. Gradle project `packages/compose`
  (Android library `:morphical`, compileSdk 37.1, Compose BOM 2026.12, no Material) with a wrapper.
- Generator `tools/generate/compose.mjs`: tokens in Kotlin (the `MorphicalTokens` interface and an object per mode,
  because of the JVM limit of 255 parameters), lucide icons as `ImageVector` (`MorphicalIcons`), contracts for all 34 components
  (`Morphical<Name>Contract`), conformance tests (Compose UI test on the JVM through Robolectric) and `build/conformance/compose.json`.
- Runtime support `Support.kt` (composite token types, `MorphicalPartStyle`, `LocalMorphicalTokens`,
  `LocalMorphicalContentColor`, an inspector through custom semantics keys) and the harness `conformance/Harness.kt`.
- `npm run test:compose` (`tools/test-compose.mjs`): generation with `--strict` and `./gradlew :morphical:testDebugUnitTest`,
  finds the JDK and Android SDK on its own.
- A shared icon set `tools/generate/icons.mjs` (lucide, used by Figma and Compose).

### Changed

- The `compose` profile is a reference profile: it promises only translations the harness verifies (for example `progressBar` → `ProgressBarRangeInfo`,
  `hidden` → `HideFromAccessibility`), concepts Android does not have (`busy`, `required`, `level`, `group`, …) are N/A with a reason.
- PRI-12, PRI-15, FBK-08 and ACT-01 0.1.1: `platforms.compose` hints (ACT-01 `unsupportedProps: [type]`). Implementations
  on the other targets restamped after review (`stamp --reviewed`, a change with no impact on code), React 161/161.
- `stamp` and stale implementation reports cover Compose too. `docs/targets.md`: Compose section, tokens in Kotlin,
  Compose column in the status table.
- The previous batch (agnostic core, phase 1) is in commit `fa3c3aa`.

## 2026-12-09 (agnostic core, phase 1)

### Added

- **Platform profiles (D8):** `core/platforms/<id>.yaml` with the schema `platform.schema.json` and the list of capabilities
  `_capabilities.yaml`. Profiles `react` (web), `swiftui` (ios), `figma` (design) and a draft `compose` (android, no generator).
  A profile carries the platform capabilities, test tool limits and the translation of abstract roles and states.
- **Conformance results per D8:** full, partial, debt, N/A, untestable, untranslated (`buildScenario` in
  `tools/generate/lib.mjs`, shared by targets). `npm run generate` reports counts and components ready for ☑,
  details in `build/conformance/<target>.json`. React 161 full (34/34 ready), SwiftUI 75 full, 10 partial,
  7 debt, 60 N/A, 7 untestable (27/33 ready; debt: `visible`, fixture part state, `valueNow`).
- Validator: profiles against the schema, known capabilities, translation only of words from the vocabulary, debt of reference profiles as
  a warning; `platforms` and `platforms.exclude` keys must be existing profiles.

### Changed

- **Abstract accessibility semantics** (`specVersion` 0.2, `CONTRACT_VERSION` 0.3.0): `a11y.role` and `expect: role`
  from the `a11yRole` vocabulary (instead of WAI-ARIA roles, for example `textField`, `tabList`, `none`), `a11y.attributes` and
  `expect: attribute` from the `a11yState` vocabulary (instead of `aria-*`, for example `expanded`, `selected`). All 45 specs converted
  (a structural check that only these fields changed), implementations restamped after review (React 161/161, SwiftUI tests).
- **Platform registry:** `platforms` in specs and scenario exclusions take keys from `core/platforms` instead of a fixed enum
  react/swiftui/figma. The React and SwiftUI generators translate roles and states through the profile, hardcoded exclusions (keyboard,
  pointer, `ROLE`, `ATTRIBUTES`) are gone. The SwiftUI harness takes abstract state names.
- `docs/targets.md` (new section Platform profiles and conformance results, status table from `build/conformance`),
  `docs/component-spec.md` (Accessibility semantics), D8 in `docs/generation-flow.md`.

- **Project direction** (`docs/generation-flow.md`): Morphical is a context maintainer (D6), the project generates the components,
  React, SwiftUI and Figma are reference targets. The output can be any platform with this kind of interface.
  Revised decisions D1 (the project generates) and D4 (seed from a UI sample too), new D7 (Figma optional) and D8 (platform
  profiles, an N/A scenario = passed, an untranslated one blocks ☑). Process B is the context build, ☑ defined per D8.
- The previous batch (reverse import from Figma) is in commit `04ef29a`, the project direction (D6–D8) in `9464e92`.

## 2026-12-09

### Added

- **Reverse import from Figma (role 3):** comparison scripts `build/figma/import/tokens.js` and `import/<group>.js` (read only).
  Components are compared against a virtual build from the current spec (`mfImport`, `mfReadFull` with raw values),
  tokens against token values. `npm run figma:import` writes a review diff from the results (`build/figma-import/review.md`),
  `--apply` writes approved token changes into `overrides` in `brand/seed.yaml`. Verified on groups 2 and 5 and on tokens:
  test edits (a variable, detached padding, a different color, a new layer) were found, no false differences.
- **Part tree** (`2324e96`): optional `anatomy.<part>.parent` (parent, root by default, `none` = outside root). The validator checks existence,
  a root without a parent and cycles. The React contract exports `<name>Parents`, every test checks nesting in the DOM (`h.structure()`),
  Figma `mfStructure` in variant layers. `CONTRACT_VERSION` 0.2.0, all implementations restamped after review.
- **Tokens** `size.arrow.sm/md.width/height` (overlay arrow, triangle), `size.tooltip.maxWidth` (320 px),
  `motion.distance.sm` (8 px). 309 tokens in total.
- **Property `distance`** in the schema (`partStyle`): the movement distance of a transition. React `--mf-motion-distance`,
  SwiftUI `MorphicalPartStyle.distance`.
- `npm run stamp -- --reviewed ID…`: restamping an implementation that a dependency or contract change does not affect (after review).
- Figma: helper `h.arrow` (a triangle from a polygon, placed after rotation by `absoluteBoundingBox`).
- `docs/review-mvp.md` (`b2482d0`): findings from generating on three targets for spec review (dimensions without a token, anatomy without hierarchy,
  Surface `padding` in Figma, fields in Figma without FormField, uncovered SwiftUI scenarios).
- `docs/component-spec.md`: the Part group convention (a column or row of parts is its own part with `direction`, `gap`, `align`).
- **Figma target** (`39b6f5c`, `tools/generate/figma.mjs`): `npm run generate` writes into `build/figma/` a token script (Primitives variables,
  Theme with three modes, Dimension, text styles and shadows) and five library section scripts for the Plugin API. It reports stale
  and missing builders by input hash. A script over 50,000 characters is an error.
- **Figma runtime layer** `packages/figma/runtime.js`: variants from axes and states, style from `visual`, mapping properties to
  bound variables and styles, component properties (TEXT, BOOLEAN, INSTANCE_SWAP), `_Slot` slots, lucide icons
  and the scenario check `mfVerify` (reading bindings back as tokens).
- **Figma builders** `packages/figma/components/` for 24 components with their own look. Library in the file "morphical UI":
  28 scenarios passed, 1 skipped (PRI-10 `padding`), DAT-14 without scenarios.
- `docs/targets.md`: Figma section (scripts and their order, template and LLM, mapping, check, Figma quirks) and a Figma column
  in the status table.
- **SwiftUI components, overlays:** ACT-02 IconButton, ACT-09 CloseButton, FBK-01 Alert (announcement through
  AccessibilityNotification), OVL-02 Tooltip (`.help`), OVL-01 Popover (`.popover`), OVL-07 Dialog (`.sheet`), SEL-05 Select
  (`Menu` + `Picker`) (`e00dee0`). **SwiftUI has all 34 MVP components:** 75 scenarios full, 17 partial, 47 skipped, 0 errors.
- **SwiftUI components** (`cd041d3`): FRM-02 FormField, FRM-06 TextField, NAV-05 Tabs, SEL-08 Listbox and the collection behavior (BHV-09,
  `morphicalItem`, `morphicalPanel`, `morphicalSelect`) and field context (`morphicalField`). 27/34 components in total,
  60 scenarios full, 13 partial, 37 skipped, 0 errors.
- **SwiftUI generator:** a scenario with an unsupported prop in `given` or `setProps` is skipped with a reason. The role `tablist`
  is a note (SwiftUI has no tabBar container). `MorphicalLength.points` in the runtime layer.
- **SwiftUI components** (`5e6ec51`): TYP-05 Link, FRM-03 HelperText, FRM-04 ErrorMessage, SEL-01 Checkbox (Toggle for VoiceOver,
  mixed state "partially"), PRI-17 Transition, OVL-06 Overlay, DAT-14 Collapsible, DAT-06 Card and the BHV-10 Presence behavior
  (`Sources/Morphical/Behaviors/`). 23/34 components in total, 48 scenarios full, 8 partial, 26 skipped, 0 errors.
- **SwiftUI harness:** `aria-checked` as a toggle value, `fixturePart` (fixture presence through the inspector),
  `setProps` confirmation by a revision from the host.
- **SwiftUI components, primitives layer** (`7df8f6b`): PRI-01 Box, PRI-02 Stack, PRI-03 Inline, PRI-07 Divider, PRI-10 Surface,
  PRI-14 VisuallyHidden, TYP-01 Text, TYP-02 Heading, TYP-04 Label, SYS-01 ThemeProvider, PRI-13 Slot as the modifier
  `morphicalSlot(onPress:)`. 15 components in total, 30 scenarios full, 4 partial, 17 skipped, 0 errors.
- **SwiftUI runtime layer:** `morphicalStyle(_:)` (applying `MorphicalPartStyle`), `MorphicalFlexLayout` (a flexbox counterpart),
  `morphicalContainer()`, `MorphicalLabelPair` (accessibilityLabeledPair).
- **SwiftUI target** (`tools/generate/swiftui.mjs`): a `Morphical<Name>Contract.swift` contract for each component (props as
  Decodable with defaults, slots, events, states with suppression, style from `visual` with token paths), a host registry
  and conformance scenarios as XCUITest. The contracts of all 34 components compile.
- **Conformance project** `packages/swiftui/Conformance/`: the Host app (props from a file, event log, inspector),
  XCUITest harness, `npm run test:swift` (latest iOS simulator). Keyboard and pointer steps are skipped with a reason.
- **SwiftUI runtime layer** (`Support.swift`): `MorphicalPartStyle`, `MorphicalLength`, `MorphicalPointerType`, the inspector
  and the `MorphicalInspect` modifier, tokens in the environment (`morphicalTokens`).
- **SwiftUI components:** PRI-12 Pressable, PRI-15 Icon (mapped to SF Symbols), FBK-08 Spinner, ACT-01 Button
  (8 scenarios full, 1 partial, 12 skipped) (`0e2698a`).
- `docs/targets.md`: SwiftUI section (contract, host, translation of steps and expectations, status).
- **`packages/react`, overlay batch:** OVL-02 Tooltip, ACT-02 IconButton, ACT-09 CloseButton, FBK-01 Alert, OVL-01 Popover,
  OVL-07 Dialog, SEL-05 Select (42 scenarios). React has all 34 MVP components, 161/161 scenarios (`02a8a30`).
- **Overlay hooks** `src/behaviors/`: `Portal` (BHV-03), `usePositioning` (BHV-04), `useDismissableLayer` (BHV-05),
  `useFocusScope` (BHV-06), `useScrollLock` (BHV-11).
- **Harness and generator:** translation of the `resize` and `scroll` steps and the `geometry` and `announced` expectations. The root and fixture parts
  are also looked up in a portal, a mouse `press` targets the point where the target is on top.
- **Generator:** a part composing a component in a portal (dependency on BHV-03 or BHV-04) has the selector `.mf-<Composed>.mf-<Name>__<part>`.
- `docs/targets.md`: overlay behavior, new steps and expectations, component status.

### Changed

- **Specs with `parent`:** ACT-02 0.1.1, DAT-14 0.1.1, FBK-01 0.2.1, FRM-06 0.1.1, NAV-05 0.1.3, OVL-01 0.1.2, OVL-02 0.1.2,
  OVL-07 0.2.1, SEL-01 0.2.1, SEL-05 0.1.1, SEL-08 0.1.3.
- **OVL-02 Tooltip 0.1.2, OVL-01 Popover 0.1.2:** arrow and maximum width from tokens (previously px in CSS, a rotated square in Figma).
  Popover in React has an arrow for the start/end sides too.
- **PRI-17 Transition 0.1.1:** the slide effect offset from the `motion.distance.sm` token (previously 0.5 rem and 8 pt hardcoded).
- **PRI-10 Surface 0.1.1:** `padding` in `figma.unsupportedProps`, the `padding` scenario excluded from Figma (Figma 28/28 scenarios).
- `docs/review-mvp.md`: resolved items (dimensions without a token, anatomy hierarchy, Surface in Figma) moved to Fixed.
- **FBK-01 Alert 0.2.0** (`b2482d0`): a `content` part (a column of heading, message and actions, `gap: {space.1}`). Implementations on all targets
  use it instead of their own column (SwiftUI and Figma had 4 px hardcoded, SwiftUI also had an action offset).
- **OVL-07 Dialog 0.2.0:** a `heading` part in the header (heading and description next to close). React had the description below the header.
- **TYP-05 Link 0.2.1:** `gap: {space.1}` between the text and the external link icon (React 0, SwiftUI 2 px hardcoded).
- **Figma `mfRead`:** the foreground of a container with text is read from the text, not from the first icon (Link failed after skipping was removed).
- `docs/component-spec.md`: Figma mapping by layer and variant names instead of an identifier in plugin data.
- `docs/generation-flow.md`: mapping Figma elements through layer names, variant names and the component set description instead of plugin data
  (MCP does not support it).
- `docs/tokens.md`: opacity is written to Figma in percent.
- `npm run stamp` stamps Figma builders too.
- **SwiftUI package:** minimum iOS 18 and macOS 15 (`Group(subviews:)` and container values for collections), swift-tools 6.0
  in Swift 5 language mode. `check:swift` checks `Behaviors/` too.
- **SwiftUI tokens:** the transition token type `MorphicalTransition` → `MorphicalTransitionToken` (clash with the PRI-17 component).
- **SwiftUI harness:** scenario readiness is detected by the host taking it over, not by the presence of the root (a component
  may start hidden). A name composed of several texts is compared without the joining comma.
- **SwiftUI conformance:** the host launches once for the whole run and scenarios are switched by `scenario.json` with a run id
  (tests from 88 s to 28 s). Keyboard and focus are not tested on iOS (a decision), the skip reason says so.
- **SwiftUI harness:** a property the visual does not set is `none` for the `style` expectation (as in CSS). The special
  case for `foreground` in the generator is gone.
- **SwiftUI generator:** a component with no SwiftUI scenario has no registry, fixture or tests.
- **TYP-04 Label 0.1.1:** the `names-field` and `required-indicator` scenarios excluded for SwiftUI (on iOS the label is part of
  the element, a standalone label does not name a field, accessibilityLabeledPair does not work on iOS). Implementations of dependent components
  in React (Label, FormField, TextField, Select) do not change, they only got a new hash.
- `npm run check:swift` type checks for the iOS simulator including components, `npm run stamp` knows the SwiftUI folders.
- **OVL-07 Dialog 0.1.2:** the root has `direction: vertical` and `align: stretch` (without them the window was a row), the `escape-restores` scenario
  has `open: false` in `given` (BHV-02 forbids switching from uncontrolled to controlled state at runtime).

- **`packages/react`, batch 3:** FRM-02 FormField, FRM-06 TextField, NAV-05 Tabs, SEL-08 Listbox (29 scenarios, 27 components and 119/119 in total) (`918599e`).
- **Collection hooks** `src/behaviors/`: `useRovingFocus` (BHV-07), `useTypeahead` (BHV-08), `useSelection` and `collectItems` (BHV-09).
- **Component schema:** `repeat` on an anatomy part (the part repeats for each collection item).
- **Generator:** state styles of a repeated part go to the item's `data-state`, the contract has `<name>ItemState` (`resolveItemState` in `runtime.ts`).
- **`packages/react`, batch 2:** TYP-05 Link, FRM-03 HelperText, FRM-04 ErrorMessage, SEL-01 Checkbox, PRI-17 Transition,
  OVL-06 Overlay, DAT-14 Collapsible, DAT-06 Card (33 scenarios, 23 components and 90/90 in total) (`64b3964`).
- **Behavior hooks** `src/behaviors/`: `usePresence` (BHV-10) and `useControllableState` (BHV-02), with a hash header like components.
- `npm run stamp` (`tools/generate/stamp.mjs`): fills the input hash into the headers of new LLM files (`inputs:HASH`).
- `docs/targets.md`: section on behaviors and presets (Presence, Transition effects, icon map, deviations from platform hints).
- **`packages/react`, batch without overlays:** PRI-01 Box, PRI-02 Stack, PRI-03 Inline, PRI-07 Divider, PRI-10 Surface,
  PRI-13 Slot, PRI-14 VisuallyHidden, TYP-01 Text, TYP-02 Heading, TYP-04 Label, SYS-01 ThemeProvider (36 scenarios, 57/57 in total) (`a7626e7`).
- `docs/targets.md`: fixture convention (a part for a string-typed prop is the id of a scene element), component status.

### Fixed

- **Harness:** `visible` takes clipping by ancestors into account (visually hidden content is not visible), `role` treats an element without an implicit role
  as `generic`, `accessibleName` on an element with the `generic` role compares the text read from the content.
- **Generator:** the expected style `gap: none` is `normal` (the default), not `0px`.
- **Contract:** a prop with `default: null` has the type `… | null` and `c.props` is not narrowed to the literals of the defaults (`Resolved<P, D>`).

### Changed

- **NAV-05 Tabs 0.1.2, SEL-08 Listbox 0.1.2:** `tab`, `panel` and `option` have `repeat: true` (without it the state of one tab would color all of them).
- `docs/component-spec.md`, `docs/targets.md`: repeated parts, collection hooks, FormField and composition.
- **DAT-06 Card 0.1.1:** the root has `direction: vertical` and `align: stretch` (without them the card content was in a row and centered).
- **Generator:** the staleness check covers all LLM files (components, their CSS, behavior hooks, fixtures).
  Data attributes from `presentWhen` only for enum and boolean props (a node produced `data-children="[object Object]"`).
- **PRI-15 Icon** (regenerated): a map from abstract names to lucide for names that are called differently in the set.
- **Harness:** navigation of the test page is canceled through the Navigation API; `present` can be checked on a detached root too.

## 2026-12-03

### Added

- **Target generator (`tools/generate/`, `npm run generate`):**
  - Tokens → CSS variables (`--mf-*`, modes through `data-theme`, `@layer` layers) and Swift constants (`MorphicalTokens`).
  - Spec → component CSS from the `visual` section (expanding `$prop`, conditions to selectors, states by priority).
  - Spec → component contract for React (prop types, defaults, states with suppression, classes, data attributes).
  - Conformance scenarios → tests in Vitest browser mode (Chromium through Playwright), harness `packages/react/test/harness.tsx`.
  - Input hash in the header of LLM files, stale implementation reports (`--strict` in `npm run test:react`).
- **`packages/react`:** PRI-12 Pressable, PRI-15 Icon, FBK-08 Spinner, ACT-01 Button. All 21 scenarios pass.
- **`packages/swiftui`:** a Swift Package with tokens, `npm run check:swift`.
- `docs/targets.md`: what the template generates and what the LLM writes, the component contract, style mapping, scenario translation.
- **Scenario language: position, scroll, resize and item state** (`c9a22b3`):
  - Actions `scroll` (`target`, `to`) and `resize` (`width`: narrow, medium, wide).
  - Assertion `geometry` (`inside`, `above`, `below`, `before`, `after`, `sameWidth`, `centeredOn` relative to a part, a scene part or the viewport).
  - Assertion `state` with an optional `target` for the state of a single collection item.
  - Validator: `of` in a `geometry` assertion must be an existing target or `viewport`, relations other than `inside` require it.
  - **BHV-04 Positioning 0.2.0:** the shift, match-width, arrow, track and detached rules are verified by scenarios instead of review (7 new scenarios).
  - **NAV-05 Tabs 0.1.1, SEL-08 Listbox 0.1.1:** item state through a `state` assertion with `target`.
  - **OVL-02 Tooltip 0.1.1, OVL-01 Popover 0.1.1, OVL-07 Dialog 0.1.1:** position and narrow viewport scenarios.
  - `docs/component-spec.md`: the new actions and assertions described, conventions for repeated parts and `verifiedBy: review` updated.
- **Layers 6 and 7, MVP complete (57/57)** (`3d0a698`):
  - **ACT-09 CloseButton:** an IconButton with the close icon and the localized name "Close".
  - **FRM-06 TextField:** a text field in FormField, types text/email/password/search/tel/url, autocomplete, readOnly, icon, focus visible after a click too.
  - **SEL-05 Select:** a select-only combobox, a Listbox in a Popover as wide as the trigger, full keyboard support, typeahead on the closed trigger.
  - **FBK-01 Alert:** an info/success/warning/danger message on `soft` surfaces, icon, heading, actions, close, `live` (off/polite/assertive).
  - **OVL-07 Dialog:** a modal window (Overlay, modal portal, focus trap, scroll lock), sizes sm/md/lg, alert variant, `dismissible`.
  - Tokens `size.dialog.sm/md/lg` (400, 560, 720 px).
  - Component schema: visual property `maxWidth`.
  - `docs/component-spec.md` and `docs/tokens.md`: `maxWidth` and `size.dialog.*`.
- **Layers 4 and 5** (`2916bd2`):
  - **DAT-06 Card:** media, heading (Heading), description, content, footer. Interactive variant: only the heading is focusable, a press anywhere on the card activates it, footer actions do not activate the card.
  - **FRM-04 ErrorMessage:** a field error with an icon and the danger color, the field description through aria-describedby.
  - **OVL-01 Popover:** a non-modal panel (Surface overlay) next to the trigger, focus in and back, Escape, press outside, toggling by the trigger.
  - **ACT-02 IconButton:** a square button on top of Button, a required name from `label` also shown in a tooltip.
  - **FRM-02 FormField:** label, field, error and hint linked to the field (name, description, aria-invalid, aria-required, disabled).
- **Layer 3** (`2eb2de0`):
  - **PRI-15 Icon:** an icon from the seed's set (abstract name → lucide / SF Symbols), size `size.icon.*`, color inherited or `color.fg.*`, decorative without `label`.
  - **PRI-02 Stack:** vertical or horizontal stacking, gap `space.stack.*` / `space.inline.*`, alignment and distribution.
  - **PRI-03 Inline:** a horizontal row with wrapping and a gap `space.inline.*`.
  - **PRI-10 Surface:** flat, raised and overlay surfaces (border, shadow), background, radius, padding.
  - **DAT-14 Collapsible:** an expandable region with a trigger (aria-expanded), controlled and uncontrolled, collapse transition, `keepMounted` for searching in the content.
  - **TYP-05 Link 0.2.0:** external link icon (PRI-15).
  - **SEL-01 Checkbox 0.2.0:** the check mark as an Icon (check, minus).
  - Component schema: visual properties with the keywords `direction`, `align`, `justify`, `wrap` (alongside `textDecoration`), the value can be `$prop`. The `style` assertion accepts keywords.
  - Validator: `$prop` for keywords must be an enum prop with allowed values, a keyword in a `style` assertion must belong to the property.
  - `docs/component-spec.md`: a table of properties with keywords, an updated example of the convention for a missing dependency.
- **Layer 2, second batch** (`dbcb831`):
  - **PRI-17 Transition:** named effects (fade, scale, slide, collapse) on top of Presence, duration from `motion.transition.*`, instant change with reduced motion.
  - **OVL-06 Overlay:** a `color.overlay.scrim` scrim with a fade, hidden from screen readers. Closing and focus are handled by the modal layer.
  - **OVL-02 Tooltip:** an inverse bubble with a delay on hover, immediate on keyboard focus, Escape, not shown on touch, warm-up (WCAG 1.4.13).
  - **SEL-01 Checkbox:** checked, unchecked and indeterminate (`aria-checked=mixed`), controlled and uncontrolled, Space yes, Enter no, invalid state.
  - **SEL-08 Listbox:** selection none (actions), single and multiple, arrows without changing the selection, typeahead, disabled items.
  - **SYS-01 ThemeProvider:** system, light, dark and highContrast mode for a subtree, brand, switching at runtime without losing focus.
  - `docs/component-spec.md`: convention for a dependency that does not have a spec yet (Link and Checkbox wait for PRI-15).
- **Layer 2, first batch** (`07c4129`):
  - **TYP-02 Heading:** a semantic level 1–6 independent of the visual size xs–xxl. Without `size` the size is derived from the level.
  - **TYP-04 Label:** a label with a required indicator (hidden from screen readers), a press moves focus to the field.
  - **TYP-05 Link:** a link with an underline, primary or inherited color, an external link announces a new window with hidden text (the icon comes with PRI-15). Enter activates, Space does not.
  - **FRM-03 HelperText:** a hint below a field, the field's accessible description through aria-describedby.
  - **PRI-07 Divider:** a horizontal and vertical divider, an optional label in the middle, decorative by default.
  - Tokens `typography.heading.xs–xxl` (recipe in `recipes.yaml`, scale steps md–4xl).
  - Component schema: visual property `textDecoration` (`underline`, `none`).
  - `docs/component-spec.md` and `docs/tokens.md`: the `textDecoration` property and heading tokens described.
- **Layer 1, second part** (`4e5c76d`):
  - **FBK-08 Spinner:** an indeterminate loading indicator (role progressbar without a value), size from `size.icon.*`, color inherited from the parent.
  - **TYP-01 Text:** typographic style `{typography.$variant.$size}` (body, label, code), color `{color.fg.$tone}`, truncation to one line while keeping the full text for screen readers.
  - **NAV-05 Tabs:** tabs with line, enclosed and pill variants, horizontal and vertical, automatic or manual activation, controlled value, lazy panels (`keepMounted`).
  - `docs/component-spec.md`: conventions for variant-dependent state (derived state with `$state` + prop) and for repeated collection parts.
  - `docs/tokens.md`: an open question about a token for looping animations (Spinner, Skeleton).
- **Layer 1, first part** (`78dd653`):
  - **BHV-04 Positioning:** placing floating content relative to an anchor (side, alignment, flipping, shifting into bounds, arrow, width matching the anchor, hiding a scrolled-away anchor). Exposes the actual side, alignment and available space.
  - **BHV-10 Presence:** mounting and unmounting content with a transition (phases `closed`/`entering`/`open`/`exiting`, `onEnterComplete`, `onExitComplete`). Options `appear`, `keepMounted` and `reducedMotion`.
  - **PRI-12 Pressable:** an unstyled interactive element on top of BHV-01. Hover, pressed, focusVisible and disabled states for composing components (Button, Link), default role button.
  - Validator: check of `behaviors.*.config` (the option exists in the behavior, `$prop` references an existing prop).
  - `docs/component-spec.md`: conventions for behaviors (tokens instead of numbers, input from the system as an option, scenario timing, `verifiedBy: review`, one fixture per spec) and writing `config` under `behaviors`.
  - `CHANGELOG.md`.
  - `.claude/settings.json` + `.claude/hooks/check-changelog.sh`: a Claude Code hook that blocks a `git commit` changing `core/`, `tools/`, `docs/`, `brand/` or `TODO.md` without an entry in `CHANGELOG.md`.
- `CLAUDE.md`: project context, commands, rules and running notes between sessions (`84ebaf9`).
- **MVP layer 0** (`e0f529c`):
  - `core/schema/behavior.schema.json`: the headless behavior contract (options, state, events, keyboard, rules with `verifiedBy`, fixture, conformance).
  - Behaviors BHV-01 Interactions, 02 ControllableState, 03 Portal, 05 DismissableLayer, 06 FocusScope, 07 RovingFocus, 08 Typeahead, 09 CollectionSelection, 11 ScrollLock.
  - Primitives PRI-01 Box, PRI-13 Slot, PRI-14 VisuallyHidden.
  - Component schema: optional fixture, `covers` in scenarios, new actions (press phases, `type`, `unmount`, modifiers) and assertions (`visible`, event payload, state value).
  - `recipes.covers` maps FND items to token groups.
  - Validator: behavior specs, targets in the fixture, rule coverage by scenarios, FND coverage by recipes.
- **Initial structure** (`5ac6a4c`):
  - `TODO.md`: a catalog of 323 items with dependencies and phases.
  - `docs/`: generation flow (decisions D1–D5), component spec conventions, tokens.
  - `core/schema`: `component.schema.json` and `seed.schema.json` (v0.1).
  - `core/components/ACT-01.button.yaml`: the sample spec.
  - `brand/seed.yaml` and `core/tokens/recipes.yaml`: deriving tokens from the seed.
  - `tools/derive-tokens.mjs`: the token engine with a contrast check and spec reference check.
  - `tools/validate.mjs`: catalog and spec validator, cycle detection, generation order.

### Changed

- `npm run check` runs generation too. New scripts `generate`, `test:react`, `check:swift`.
- `docs/generation-flow.md`: React tests through Vitest browser mode, the open question about the scenario format resolved for React.
- CHANGELOG: filled in the hash `c9a22b3` for the scenario language extension.
- `TODO.md`: ACT-09, FRM-06, SEL-05, FBK-01 and OVL-07 in state ◐, dependencies per spec. All 57 MVP items have a spec, next steps: review and verifying generation.
- `TODO.md`: DAT-06, FRM-04, OVL-01, ACT-02 and FRM-02 in state ◐, dependencies per spec (Card + PRI-12 and TYP-01, Popover + BHV-10, IconButton + PRI-15 and OVL-02).
- `TODO.md`: PRI-15, PRI-02, PRI-03, PRI-10 and DAT-14 in state ◐, TYP-05 and SEL-01 dependencies extended with PRI-15. Layer 3 done, Collapsible, Link and Checkbox are now in layer 4.
- `TODO.md`: PRI-17, OVL-06, OVL-02, SEL-01, SEL-08 and SYS-01 in state ◐, dependencies per spec, layer 2 done. Checkbox and Listbox moved to layer 3.
- `TODO.md`: TYP-02, TYP-04, TYP-05, FRM-03 and PRI-07 in state ◐. Dependencies refined per spec (FND tokens, Link + PRI-14 and FND-16). Link thereby moved to layer 3.
- `TODO.md`: FBK-08, TYP-01 and NAV-05 in state ◐, layer 1 done.
- `TODO.md`: dependencies refined per spec. FBK-08 + FND-04 (icon size), TYP-01 + FND-01 (color), NAV-05 + BHV-09 (selection) and PRI-12 (tab). Spinner thereby moved to layer 2 and Tabs to layer 3.
- `TODO.md`: BHV-04, BHV-10 and PRI-12 in state ◐. The BHV-04 item renamed to "Positioning / Floating" to match the name in the spec (`78dd653`).
- `docs/component-spec.md`: fixed a sentence about schemas (behaviors now have their own schema). The hardcoded MVP layer order replaced with a reference to `npm run validate` (`78dd653`).

[Unreleased]: https://github.com/oskarkalas/morphical/compare/v0.8.0...HEAD
[0.8.0]: https://github.com/oskarkalas/morphical/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/oskarkalas/morphical/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/oskarkalas/morphical/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/oskarkalas/morphical/compare/v0.4.1...v0.5.0
[0.4.1]: https://github.com/oskarkalas/morphical/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/oskarkalas/morphical/compare/v0.3.2...v0.4.0
[0.3.2]: https://github.com/oskarkalas/morphical/compare/v0.3.1...v0.3.2
[0.3.1]: https://github.com/oskarkalas/morphical/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/oskarkalas/morphical/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/oskarkalas/morphical/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/oskarkalas/morphical/releases/tag/v0.1.0
