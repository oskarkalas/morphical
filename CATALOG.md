# Component catalog

Complete catalog of agnostic components to specify (`core/components/`).
Each row = one spec (anatomy, props, variants, states, a11y contract, dependencies, platform hints, conformance scenarios).

**Legend**

- **Phase:** `MVP` = vertical slice to validate the schema · `1` = core library · `2` = extended · `3` = specialized / domain-specific
- **Status:** ☐ not started · ◐ in progress · ☑ done (spec + validation + conformance without debt on all active targets that cover the item: React, React Native, Angular once it has caught up, and Figma for appearance; SwiftUI and Compose are paused since 2026-12-14 and catch up at the end, see docs/targets.md)
- **Depends on:** components/behaviors the spec composes or requires (dependency graph → generation order). Only what the component cannot be specified without; an optional extension from a later phase does not belong here (see `docs/component-spec.md`)

## 0. Foundations: design tokens (FND)

| ID | Item | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| FND-01 | Color | Primitive palettes (50–950), semantic roles (bg, fg, border, intent), states | – | MVP | ☑ |
| FND-02 | Typography | Font families, size scale, line height, weights, text styles | – | MVP | ☑ |
| FND-03 | Spacing | Spacing scale (4/8 grid), inset/stack/inline | – | MVP | ☑ |
| FND-04 | Sizing | Control sizes (xs–xl), icons, avatars, touch target | FND-03 | MVP | ☑ |
| FND-05 | Radius | Radius (none–full), mapping to `shape` in the seed | – | MVP | ☑ |
| FND-06 | Border | Border widths and styles, divider | FND-01 | MVP | ☑ |
| FND-07 | Elevation / Shadow | Elevation levels, shadows, overlay layers | FND-01 | MVP | ☑ |
| FND-08 | Opacity | Opacity levels (disabled, overlay, scrim) | – | MVP | ☑ |
| FND-09 | Motion | Duration, easing, reduced-motion rules | – | MVP | ☑ |
| FND-10 | Z-index | Layers (base, dropdown, sticky, overlay, modal, toast, tooltip) | – | 1 | ☑ |
| FND-11 | Breakpoints | Responsive breakpoints, container queries | – | 1 | ☑ |
| FND-12 | Layout grid | Columns, gutter, margins, container max widths | FND-03, FND-11 | 1 | ☑ |
| FND-13 | Iconography | Icon set, sizes, stroke width, mapping to platform sets | FND-04 | MVP | ☑ |
| FND-14 | Density | compact / comfortable / spacious → spacing and size modifiers | FND-03, FND-04 | 1 | ☑ |
| FND-15 | Theme modes | Light, dark, high-contrast, brand sub-themes | FND-01 | MVP | ☑ |
| FND-16 | Focus ring | Focus indicator style (color, offset, width) | FND-01, FND-06 | MVP | ☑ |
| FND-17 | Illustration & imagery | Rules for illustrations, aspect ratios, placeholders | – | 2 | ☑ |
| FND-18 | Data-viz palette | Categorical, sequential and diverging palettes for charts | FND-01 | 2 | ☑ |

## 1. Behaviors: headless behaviors (BHV)

| ID | Item | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| BHV-01 | Interactions | Press / hover / focus / focus-visible / long-press, unified across inputs | – | MVP | ☑ |
| BHV-02 | Controllable state | Controlled vs. uncontrolled state (value/defaultValue/onChange) | – | MVP | ☑ |
| BHV-03 | Portal | Rendering outside the tree (overlay layer) | – | MVP | ☑ |
| BHV-04 | Positioning / Floating | Placement relative to an anchor, flip, shift, arrow, collisions | BHV-03 | MVP | ☑ |
| BHV-05 | Dismissable layer | Dismiss via Escape, click outside, focus loss; layer stack | – | MVP | ☑ |
| BHV-06 | Focus scope / trap | Focus containment and restoration, auto-focus | – | MVP | ☑ |
| BHV-07 | Roving focus | Arrow-key navigation within a group, single tab stop | – | MVP | ☑ |
| BHV-08 | Typeahead | Jump to an item by typing | – | MVP | ☑ |
| BHV-09 | Collection & selection | Collection model, single/multi/range selection, disabled keys | – | MVP | ☑ |
| BHV-10 | Presence / transition | Mount/unmount animation, respects reduced-motion | FND-09 | MVP | ☑ |
| BHV-11 | Scroll lock | Locks page scroll under a modal | – | MVP | ☑ |
| BHV-12 | Live announcer | Screen reader announcements (live region) | – | 1 | ☑ |
| BHV-13 | FormValidation | Field state (touched, dirty, invalid), error timing, submit gate; async per-field validators later | BHV-02 | 1 | ☑ |
| BHV-14 | I18n / RTL | Locale and direction resolution, number/date formats, layout mirroring | – | 1 | ☑ |
| BHV-15 | Hotkeys | Keyboard shortcuts, scope, conflicts | – | 2 | ☑ |
| BHV-16 | Drag & drop | Dragging, drop targets, keyboard alternative | BHV-12 | 2 | ☑ |
| BHV-17 | Sortable | Reordering items (DnD + keyboard) | BHV-16, BHV-09 | 2 | ☑ |
| BHV-18 | Resizable | Resizing panels/elements, keyboard alternative | BHV-01 | 2 | ☑ |
| BHV-19 | Virtualization | Rendering only the visible items of long lists | – | 2 | ☑ |
| BHV-20 | Overflow detection | Overflow detection (priority+ menu, "+N") | – | 2 | ☑ |
| BHV-21 | Infinite loading | Loading more data on scroll | BHV-19 | 2 | ☑ |
| BHV-22 | Clipboard | Copy to clipboard with confirmation | BHV-12 | 1 | ☑ |
| BHV-23 | Media query / responsive | Reacting to breakpoint, orientation, pointer, color-scheme | FND-11 | 1 | ☑ |
| BHV-24 | Gestures | Swipe, pinch, pan (mobile platforms) | BHV-01 | 2 | ◐ |

## 2. Primitives (PRI)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| PRI-01 | Box | Base container with token props (padding, bg, radius…) | FND-* | MVP | ☑ |
| PRI-02 | Stack | Vertical/horizontal layout with a gap | PRI-01, FND-03 | MVP | ☑ |
| PRI-03 | Inline / Cluster | Inline layout with wrapping | PRI-01, FND-03 | MVP | ☑ |
| PRI-04 | Grid | Grid of columns/rows, responsive | PRI-01, FND-12 | 1 | ☑ |
| PRI-05 | Center | Centers content | PRI-01 | 1 | ☑ |
| PRI-06 | Spacer | Flexible/fixed space | FND-03 | 1 | ☑ |
| PRI-07 | Divider / Separator | Horizontal/vertical divider, with a label | FND-01, FND-02, FND-03, FND-06 | MVP | ☑ |
| PRI-08 | AspectRatio | Keeps an aspect ratio | PRI-01 | 1 | ☑ |
| PRI-09 | Container | Max width + page margins | FND-12 | 1 | ☑ |
| PRI-10 | Surface / Paper | Surface with background, border and elevation | PRI-01, FND-01, FND-03, FND-05, FND-06, FND-07 | MVP | ☑ |
| PRI-11 | ScrollArea | Styleable scroll area | PRI-01 | 1 | ☑ |
| PRI-12 | Pressable | Unstyled interactive element | BHV-01 | MVP | ☑ |
| PRI-13 | Slot | Composition: passes props to the child (asChild) | – | MVP | ☑ |
| PRI-14 | VisuallyHidden | Visually hidden, available to screen readers | – | MVP | ☑ |
| PRI-15 | Icon | Renders an icon from the set, size, color, a11y label | FND-01, FND-04, FND-13 | MVP | ☑ |
| PRI-16 | Image | Image with fallback, lazy loading, object-fit | PRI-08 | 1 | ☑ |
| PRI-17 | Transition | Declarative transition (fade, scale, slide, collapse) | BHV-10, FND-09 | MVP | ☑ |
| PRI-18 | Show / Hide (responsive) | Display by breakpoint | BHV-23 | 1 | ☑ |

## 3. Typography and content (TYP)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| TYP-01 | Text | Text style, color, truncation | FND-01, FND-02 | MVP | ☑ |
| TYP-02 | Heading | Headings h1–h6, visual level separate from semantic level | TYP-01, FND-01, FND-02 | MVP | ☑ |
| TYP-03 | Paragraph | Paragraph with reading line height | TYP-01 | 1 | ☑ |
| TYP-04 | Label | Label (also outside forms) | TYP-01, FND-01, FND-02 | MVP | ☑ |
| TYP-05 | Link | Link (internal/external), states, external link icon | TYP-01, PRI-12, PRI-14, PRI-15, FND-01, FND-02, FND-04, FND-16 | MVP | ☑ |
| TYP-06 | Code | Inline code | TYP-01 | 1 | ☑ |
| TYP-07 | Kbd | Key / shortcut | TYP-01 | 1 | ☑ |
| TYP-08 | Blockquote | Quote with author | TYP-01 | 2 | ☑ |
| TYP-09 | List | Bulleted/numbered list | TYP-01 | 1 | ☑ |
| TYP-10 | Mark / Highlight | Highlighting part of a text (e.g. a search match) | TYP-01, BHV-14 | 2 | ☑ |
| TYP-11 | Truncate / LineClamp | Clamping to N lines with "more" | TYP-01 | 1 | ☑ |
| TYP-12 | Prose / RichText | Styling arbitrary HTML/Markdown content | TYP-01, TYP-02, TYP-03, TYP-05, TYP-06, TYP-08, TYP-09, PRI-07 | 2 | ☑ |
| TYP-13 | FormattedNumber | Localized number, currency, percent, units | BHV-14 | 1 | ☑ |
| TYP-14 | FormattedDate | Localized date/time | BHV-14 | 1 | ☑ |
| TYP-15 | RelativeTime | "5 minutes ago", auto-updating | TYP-14 | 2 | ☑ |
| TYP-16 | Abbreviation | Abbreviation with explanation | TYP-01, OVL-02 | 3 | ☑ |
| TYP-17 | Markdown / MarkdownRenderer | Renders Markdown into library components | TYP-12, DAT-17, TYP-02, TYP-03, TYP-05, TYP-06, TYP-08, TYP-09, DAT-15, PRI-07, PRI-16, AIX-04 | 2 | ☑ |

## 4. Actions (ACT)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| ACT-01 | Button | Primary action; intent/emphasis/size variants, loading, icons | PRI-12, PRI-15, FBK-08 | MVP | ☑ |
| ACT-02 | IconButton | Icon-only button, required a11y label | ACT-01, PRI-15, OVL-02, FND-04, FND-05 | MVP | ☑ |
| ACT-03 | ButtonGroup | Grouped buttons (attached/separate) | ACT-01 | 1 | ☑ |
| ACT-04 | ToggleButton | Button with an on/off state | ACT-01, BHV-02, PRI-15 | 1 | ☑ |
| ACT-05 | ToggleGroup | Group of toggle buttons (single/multi) | ACT-04, BHV-07, BHV-09 | 1 | ☑ |
| ACT-06 | SplitButton | Main action + menu of alternatives | ACT-01, OVL-04 | 2 | ☑ |
| ACT-07 | MenuButton | Button that opens a menu | ACT-01, OVL-04 | 1 | ☑ |
| ACT-08 | FAB | Floating action button (+ expandable variant) | ACT-01 | 2 | ☑ |
| ACT-09 | CloseButton | Standardized close button | ACT-02 | MVP | ☑ |
| ACT-10 | CopyButton | Copies a value with confirmation | ACT-02, BHV-22, OVL-02 | 1 | ☑ |
| ACT-11 | Toolbar | Toolbar with roving focus and overflow | ACT-*, BHV-07, BHV-20 | 2 | ☑ |
| ACT-12 | ActionBar | Contextual action bar (e.g. during bulk selection) | ACT-11 | 2 | ☑ |
| ACT-13 | ShareButton | Sharing (native share sheet / fallback menu) | ACT-01, OVL-04 | 3 | ☑ |
| ACT-14 | ConfirmButton | Action with confirmation (inline or dialog) | ACT-01, OVL-08 | 2 | ☑ |
| ACT-15 | LinkButton | Link with the look of a button (calls to action that navigate) | TYP-05, ACT-01, PRI-15, PRI-14 | 3 | ☑ |

## 5. Forms: structure and text inputs (FRM)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| FRM-01 | Form | Form, submission, validation, submitting state | BHV-13, FRM-02 | 1 | ☑ |
| FRM-02 | FormField | Field wrapper: label, description, error, required, accessible linking | TYP-04, FRM-03, FRM-04, FND-03 | MVP | ☑ |
| FRM-03 | HelperText | Helper text below a field | TYP-01, FND-01, FND-02 | MVP | ☑ |
| FRM-04 | ErrorMessage | Field error message | TYP-01, PRI-15, FND-01, FND-02, FND-03, FND-04 | MVP | ☑ |
| FRM-05 | Fieldset | Group of fields with a legend | TYP-04, FRM-03, FRM-04 | 1 | ☑ |
| FRM-06 | TextField / Input | Single-line text input | FRM-02, BHV-01, BHV-02, PRI-15, FND-01, FND-02, FND-03, FND-04, FND-05, FND-06, FND-08, FND-09, FND-16 | MVP | ☑ |
| FRM-07 | InputGroup | Input with prefix/suffix/addons (icon, button, text) | FRM-06, ACT-02 | 1 | ☑ |
| FRM-08 | TextArea | Multi-line input, auto-resize, character counter | FRM-02, BHV-01, BHV-02 | 1 | ☑ |
| FRM-09 | PasswordInput | Password with show/hide, password strength | FRM-07, ACT-02 | 1 | ☑ |
| FRM-10 | NumberInput | Number with stepping, min/max, format | FRM-07, TYP-13, ACT-02 | 1 | ☑ |
| FRM-11 | SearchInput | Search field with clear and loading | FRM-07, FBK-08, ACT-02, PRI-15 | 1 | ☑ |
| FRM-12 | PinInput / OTP | Per-character code, paste from clipboard, auto-fill | FRM-06 | 2 | ☑ |
| FRM-13 | MaskedInput | Masked input (IBAN, postal code, card) | FRM-06 | 2 | ☑ |
| FRM-14 | PhoneInput | Phone with country code selection | FRM-07, SEL-05 | 2 | ☑ |
| FRM-15 | CurrencyInput | Amount with currency and localization | FRM-10 | 2 | ☑ |
| FRM-16 | TagsInput | Entering multiple values as tags | FRM-06, DAT-05 | 2 | ☑ |
| FRM-17 | MentionInput | Text with @mentions and suggestions | FRM-08, OVL-01, SEL-08, FBK-08, BHV-02, BHV-04, BHV-12, BHV-14 | 3 | ☑ |
| FRM-18 | InlineEdit / Editable | Text editable in place | FRM-06, TYP-01 | 2 | ☑ |
| FRM-19 | RichTextEditor | WYSIWYG editor with a toolbar | ACT-11, TYP-12 | 3 | ☐ |
| FRM-20 | MarkdownEditor | Markdown editor with preview | FRM-08, TYP-17, NAV-05 | 3 | ☐ |
| FRM-21 | CodeEditor | Code editor (highlighting, line numbers) | DAT-17 | 3 | ☐ |
| FRM-22 | FileUpload / Dropzone | File upload, dragging files from the computer (native file drop), validation; file list with progress (FBK-05) as a minor version | FRM-02, ACT-01 | 1 | ☑ |
| FRM-23 | ImageUpload / AvatarUpload | Image upload with preview (cropping from phase 3 via MED-11) | FRM-22 | 2 | ☑ |
| FRM-24 | SignaturePad | Signature drawing | FRM-02, FRM-06, ACT-01, BHV-01, BHV-02, BHV-12 | 3 | ☑ |
| FRM-25 | AddressInput | Structured address with autocomplete | FRM-05, SEL-06, FRM-06, SEL-09, BHV-02, BHV-14 | 3 | ☑ |

## 6. Selection controls (SEL)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| SEL-01 | Checkbox | Checkbox incl. indeterminate | PRI-12, BHV-02, PRI-15, FND-01, FND-02, FND-03, FND-04, FND-05, FND-06, FND-08, FND-09, FND-16 | MVP | ☑ |
| SEL-02 | CheckboxGroup | Group of checkboxes with a label and validation | SEL-01, FRM-05 | 1 | ☑ |
| SEL-03 | Radio / RadioGroup | Single option selection | PRI-12, BHV-07, BHV-02, FRM-05 | 1 | ☑ |
| SEL-04 | Switch | On/off switch | PRI-12, BHV-02 | 1 | ☑ |
| SEL-05 | Select | Selection from a dropdown list (custom) | FRM-02, OVL-01, SEL-08, PRI-12, PRI-15, BHV-08, FND-01, FND-02, FND-03, FND-04, FND-05, FND-06, FND-08, FND-16 | MVP | ☑ |
| SEL-06 | NativeSelect | Platform native select | FRM-02, BHV-01, BHV-02, PRI-15 | 1 | ☑ |
| SEL-07 | MultiSelect | Multiple value selection, shown as tags | SEL-05, DAT-05 | 2 | ☑ |
| SEL-08 | Listbox | List of selectable items (basis for Select/Combobox) | BHV-01, BHV-07, BHV-08, BHV-09, FND-01, FND-02, FND-03, FND-04, FND-05, FND-08, FND-16 | MVP | ☑ |
| SEL-09 | Combobox / Autocomplete | Input with filtered suggestions, async data | FRM-06, OVL-01, SEL-08 | 1 | ☑ |
| SEL-10 | SegmentedControl | Switching between several options | ACT-05 | 1 | ☑ |
| SEL-11 | FilterChip / Chip (filter/choice) | Selectable chip for filters | PRI-12, BHV-02, PRI-15 | 1 | ☑ |
| SEL-12 | ChoiceCard | Choice drawn as cards, one or several (plans, options) | DAT-06, SEL-01, SEL-03 | 2 | ☑ |
| SEL-13 | Slider | Value selection with a slider | BHV-01, BHV-02, TYP-04 | 1 | ☑ |
| SEL-14 | RangeSlider | Range selection with two thumbs | SEL-13 | 2 | ☑ |
| SEL-15 | Rating | Star rating, read-only with halves | PRI-15, BHV-07 | 2 | ☑ |
| SEL-16 | TreeSelect | Selection from a hierarchy | FRM-02, SEL-05, PRI-12, PRI-15, OVL-01, DAT-12, BHV-02 | 3 | ☑ |
| SEL-17 | Cascader | Step-by-step selection across levels | FRM-02, SEL-05, PRI-12, PRI-15, OVL-01, SEL-08, FBK-08, TYP-01, BHV-01, BHV-02, BHV-07, BHV-08, BHV-23 | 3 | ☑ |
| SEL-18 | TransferList | Moving items between two lists | FRM-05, SEL-08, ACT-01, TYP-01, BHV-02, BHV-12 | 3 | ☑ |
| SEL-19 | ColorSwatch | One color of a set of named swatches | PRI-12 | 2 | ☑ |
| SEL-20 | ColorPicker | Color picker (area, hue, alpha, format) | FRM-02, PRI-12, PRI-15, OVL-01, SEL-13, FRM-06, SEL-19, ACT-01, BHV-01, BHV-02 | 3 | ☑ |
| SEL-21 | EmojiPicker | Emoji picker with search and categories | OVL-01, FRM-11, NAV-05, PRI-12, TYP-01, BHV-07, BHV-12 | 3 | ☑ |
| SEL-22 | IconPicker | Icon picker from the set | FRM-02, PRI-12, PRI-15, OVL-01, FRM-11, TYP-01, ACT-01, BHV-02, BHV-07, BHV-12 | 3 | ☑ |

## 7. Date and time (DTM)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| DTM-01 | Calendar | Month grid, day selection, keyboard navigation | BHV-07, BHV-14, ACT-02 | 1 | ☑ |
| DTM-02 | RangeCalendar | Calendar with range selection (1–2 months) | DTM-01 | 2 | ☑ |
| DTM-03 | DateField | Segmented date input (dd.mm.yyyy) | FRM-02, BHV-14 | 1 | ☑ |
| DTM-04 | TimeField | Segmented time input | FRM-02, BHV-14 | 2 | ☑ |
| DTM-05 | DatePicker | DateField + Calendar in a popover | DTM-01, DTM-03, OVL-01 | 1 | ☑ |
| DTM-06 | DateRangePicker | Date range selection, presets (last 7 days…) | DTM-02, DTM-05 | 2 | ☑ |
| DTM-07 | TimePicker | Time selection (list/wheels) | DTM-04, OVL-01, SEL-08 | 2 | ☑ |
| DTM-08 | DateTimePicker | Combined date and time | DTM-05, DTM-07 | 2 | ☑ |
| DTM-09 | MonthPicker / YearPicker | Month or year selection | DTM-01 | 2 | ☑ |
| DTM-10 | DurationInput | Duration entry (h/m/s) | FRM-02, BHV-14 | 3 | ☑ |
| DTM-11 | TimeZoneSelect | Time zone selection | SEL-09, BHV-14 | 3 | ☑ |
| DTM-12 | Scheduler / EventCalendar | Day/week/month with events, DnD | DTM-01, BHV-16, OVL-01 | 3 | ☐ |
| DTM-13 | Countdown | Countdown to a date/time | TYP-13 | 3 | ☑ |

## 8. Navigation (NAV)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| NAV-01 | TopBar / AppBar | App top bar (logo, navigation, actions, user) | PRI-02, ACT-02, PRI-07 | 1 | ☑ |
| NAV-02 | SideNav / Sidebar | Side navigation, sections, collapsible groups | NAV-10, DAT-14, PRI-07 | 1 | ☑ |
| NAV-03 | NavigationRail | Narrow side rail with icons (tablet/desktop) | TYP-05, PRI-15, DAT-03, OVL-02, PRI-07 | 2 | ☑ |
| NAV-04 | BottomNav / TabBar | Bottom navigation (mobile) | TYP-05, PRI-15, DAT-03, PRI-07 | 1 | ☑ |
| NAV-05 | Tabs | Tabs (line/enclosed/pill), lazy panels (overflow via BHV-20 in phase 2) | BHV-07, BHV-09, PRI-12 | MVP | ☑ |
| NAV-06 | Breadcrumbs | Breadcrumbs with collapsing | TYP-05, OVL-04, ACT-02, PRI-15 | 1 | ☑ |
| NAV-07 | Pagination | Pagination (numbers, prev/next, page size) | ACT-01, SEL-05 | 1 | ☑ |
| NAV-08 | Stepper | Process steps (horizontal/vertical, step state) | PRI-15, TYP-01, PRI-14 | 1 | ☑ |
| NAV-09 | Wizard | Multi-step form with navigation and step validation | NAV-08, FRM-01, ACT-01, TYP-02, TYP-01, BHV-02, BHV-23 | 2 | ☑ |
| NAV-10 | NavItem / NavLink | Navigation item with active state, icon, badge | TYP-05, PRI-15, DAT-03 | 1 | ☑ |
| NAV-11 | NavigationMenu | Horizontal menu with dropdown panels | NAV-10, PRI-10, PRI-12, PRI-15, TYP-05, TYP-01, BHV-02, BHV-03, BHV-04, BHV-05, BHV-06, BHV-10 | 2 | ☑ |
| NAV-12 | MegaMenu | Website navigation whose panels have several named columns of links | NAV-11, PRI-04, PRI-10, PRI-15, TYP-05, TYP-01, BHV-02, BHV-04, BHV-05, BHV-06, BHV-10 | 3 | ☑ |
| NAV-13 | Menubar | Desktop menu bar (File, Edit…) with working shortcuts | OVL-04, PRI-12, BHV-02, BHV-07, BHV-08, BHV-15 | 3 | ☑ |
| NAV-14 | TableOfContents | Page table of contents with active section highlighting | NAV-15, TYP-05, TYP-01 | 2 | ☑ |
| NAV-15 | ScrollSpy / Anchor | Tracking the active section on scroll | – | 2 | ☑ |
| NAV-16 | SkipLink | "Skip to content" link | TYP-05, PRI-14 | 1 | ☑ |
| NAV-17 | CommandPalette | Global command search (⌘K) | OVL-06, PRI-10, PRI-12, PRI-15, TYP-07, FBK-08, BHV-02, BHV-03, BHV-05, BHV-06, BHV-10, BHV-11, BHV-12, BHV-14, BHV-23, BHV-15 | 2 | ☑ |
| NAV-18 | BackButton | Back that respects platform conventions | ACT-01 | 1 | ☑ |
| NAV-19 | LinkList / FooterNav | Grouped links (footer, sitemap) | TYP-05, TYP-09, TYP-01 | 2 | ☑ |
| NAV-20 | PageHeader | Page title, breadcrumbs, description, actions, tabs | TYP-02, NAV-06, NAV-05, ACT-03 | 1 | ☑ |

## 9. Overlays (OVL)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| OVL-01 | Popover | Floating panel anchored to an element | BHV-04, BHV-05, BHV-06, BHV-10, PRI-10, FND-01, FND-03, FND-05, FND-07, FND-09 | MVP | ☑ |
| OVL-02 | Tooltip | Short description on hover/focus, delay | BHV-01, BHV-04, BHV-05, BHV-10, FND-01, FND-02, FND-03, FND-05, FND-07, FND-09 | MVP | ☑ |
| OVL-03 | HoverCard | Content preview on hover (profile, link) | OVL-01 | 2 | ☑ |
| OVL-04 | Menu / DropdownMenu | Action menu: items, groups, checkbox/radio items, submenu | OVL-01, PRI-07, PRI-15, BHV-07, BHV-08, BHV-09, BHV-23 | 1 | ☑ |
| OVL-05 | ContextMenu | Right-click / long-press menu | OVL-04 | 2 | ☑ |
| OVL-06 | Overlay / Backdrop | Background dimming (scrim) | BHV-10, FND-01, FND-08, FND-09 | MVP | ☑ |
| OVL-07 | Dialog / Modal | Modal window: header, body, footer, sizes | OVL-06, BHV-03, BHV-05, BHV-06, BHV-10, BHV-11, ACT-09, PRI-10, TYP-01, TYP-02, FND-01, FND-03, FND-04, FND-05, FND-07, FND-09 | MVP | ☑ |
| OVL-08 | AlertDialog | Confirmation dialog with a required choice | OVL-07, ACT-01 | 1 | ☑ |
| OVL-09 | Drawer / Sheet | Panel sliding in from an edge | OVL-06, PRI-17, BHV-06, BHV-11, ACT-09 | 1 | ☑ |
| OVL-10 | BottomSheet | Bottom sheet with detents and gestures (mobile) | OVL-09, BHV-24 | 2 | ☑ |
| OVL-11 | Lightbox | Fullscreen media preview with navigation | OVL-07, PRI-16 | 2 | ☑ |
| OVL-12 | Tour | Step-by-step guide through a screen with highlighting | OVL-01, OVL-06, ACT-01, TYP-02, TYP-01, BHV-02, BHV-03, BHV-04, BHV-05, BHV-06, BHV-10, BHV-11 | 3 | ☑ |
| OVL-13 | Coachmark | One-time hint for an element | OVL-01 | 3 | ☑ |
| OVL-14 | FullscreenView | Fullscreen mode for content | OVL-07 | 3 | ☑ |

## 10. Feedback and states (FBK)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| FBK-01 | Alert / Callout | Inline message (info/success/warning/danger), action, dismiss | PRI-10, PRI-15, ACT-09, TYP-01, FND-01, FND-02, FND-03, FND-05, FND-06 | MVP | ☑ |
| FBK-02 | Banner | Page-wide announcement bar | FBK-01 | 1 | ☑ |
| FBK-03 | Toast | Temporary notification, queue, position, action, pause on hover | BHV-03, BHV-12, BHV-10, ACT-09 | 1 | ☑ |
| FBK-04 | Snackbar | Mobile toast variant with a single action | FBK-03 | 2 | ☑ |
| FBK-05 | ProgressBar | Linear progress (determinate/indeterminate) | FND-01 | 1 | ☑ |
| FBK-06 | ProgressCircle | Circular progress with value | FND-01 | 2 | ☑ |
| FBK-07 | Meter | Gauge for a value in a range (quota, password strength) | FBK-05 | 2 | ☑ |
| FBK-08 | Spinner | Loading indicator | FND-04, FND-09 | MVP | ☑ |
| FBK-09 | Skeleton | Content shape placeholder while loading | FND-09 | 1 | ☑ |
| FBK-10 | LoadingOverlay | Overlay of an area while loading | OVL-06, FBK-08 | 2 | ☑ |
| FBK-11 | EmptyState | Empty state: `media` slot (default icon, illustration from phase 2), text and action | TYP-02, ACT-01, PRI-15 | 1 | ☑ |
| FBK-12 | ErrorState | Error state with retry | FBK-11 | 1 | ☑ |
| FBK-13 | ResultPage | Operation result (success/failure/403/404/500) | FBK-11 | 2 | ☑ |
| FBK-14 | StatusIndicator / Dot | Colored status dot (online, error, running) | FND-01, PRI-14 | 1 | ☑ |
| FBK-15 | NotificationCenter | Bell with the number of unread notifications and their list | OVL-01, ACT-02, ACT-01, DAT-03, DAT-01, PRI-12, PRI-14, PRI-15, TYP-02, TYP-01, TYP-15, FBK-08, BHV-02 | 3 | ☑ |
| FBK-16 | OfflineIndicator | Connection loss warning | FBK-02 | 3 | ☑ |
| FBK-17 | InlineConfirmation | Short in-place action confirmation ("Saved ✓") | BHV-12, PRI-17 | 2 | ☑ |

## 11. Data display (DAT)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| DAT-01 | Avatar | User image/initials/icon, status | PRI-16, FBK-14 | 1 | ☑ |
| DAT-02 | AvatarGroup | Avatar group with "+N" | DAT-01, BHV-20, OVL-01, DAT-07, PRI-12, TYP-01 | 2 | ☑ |
| DAT-03 | Badge | Counter / small indicator on an element | TYP-01 | 1 | ☑ |
| DAT-04 | Tag / Label | Category/status label (colors, icon) | TYP-01, PRI-15 | 1 | ☑ |
| DAT-05 | RemovableChip / Chip (removable) | Removable label (tags, filters) | DAT-04, ACT-09 | 1 | ☑ |
| DAT-06 | Card | Card: media, header, body, footer, interactive variant | PRI-10, PRI-12, TYP-01, TYP-02, FND-01, FND-03, FND-05, FND-07, FND-16 | MVP | ☑ |
| DAT-07 | ItemList | List of rows (ListItem) with leading/trailing slots, interactive items | PRI-02, PRI-07, PRI-12, TYP-01 | 1 | ☑ |
| DAT-08 | DescriptionList / KeyValue | Key–value pairs | TYP-01 | 1 | ☑ |
| DAT-09 | Stat / KPI | Metric with trend and comparison | TYP-13, PRI-15, VIZ-08, TYP-01, PRI-14 | 2 | ☑ |
| DAT-10 | Feed / ActivityItem | Activity item (who, what, when) | DAT-01, TYP-15, TYP-01 | 2 | ☑ |
| DAT-11 | Timeline | Event timeline | PRI-02, PRI-15, TYP-14, TYP-01 | 2 | ☑ |
| DAT-12 | TreeView | Hierarchical tree, expansion, selection, lazy load | BHV-07, BHV-08, BHV-09, BHV-01, BHV-02, PRI-15, FBK-08, TYP-01 | 2 | ☑ |
| DAT-13 | Accordion | Set of collapsible sections (single/multi) | DAT-14, BHV-07 | 1 | ☑ |
| DAT-14 | Collapsible / Disclosure | Single collapsible area | PRI-12, PRI-15, PRI-17, BHV-02, FND-01, FND-02, FND-03, FND-04, FND-08, FND-16 | MVP | ☑ |
| DAT-15 | Table | Static table: header, rows, zebra, sticky header | TYP-01 | 1 | ☑ |
| DAT-16 | DataGrid | Sorting (reported to the app), row selection, column resize, pinned first column, virtual rows, footer for pagination; inline edit and column menu later | BHV-01, BHV-02, BHV-09, BHV-18, BHV-19, SEL-01, PRI-15, FBK-05, TYP-01 | 2 | ☑ |
| DAT-17 | CodeBlock | Code block with highlighting, line numbers, copying | TYP-01, TYP-06, ACT-10, PRI-11 | 2 | ☑ |
| DAT-18 | DiffViewer | Two versions of a text compared line by line (split, unified) | DAT-17, ACT-01, TYP-01, PRI-14, BHV-23 | 3 | ☑ |
| DAT-19 | JSONViewer | JSON data as a tree with the path and value of the selected row | DAT-12, DAT-17, ACT-10, TYP-01, TYP-06 | 3 | ☑ |
| DAT-20 | VirtualList | Virtualized list | DAT-07, BHV-19 | 2 | ☑ |
| DAT-21 | SortableList | Reorderable list | DAT-07, BHV-17 | 2 | ☑ |
| DAT-22 | KanbanBoard | Columns with cards, DnD between columns | DAT-06, BHV-17 | 3 | ☐ |
| DAT-23 | PropertyPanel | Properties of the selected object with their fields, in sections | DAT-08, DAT-13, FRM-02, ACT-02, TYP-04, TYP-01 | 3 | ☑ |
| DAT-24 | FilterBar | Filter bar (search, toggles, filters with options, clear, number of results); saved filters later | SEL-11, ACT-07, FRM-11, ACT-01, TYP-01, BHV-02, BHV-12 | 2 | ☑ |
| DAT-25 | OrgChart | Hierarchy of people or units, a chart or an indented list | DAT-06, DAT-01, DAT-12, PRI-11, PRI-15, TYP-01, BHV-01, BHV-02, BHV-07, BHV-08, BHV-23 | 3 | ☑ |
| DAT-26 | ComparisonTable | Things compared feature by feature in columns | DAT-15, SEL-04, DAT-03, PRI-15, PRI-14, TYP-01, BHV-02, BHV-23 | 3 | ☑ |

## 12. Data visualization (VIZ)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| VIZ-01 | ChartContainer | Shared wrapper: axes, grid, legend, tooltip, responsiveness, a11y table | FND-18, VIZ-09, VIZ-10, DAT-15, ACT-01, TYP-01, BHV-01, BHV-02, BHV-12, BHV-14 | 2 | ☑ |
| VIZ-02 | LineChart | Line chart | VIZ-01 | 2 | ☑ |
| VIZ-03 | AreaChart | Area chart (stacked) | VIZ-01 | 2 | ☑ |
| VIZ-04 | BarChart | Column/bar (grouped/stacked) | VIZ-01 | 2 | ☑ |
| VIZ-05 | PieChart / DonutChart | Pie/donut | VIZ-01, VIZ-09 | 2 | ☑ |
| VIZ-06 | ScatterChart | Scatter chart | VIZ-01 | 3 | ☐ |
| VIZ-07 | Heatmap | Heat map (incl. calendar) | VIZ-01 | 3 | ☐ |
| VIZ-08 | Sparkline | Inline mini chart | FND-18, BHV-14 | 2 | ☑ |
| VIZ-09 | ChartLegend | Legend with series toggling | TYP-01, PRI-12, BHV-02 | 2 | ☑ |
| VIZ-10 | ChartTooltip | Value tooltip in a chart | OVL-02, TYP-01, BHV-03, BHV-04 | 2 | ☑ |
| VIZ-11 | Gauge | Needle/arc gauge | FBK-07 | 3 | ☐ |
| VIZ-12 | Funnel / Sankey | Funnel / flow diagram | VIZ-01 | 3 | ☐ |
| VIZ-13 | Map (choropleth) | Geographic visualization | VIZ-01, MED-07 | 3 | ☐ |

## 13. Media (MED)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| MED-01 | VideoPlayer | Player with controls, captions, fullscreen | SEL-13, ACT-02, OVL-04 | 3 | ☐ |
| MED-02 | AudioPlayer | Audio player with progress | SEL-13, ACT-02 | 3 | ☐ |
| MED-03 | Carousel | Scrolling slide gallery, autoplay, indicators | ACT-02, PRI-12, TYP-01, BHV-02, BHV-12, BHV-24 | 2 | ☑ |
| MED-04 | ImageGallery | Image grid that opens in a lightbox | PRI-04, PRI-16, PRI-12, OVL-11, TYP-01 | 2 | ☑ |
| MED-05 | Embed | Embedded content (iframe) with aspect ratio and fallback | PRI-08 | 3 | ☑ |
| MED-06 | QRCode | Generated QR code | – | 3 | ☑ |
| MED-07 | MapView | Interactive map with markers | OVL-01 | 3 | ☐ |
| MED-08 | Illustration | Illustration from the set (empty states, onboarding) | FND-17 | 2 | ☑ |
| MED-09 | Animation | Vector animation (Lottie) that respects reduced-motion | FND-09 | 3 | ☑ |
| MED-10 | Figure | Image with a caption | PRI-16, TYP-01 | 2 | ☑ |
| MED-11 | ImageCropper | Image crop and zoom | SEL-13, PRI-16, TYP-01, BHV-01, BHV-02, BHV-12, BHV-24 | 3 | ☑ |
| MED-12 | Logo | Brand logo in variants (full, symbol, mono) | – | 1 | ☑ |

## 14. App layout (LAY)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| LAY-01 | AppShell | App shell: header, sidebar, main, aside, footer | NAV-01, NAV-02, PRI-09, OVL-09, NAV-16, BHV-23 | 1 | ☑ |
| LAY-02 | Page | Page content with PageHeader and sections | NAV-20, PRI-02 | 1 | ☑ |
| LAY-03 | Section | Section with title, description and actions | TYP-02, PRI-02 | 1 | ☑ |
| LAY-04 | SplitView / ResizablePanels | Split panels with resizable size | BHV-18 | 2 | ☑ |
| LAY-05 | MasterDetail | List + detail (one pane with a back button in a narrow space) | LAY-04, NAV-18, BHV-02, BHV-23 | 2 | ☑ |
| LAY-06 | Sticky | Sticky element (header, action bar) | – | 1 | ☑ |
| LAY-07 | Masonry | Masonry grid of varying heights | PRI-04 | 3 | ☑ |
| LAY-08 | Footer | App/website footer | NAV-19, PRI-09, PRI-07, TYP-01, BHV-23 | 2 | ☑ |
| LAY-09 | Dashboard grid | Widget grid (optionally rearrangeable) | PRI-04, BHV-17, BHV-18 | 3 | ☐ |
| LAY-10 | DeviceFrame | Device frame for showcases | PRI-10 | 3 | ☑ |

## 15. Communication and collaboration (COM)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| COM-01 | MessageBubble | One message of a conversation: author, side, state in words, attachments | DAT-01, TYP-14, ACT-01, PRI-15 | 3 | ☑ |
| COM-02 | MessageList | Messages with groups, days and unread ones, stays at the end only while people are there | COM-01, PRI-11, BHV-12, BHV-21, TYP-14 | 3 | ☑ |
| COM-03 | Composer | Field for a message to people: emoji, mentions, files, reply and edit | AIX-01, FRM-17, SEL-21, ACT-02 | 3 | ☑ |
| COM-04 | TypingIndicator | "Typing…" indicator | FND-09 | 3 | ☑ |
| COM-05 | CommentThread | Comment with replies, editing, deleting, resolving | COM-03, DAT-01, TYP-15, OVL-04, OVL-08 | 3 | ☑ |
| COM-06 | Reactions | Emoji reactions with counts | PRI-12, SEL-21, ACT-02, OVL-02 | 3 | ☑ |
| COM-07 | PresenceAvatars | Who is here right now, active or idle | DAT-02, FBK-14 | 3 | ☑ |
| COM-08 | UserCard / ProfileCard | User card (name, role, actions) | PRI-10, DAT-01, TYP-02, TYP-05, TYP-01, FBK-14 | 2 | ☑ |
| COM-09 | ConversationList | Conversations with the last message and the number of unread ones | PRI-12, DAT-01, DAT-03, TYP-15, BHV-21 | 3 | ☑ |

## 16. AI interfaces (AIX)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| AIX-01 | PromptInput | Prompt input: attachments, commands, send/stop | FRM-08, FRM-22, ACT-02 | 2 | ☑ |
| AIX-02 | StreamingMessage | Progressively rendered response (Markdown, code) | TYP-17, DAT-17 | 2 | ☑ |
| AIX-03 | SuggestionChips | Suggested prompts/actions | SEL-11 | 2 | ☑ |
| AIX-04 | Citation | Number in an answer that leads to its source, with a preview | OVL-03, TYP-05 | 2 | ☑ |
| AIX-05 | ReasoningDisclosure | Reasoning of an assistant behind one line | DAT-14, TYP-17 | 3 | ☑ |
| AIX-06 | ToolCallView | Action of an assistant, its data and a question for a permission | DAT-14, DAT-19, DAT-17, ACT-01 | 3 | ☑ |
| AIX-07 | ResponseFeedback | Thumbs up/down, copy, regenerate | ACT-02, ACT-10 | 2 | ☑ |
| AIX-08 | ModelSelector | Choice of a model with a line about each | SEL-05, SEL-08, OVL-01, ACT-01, DAT-03 | 3 | ☑ |
| AIX-09 | AIGeneratingState | Place of a result being generated, with steps and Stop | FBK-09, NAV-08, FBK-08, ACT-01 | 3 | ☑ |
| AIX-10 | SourceCard | Source of an answer as a card | PRI-12, TYP-01, PRI-15 | 3 | ☑ |

## 17. Marketing and commerce (MKT)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| MKT-01 | Hero | Hero section: headline, text, CTA, media | TYP-02, TYP-01, ACT-01, ACT-15, PRI-16, BHV-23 | 3 | ☑ |
| MKT-02 | FeatureGrid | Feature grid with icons | PRI-04, PRI-15, TYP-02, TYP-01, TYP-05 | 3 | ☑ |
| MKT-03 | PricingTable | Pricing plans, billing period switch, highlighting | PRI-10, PRI-04, SEL-10, MKT-10, TYP-02, TYP-01, ACT-01, ACT-15, DAT-03, PRI-15, PRI-14, BHV-02 | 3 | ☑ |
| MKT-04 | Testimonial | Customer testimonial | TYP-08, DAT-01, TYP-01, PRI-10 | 3 | ☑ |
| MKT-05 | LogoCloud | Client/partner logos | PRI-03, MED-12, TYP-01, TYP-05, PRI-16 | 3 | ☑ |
| MKT-06 | CTASection | Call to action | TYP-02, TYP-01, ACT-01, ACT-15 | 3 | ☑ |
| MKT-07 | FAQ | Frequently asked questions | DAT-13, TYP-02, TYP-01 | 3 | ☑ |
| MKT-08 | NewsletterSignup | Newsletter signup | FRM-01, FRM-07, ACT-01, TYP-02, TYP-01, PRI-15 | 3 | ☑ |
| MKT-09 | ProductCard | Product card: image, price, rating, actions | DAT-06, PRI-16, PRI-15, MKT-10, SEL-15, DAT-03, TYP-01, TYP-13 | 3 | ☑ |
| MKT-10 | Price | Price with discount, currency, unit | TYP-13, TYP-01, PRI-14, DAT-03, BHV-14 | 3 | ☑ |
| MKT-11 | QuantityStepper | Quantity selection | ACT-02, TYP-13, BHV-02, BHV-12 | 3 | ☑ |
| MKT-12 | CartItem | Item of a cart: picture, price, quantity, removing | PRI-16, PRI-15, TYP-01, TYP-05, MKT-10, MKT-11, TYP-13, ACT-02, FRM-04 | 3 | ☑ |
| MKT-13 | CookieConsent | Cookie consent and settings | PRI-10, ACT-01, OVL-07, SEL-04, TYP-02, TYP-01, BHV-02, BHV-10, BHV-23 | 3 | ☑ |
| MKT-14 | AnnouncementBar | Short announcement at the top of the page | FBK-02, ACT-09, TYP-05, TYP-01 | 3 | ☑ |
| MKT-15 | MiniCart | Cart preview in a side panel | OVL-09, MKT-12, FBK-11, ACT-01, TYP-13, TYP-01, BHV-12 | 3 | ☑ |

## 18. Infrastructure / providers (SYS)

| ID | Component | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| SYS-01 | ThemeProvider | Applies tokens and modes (light/dark/brand) | FND-01, FND-02, FND-15 | MVP | ☑ |
| SYS-02 | LocaleProvider | Language, formats, text direction | BHV-14 | 1 | ☑ |
| SYS-03 | ErrorBoundary | Error capture with fallback UI | FBK-12 | 1 | ☑ |
| SYS-04 | SuspenseFallback | Unified loading state for async content | FBK-09, FBK-08 | 2 | ☑ |
| SYS-05 | ToastProvider | Toast queue and region | FBK-03 | 1 | ☑ |
| SYS-06 | OverlayProvider | Layer management, z-index, stack dismiss | BHV-03, BHV-05, FND-10 | 1 | ☑ |
| SYS-08 | DensityProvider | Density switch for a subtree | FND-14 | 2 | ☑ |

SYS-07 IconProvider was removed (2026-12-14): a project plugs in its own icon artwork through the `iconArtwork` adapter
of Icon (PRI-15), with the adapters for the whole app in one place (`MorphicalAdapters` / `provideMorphicalAdapters`).

## 19. Patterns and templates (PAT)

| ID | Pattern | Description | Depends on | Phase | Status |
|---|---|---|---|---|---|
| PAT-01 | Login | Sign-in (email/password, SSO, remember me) | FRM-01, FRM-06, FRM-09, ACT-01, FBK-01 | 2 | ☑ |
| PAT-02 | Sign-up | Sign-up with consents | PAT-01, SEL-01 | 2 | ☑ |
| PAT-03 | ResetPassword | Password recovery | FRM-01, FRM-12 | 2 | ☑ |
| PAT-04 | Two-factor auth | Verification by code | FRM-12 | 3 | ☐ |
| PAT-05 | Settings page | Settings page with sections | LAY-02, NAV-05, FRM-*, SEL-04 | 2 | ☑ |
| PAT-06 | Profile page | User profile | COM-08, FRM-23, DAT-08 | 3 | ☐ |
| PAT-07 | Data table page | Table with filters, search, bulk actions | DAT-16, DAT-24, ACT-12 | 2 | ☑ |
| PAT-08 | Detail page | Record detail with actions and tabs | NAV-20, DAT-08, NAV-05 | 2 | ☑ |
| PAT-09 | RecordForm | Record form with validation and saving | FRM-01, LAY-03 | 2 | ☑ |
| PAT-10 | Dashboard | Overview with KPIs, charts, activity | LAY-09, DAT-09, VIZ-01, DAT-10 | 3 | ☐ |
| PAT-11 | Search results | Results with facets and sorting | FRM-11, DAT-24, DAT-07, NAV-07 | 3 | ☐ |
| PAT-12 | Onboarding flow | First steps for a new user | NAV-09, OVL-12, MED-08 | 3 | ☐ |
| PAT-13 | Checkout | Cart → shipping → payment → confirmation | NAV-09, MKT-12, FRM-13 | 3 | ☐ |
| PAT-14 | ErrorPage | 404, 403, 500, maintenance | FBK-13 | 2 | ☑ |
| PAT-15 | File manager | File browsing, previews, uploading | DAT-12, DAT-16, FRM-22 | 3 | ☐ |
| PAT-16 | Chat app | Conversation list + thread + composer | COM-09, COM-02, COM-03, LAY-05 | 3 | ☐ |
| PAT-17 | AI assistant | AI chat, sources, tools | AIX-*, COM-02 | 3 | ☐ |
| PAT-18 | Notification settings | Matrix of channels × notification types | DAT-15, SEL-04 | 3 | ☐ |
| PAT-19 | Landing page | Hero, features, pricing, testimonials, FAQ, CTA | MKT-* | 3 | ☐ |
| PAT-20 | DestructiveConfirmation | Deletion confirmed by typing the name | OVL-08, FRM-06 | 2 | ☑ |

---

## Summary

| Category | Prefix | Count | MVP |
|---|---|---|---|
| Foundations (tokens) | FND | 18 | 12 |
| Behaviors | BHV | 24 | 11 |
| Primitives | PRI | 18 | 10 |
| Typography and content | TYP | 17 | 4 |
| Actions | ACT | 14 | 3 |
| Forms | FRM | 25 | 4 |
| Selection controls | SEL | 22 | 3 |
| Date and time | DTM | 13 | 0 |
| Navigation | NAV | 20 | 1 |
| Overlays | OVL | 14 | 4 |
| Feedback | FBK | 17 | 2 |
| Data display | DAT | 26 | 2 |
| Data visualization | VIZ | 13 | 0 |
| Media | MED | 12 | 0 |
| App layout | LAY | 10 | 0 |
| Communication | COM | 9 | 0 |
| AI interfaces | AIX | 10 | 0 |
| Marketing and commerce | MKT | 15 | 0 |
| Infrastructure | SYS | 8 | 1 |
| Patterns and templates | PAT | 20 | 0 |
| **Total** | | **325** | **57** |

## Next steps

- [x] Design a JSON Schema for the component spec (`core/schema/component.schema.json`): v0.1 draft, sample ACT-01 Button
- [x] Design a schema for `brand/seed.yaml` and token derivation recipes: v0.1, engine `npm run tokens`, see `docs/tokens.md`
- [ ] Design a schema for extensions (`extensions/overrides`, custom components)
- [x] Validator: schema, dependency existence, cycle detection, generation order: `npm run validate`, see `docs/component-spec.md`
- [x] Resolve dependencies on a later phase reported by the validator (FRM-22, FRM-23, FBK-11, MED-08, AIX-01)
- [x] Schema for behaviors (`core/schema/behavior.schema.json`): contract as rules, fixture, conformance
- [ ] Write the MVP specs (57 items) and verify generation: React + SwiftUI + Figma
  - [x] Layer 0: BHV-01/02/03/05/06/07/08/11, FND (recipes), PRI-13, PRI-14; also BHV-09 (layer 1) and PRI-01 (layer 2)
  - [x] Layer 1: BHV-04, BHV-10, PRI-12, TYP-01; also FBK-08 (moved to layer 2 because of FND-04) and NAV-05 (layer 3 because of BHV-09 and PRI-12)
  - [x] Layer 2: FRM-03, OVL-02, OVL-06, PRI-07, PRI-17, SEL-01, SEL-08, SYS-01, TYP-02, TYP-04; TYP-05 moved to layer 3
  - [x] Layers 3–7: all 57 MVP items have a spec (status ◐, awaiting review)
  - [ ] Review of the MVP specs (input from generation in `docs/review-mvp.md`)
  - [ ] Verify generation: React + SwiftUI + Figma (see `docs/targets.md`)
    - [x] Tokens: CSS variables and Swift constants (`npm run generate`, `npm run check:swift`)
    - [x] React: generator of CSS, contracts and tests from scenarios; PRI-12, PRI-15, FBK-08, ACT-01 pass (21/21)
    - [ ] React: the remaining 30 MVP components (translation of `scroll`, `resize`, `geometry`, `announced`)
    - [ ] SwiftUI: components and translation of scenarios to XCUITest
    - [x] Figma: variables and component sets (24 MVP components, 83 since D11, `build/figma/`, see `docs/targets.md`)
