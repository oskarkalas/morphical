# Component spec

How to write a component spec. Schema: [core/schema/component.schema.json](../core/schema/component.schema.json) (JSON Schema 2020-12, `specVersion: "0.1"`).
Sample: [core/components/ACT-01.button.yaml](../core/components/ACT-01.button.yaml).
Context: [generation-flow.md](generation-flow.md).

## Files

- **YAML** format (written and reviewed by people, supports comments). The schema is JSON Schema, so it validates both YAML and JSON.
- Location and name: `core/components/<ID>.<kebab-name>.yaml`, e.g. `ACT-01.button.yaml`.
- The first line `# yaml-language-server: $schema=../schema/component.schema.json` turns on completion and checking in the editor.
- The schema covers primitives, components, patterns and providers. Behaviors (BHV) have their own schema, see [Behavior spec](#behavior-spec-bhv). Tokens (FND) have no spec, recipes cover them.

## Sections

| Section | Purpose | Who reads it |
|---|---|---|
| `id`, `name`, `kind`, `version`, `phase`, `status` | Identity and lifecycle | validator, generators |
| `dependsOn` | Direct dependencies, concrete IDs (without `FND-*`) | validator → graph and generation order |
| `anatomy` | Named parts (`root` required), role, `parent`, `composes`, `presentWhen`, `repeat` | everything, part names are anchors |
| `props`, `events` | Public API | generators, Figma |
| `variants.axes` | Which props form variant axes | generators, Figma (variant properties) |
| `states` | Interaction states (`from`) and states from props (`when`), `priority`, `suppresses` | visual, a11y, conformance |
| `behaviors` | Headless behaviors used and their configuration (`config`: behavior option → constant, or `$prop` = binding to a prop, e.g. `isDisabled: $disabled`) | generators (D2) |
| `visual` | Binding of parts to tokens: `base` → `variants` → `states` | generators, **Figma round trip (D5)** |
| `a11y` | Role, accessible name, focus, keyboard, attributes, announcements | generators, conformance |
| `platforms` | Mapping to libraries (react, swiftui) and the Figma component set | generators |
| `conformance` | Platform-independent scenarios, `covers` names the invariants a scenario verifies | test generators |
| `rationale`, `invariants`, `mustNot` | Guardrails (D11): why, what always holds, what must never be done | the project's LLM, review, `project.mjs check` |
| `adapters` | Escape hatch (D13): typed extension points for code the manifest cannot express | the project's LLM, `project.mjs check` |
| `deviations` | Only in a project copy: deliberate departures from guarded entries, with a reason | `project.mjs check` |

## Conventions

**Dependencies** (`dependsOn` and the "Depends on" column in the catalog):

- Only what the component cannot be specified without belongs here: what it composes (`composes`), where it takes states or behavior from, which tokens it uses.
- **An optional extension from a later phase is not a dependency.** The component is first specified without it (for example as a slot with default content), and the extension is added as a minor spec version once the later component exists. Examples: EmptyState has a `media` slot with an icon, and the illustration comes later; ImageUpload has no cropping until ImageCropper exists.
- **A dependency that has no spec yet** (a later layer of the same phase) can be worked around the same way: the component is specified without it and the extension comes as a minor version. Example: Link (0.1) announced an external link only with hidden text and Checkbox (0.1) drew the check mark as its own part. In version 0.2 both moved to Icon (PRI-15). Use this only where the substitute fully meets the a11y contract.
- A native platform capability (e.g. dragging files from the OS) is not a dependency on a headless behavior. It belongs in `platforms`.
- An item must not depend on a later phase. The validator reports this as a warning.

**Names.** Component in PascalCase, parts, props and states in camelCase, events `onXxx`.

**Prop types.** `boolean`, `string`, `number`, `integer`, `enum` (with `values`), `list` (with `items: string | integer | number`; `number` for decimals such as a data series),
`node` (nested content) and `icon` (a name from the icon catalog, [icons.md](icons.md)). A `list` is an ordered list of values: selected keys
(Listbox, SEL-08), checked values (CheckboxGroup, SEL-02; ToggleGroup, ACT-05) or offered page sizes (Pagination, NAV-07).
Its `default` and values in `given` are YAML lists (`value: [email, sms]`); a condition can only test it for `null`.
Contracts type it as a read-only array (`readonly string[]`, Kotlin `List<String>`, Swift `[String]`), never as a
joined string.

**Empty values.** A controllable prop left out means uncontrolled. When a field can also be controlled and empty (a form
that starts without a date, a cleared number), the prop has `nullable: true` and `null` is that empty value. An event that
can report it types the payload with a trailing `?` (`payload: { value: string? }`, also `number?`, `integer?`, `key?`);
the validator then requires the prop to be nullable. A `list` needs neither, an empty list is its empty value. Contracts:
`string | null`, Swift and Kotlin `String?`.

**Dates and times** are strings in an ISO 8601 format without a time zone, never platform date objects: a date
`YYYY-MM-DD` (Calendar, DTM-01), a time `HH:mm` on the 24 hour clock (TimeField, DTM-04), a wall-clock moment
`YYYY-MM-DDTHH:mm` (DateTimePicker, DTM-08), a month `YYYY-MM` and a year `YYYY` (MonthPicker, DTM-09). Only an instant
that is shown (FormattedDate, TYP-14) carries an offset. A range (RangeCalendar, DTM-02; DateRangePicker, DTM-06) is a
`list` of two values, the start first, like the pair of numbers in RangeSlider (SEL-14); an empty list is no range.

**Conditions** (`presentWhen`, `when`, `suppressedWhen`, `skipWhen`, `exclude`): an object in which all keys must hold.

```yaml
{ loading: true }                     # equality
{ intent: { in: [primary, danger] } } # one of the values
{ leadingIcon: { not: null } }        # negation
{ $state: [disabled, loading] }       # active state (any from the list)
```

**Unset prop in a token reference.** When the prop in `$prop` has no value (no `default`), the property is not applied. That is why Box has no default spacing or background. In conformance this is verified with `expect: style, value: none`.

**Token references** in the W3C DTCG style: `"{radius.control.md}"`. A `$prop` segment is replaced with the current prop value, so
`"{color.intent.$intent.$emphasis.bg}"` for `intent: primary, emphasis: solid` means `{color.intent.primary.solid.bg}`.
The token recipe must then produce values for all axis combinations the spec refers to (the check belongs in the validator).
Besides tokens, only the layout keywords `fill`, `hug`, `none` are allowed. Specs contain no concrete numbers or colors.

**Style application order:** `visual.base` → `visual.variants` (in written order) → `visual.states` (by `priority`, higher wins).
A state listed in `suppresses` of another active state is not applied.

**Variant-dependent state.** A state style in `visual.states` has no condition on props. When a state should be drawn differently in different variants, introduce a derived state with a condition on both the state and the prop, with a higher priority:

```yaml
selected:         { from: BHV-09, priority: 30 }
selectedPill:     { when: { $state: selected, variant: pill }, priority: 32 }
```

Example: Tabs (NAV-05), where the selected tab has a background in the pill variant and only an underline in the line variant.

**A state the component measures itself.** A state that comes neither from props nor from a behavior, but from the
component's own runtime measurement (Sticky's `stuck`, set while it is pinned), names the component itself in `from`
(`stuck: { from: LAY-06 }`). Generators treat it like an interaction state: the implementation supplies it.

**Repeated parts.** An anatomy part can stand for each item of a collection (tab and panel in Tabs, a Listbox item) and has `repeat: true`. States such as `selected` or `disabled` then apply to a specific item: state styles on a repeated part are carried by the item (its `data-state`), not the root, and state conditions are evaluated with the component's props for each item separately. In a scenario, the item state is verified with a `state` assertion with `target` on a scene part (`{ expect: state, target: tabC, name: selected, active: true }`) and in addition with the abstract state that carries it for screen readers (`{ expect: attribute, name: selected }`).

**Part group.** When several parts are stacked or placed side by side differently from the root (title and message in Alert,
title and description in the Dialog header), the group is its own part with `role: container` and with `direction`, `gap` and `align` in `visual`.
Without it, each target invents the structure and spacing on its own (generation revealed this as a hard-coded 4 px on two targets and a different tree
on the third). A container without `align` is aligned `center`, so a column of texts needs `align: stretch`.

**Part tree (`parent`).** A part that does not sit directly in the root names its parent: `parent: content` (Alert title),
`parent: trigger` (Select chevron). Without it, the parent is the root. `parent: none` means outside the root: an overlay trigger,
a dialog scrim, a panel in a portal. The visuals of a part inside such a panel may depend on props and states: on the web the component puts
them on that part itself ([targets/react.md](targets/react.md)). The validator checks that the parent exists, the root has no parent and the tree has no cycle. React tests
verify the nesting in the DOM after each scenario, Figma in the layers of each variant (`mfStructure`). Parts of a nested component
(inside an instance or `composes`) are not listed.

**Overlay arrow** is an isosceles triangle, its base lies on the panel edge and its tip points to the anchor. `width` is the base
(`size.arrow.<size>.width`), `height` the height (`size.arrow.<size>.height`). On the start/end sides it is rotated by 90°.

**Visual properties** are shared by all platforms: `background`, `foreground`, `borderColor`, `borderWidth`, `radius`,
`paddingX`, `paddingY`, `gap`, `width`, `height`, `minWidth`, `minHeight` (a frame that grows with its content, TagsInput), `maxWidth`, `typography`, `iconSize`, `opacity`, `shadow`, `focusRing`, `transition`, `distance` (movement distance in a transition, `motion.distance.*`).
The value is a token or a layout keyword (`fill`, `hug`, `none`).

**Keyword properties** have no tokens, their value is a fixed word:

| Property | Values | Use |
|---|---|---|
| `direction` | `horizontal`, `vertical` | Stack, Inline |
| `align` | `start`, `center`, `end`, `stretch`, `baseline` | alignment on the cross axis |
| `justify` | `start`, `center`, `end`, `between` | distribution on the main axis |
| `wrap` | `wrap`, `nowrap` | Inline |
| `textAlign` | `start`, `center`, `end` | lines of text in a part (EmptyState); start and end follow the text direction |
| `textDecoration` | `underline`, `line-through`, `none` | Link; the original amount in Price (always also said in words) |

The value can also be `$prop` (e.g. `align: $align`): the value of the enum prop is used. The validator checks that all prop values are allowed words for the property. The `style` assertion in a scenario also accepts these words (`expect: style, property: direction, value: horizontal`).

**A conformance scenario** is a list of steps. A step is either an action (`do`) or an expectation (`expect`):

- actions: `render`, `unmount`, `setProps`, `press`, `longPress`, `secondaryPress` (the right button of a mouse or two fingers on a trackpad; capability `secondaryPointer`), `pointerDown`, `pointerUp`, `pointerLeave`, `pointerCancel`, `pressOutside`, `keyDown`, `type`, `paste` (`target` + `text`: clipboard text inserted in one step in place of the selection), `focus`, `blur`, `tab`, `hover`, `unhover`, `wait`, `scroll` (`target` + `to`: `intoView`, `outOfView`, `nearTop`, `nearBottom`, `nearStart`, `nearEnd`), `resize` (`width`: `narrow` 360 px, `medium` 768 px, `wide` 1280 px), `drop` and `chooseFiles` (`target` + `files`, see Files in scenarios), `drag` (`target` + `onto` or `toward`, see Dragging in scenarios); optionally `pointer` (input type) and `modifiers` (`shift`, `ctrl` = the platform's primary modifier, `alt`, `meta`)
- expectations: `event` (optionally `with` = payload), `attribute` (abstract state, see Accessibility semantics), `role` (abstract role), `accessibleName`, `focused`, `state` (`active` for a boolean state, otherwise `value`; optionally `target` = item), `present` (is in the tree), `visible` (is visible), `announced` (with `value: false` the text must not be announced), `style`, `geometry` (`relation` to `of`: `inside`, `above`, `below`, `before`, `after`, `sameWidth`, `centeredOn`; `of` is a part, a scene part or `viewport`)

Steps before `render` set up the scene and the window before the component mounts: a `resize` picks the window width
the component first measures, a `focus` on a scene part puts focus there before mount (so a scenario can check that
mounting moves focus, PageHeader `focusOnMount`, NAV-20, or leaves it alone). Such a scene part must not be a Tab stop
itself (`tabindex -1` on the web). `{ expect: focused, value: false }` also holds when the target is not in the tree.

`target` is the name of an anatomy part (default `root`), or of a test scene part (`fixture`) when the scenario needs elements outside the component: a child for Slot or surrounding elements for VisuallyHidden. A `node` prop in `given` then refers to a scene part (`children: child`). Scenarios with `expect: style` can also be verified in Figma. Runtime scenarios exclude Figma through `platforms.exclude`.

**External resources in scenarios.** A component that loads content by address (Image, PRI-16; Avatar, DAT-01) gets
named test sources in `given` that every harness resolves locally, never a network URL: `test-image-ok` loads a small
landscape (4:3) picture quickly, `test-image-missing` fails. For Embed (MED-05) `test-embed-ok` is a small page every harness serves itself. The fixture description names them, and a `wait` of
1000 ms covers either outcome.

**Files in scenarios.** A component that takes files (FileUpload, FRM-22) is tested with named test files every
harness creates locally: `test-file-text` (notes.txt, text/plain, 2 KB), `test-file-image` (photo.png, image/png,
200 KB) and `test-file-large` (video.mp4, video/mp4, 5 MB). `drop` drops them from the operating system on the target
(capability `fileDrop`), `chooseFiles` returns them from the file picker the target opens (capability `filePicker`;
the harness supplies the picker's result instead of the system dialog). Events carry them with the payload type
`files` (web `File[]`, React Native `{ uri, name, size, type }[]`, Swift `[URL]`, Kotlin `List<Uri>`); an adapter
that picks files returns `files` (asynchronously).

**Dragging in scenarios.** `drag` is one whole drag inside the app (reordering, resizing; files from the operating system are
`drop`): the pointer goes down on `target`, moves in small steps and is released. The destination is either `onto` (the
center of a part or scene part, measured when the drag starts, so a list that shifts under the pointer does not move it)
or `toward` (`start`, `end`, `up`, `down`: straight to the edge of the viewport, past every limit, so the expected value
is the limit). `release` says how it ends: `drop` (default), `hold` (the pointer stays down, the next steps see the drag
in progress, a `pointerUp` step releases it) or `cancel` (the system takes the pointer). `pointer: touch` drags with a
finger. The harness also sends the click a browser fires after the release, so a component that takes the end of a drag
for a press fails. It needs the capability `dragging`; swipes and pinches have no action yet. Examples: SplitView
(LAY-04), SortableList (DAT-21).

```yaml
- { do: drag, target: handleInbox, onto: itemArchive }
- { do: drag, target: handle, toward: end, release: hold }
- { do: keyDown, key: Escape }
- { do: pointerUp, target: handle }
```

**Formatted text in scenarios.** Numbers and dates (FormattedNumber, TYP-13; FormattedDate, TYP-14) are verified as
the accessible name with an explicit `locale` (and `timeZone` for an instant) in `given`, so the device does not
matter. Expected strings must contain only plain spaces: a format whose output has a no-break space (currency code,
the Czech group separator, a 12 hour clock before AM/PM) is not used as an expectation.

**Accessibility semantics (D8).** The spec describes accessibility with a platform-independent vocabulary (since `specVersion: "0.2"`; the current version is `"0.3"`, which adds the guardrails),
not the web vocabulary:

- **roles** (`a11y.role`, `{ expect: role }`): `a11yRole` in the schema: `button`, `link`, `image`, `progressBar`, `meter` (a level in a known range, not progress: web meter, React Native progressbar),
  `checkbox`, `switch`, `radio`, `radioGroup`, `slider`, `spinButton`, `textField`, `heading`, `tab`, `tabList`, `tabPanel`, `dialog`, `alertDialog`, `menu`, `menuItem`, `menuItemCheckbox`, `menuItemRadio`, `menuBar`, `tooltip`, `listBox`, `option`,
  `comboBox`, `list`, `listItem`, `table`, `row`, `columnHeader`, `rowHeader`, `cell`, `grid`, `gridCell`, `separator`, `group`, `article`, `navigation`, `region`, `banner`, `main`, `complementary`, `contentInfo`, `toolbar`, `tree`, `treeItem`, `none` (no role);
- **states** (`a11y.attributes[].name`, `{ expect: attribute, name }`): `a11yState`: `busy`, `checked`, `current`, `disabled`,
  `expanded`, `hidden`, `invalid`, `level`, `live`, `modal`, `multiSelectable`, `orientation`, `positionInSet`, `pressed`, `readOnly`,
  `required`, `rowCount`, `rowIndex`, `selected`, `setSize`, `sort`, `valueNow`.

`switch` is an on/off control with an immediate effect (Switch, SEL-04); it carries `checked` like a checkbox but is announced
as a switch. `radio` is one option of a `radioGroup` (RadioGroup, SEL-03) and carries `checked`; the group is one tab stop with arrow
keys. `slider` (Slider, SEL-13) carries its value as `valueNow`. `spinButton` (NumberInput, FRM-10) is an editable
exact number stepped with the arrow keys; it carries `valueNow` too (React Native and iOS adjustable, Android has no
counterpart and uses a text field). `pressed` is the on state of a toggle button (ToggleButton, ACT-04; FilterChip, SEL-11), which keeps the
`button` role; platforms without a pressed state carry it as selected (iOS) or checked (Android, React Native).
`alertDialog` is a modal dialog that requires a response (AlertDialog, OVL-08); iOS carries it as a system alert,
Android as a dialog. `menu` is a panel of commands (Menu, OVL-04) with `menuItem` items, `menuItemCheckbox` items in
mode multiple and `menuItemRadio` items in mode single; the checkbox and radio items carry `checked`. iOS and Android
have no menu role (the items are buttons), React Native has only `menuitem` (checkbox and radio items add `checked`).
`menuBar` (Menubar, NAV-13) is a row of `menuItem`s that carry `expanded` and open a `menu`; iOS and Android have no such role.
`table` (Table, DAT-15) holds `row`s of `cell`s; `columnHeader` and `rowHeader` cells name the cells of their
column and row. iOS has no table or row role (cells are read in order, headers carry the header trait), Android carries
the position through collection item info.
`grid` is an interactive two-dimensional widget navigated with the arrow keys (the month of Calendar, DTM-01) made of
`gridCell`s that carry `selected`; React Native and iOS carry a cell as a button.
`separator` is a passive divider, or the movable handle between two panes (SplitView, LAY-04), which is focusable and carries
`valueNow` (React Native and iOS adjustable). `positionInSet` and `setSize` give an item its place in the whole collection when
only a part of it is in the tree (VirtualList, DAT-20). In a grid (DataGrid, DAT-16) `rowIndex` and `rowCount` do the same for rows, both
counting the header row; `sort` on a column header is `ascending`, `descending` or `none` (it can be sorted, but is not). Native platforms have
no sort state, the direction is part of the header's name there.
`toolbar` is a row of actions with one tab stop and arrow keys (Toolbar, ACT-11); iOS and Android have no such role, the
actions are read as buttons in order.
`tree` (TreeView, DAT-12) holds `treeItem`s, rows of a hierarchy that carry `level`, `positionInSet`, `setSize` and, when they
have children, `expanded`; iOS and Android have no tree role (the rows are read as buttons or cells that expand).
`navigation` is a landmark around a set of navigation links (Pagination, NAV-07; Breadcrumbs, NAV-06; SideNav, NAV-02;
BottomNav, NAV-04), `region` a landmark for a section named by its heading (Section, LAY-03). The app frame has four more
landmarks: `banner` (the app's top bar, TopBar, NAV-01), `main` (the main content), `complementary` (an aside) and
`contentInfo` (the footer), the last three placed by AppShell (LAY-01). Landmarks have no counterpart on iOS and Android,
where the items, the headings and the order of the parts carry the structure. `current` marks the item that stands for where the user is (the current page in Pagination, the
active NavItem, NAV-10, the current step in Stepper, NAV-08); platforms without it carry it as selected.

The platform profile translates them for the target (`core/platforms/<id>.yaml`, see [targets.md](targets.md)): web `expanded` →
`aria-expanded`, iOS `disabled` → `isEnabled`. A new word in the vocabulary = a schema extension and a translation in all profiles
(or `{ na }` with a reason). Platform differences (keyboard, pointer) are not written into scenarios, the profile handles them; the exclusion
`platforms.exclude` is only for intentionally different behavior. General prose (descriptions, notes, scenario names) uses abstract words: roles and states from the vocabulary, relations
in words (name from the heading, the text describes the field, the trigger is linked to the panel). A concrete platform mechanism
(`aria-describedby`, `accessibilityLabel`) belongs in `platforms.<target>.notes`. A mention of `aria-*` outside `platforms`
is reported by the validator as an error.

`platforms.<target>.idioms` overrides the target profile's stack idioms for this one component (for example
`selector: { kind: attribute }` on Angular for a component that must sit on a native element). Keys are idioms of the
profile, values one of its options; the validator checks both. Use it rarely: the project's choice belongs in its copy
of the profile (`idioms.<name>.chosen`), see [targets.md](targets.md#platform-profiles-and-conformance-results-d8).

**Figma mapping (D5).** A generated element is recognized by its layer name (anatomy part), variant name (`intent=primary, emphasis=solid, size=md, state=hover`)
and component set description (`ACT-01 Button 0.1.0`), see [targets/figma.md](targets/figma.md).
The reverse import from Figma may change only values in `visual` (and tokens), never anatomy, props, a11y or conformance.

## Patterns (PAT)

A pattern (`kind: pattern`) is a whole screen or a dialog put together from components, such as Login (PAT-01) or DataTablePage
(PAT-07). It uses the same schema as a component. What it owns is the arrangement, the states of the screen (loading, empty,
failure), where the focus goes and the words, always as props with an English default the app can replace. What it leaves to the app:

- **data and calls**: the pattern reports events (`onSubmit` with the values) and gets back props (`submitting`, `errorMessage`);
- **addresses**: links are nodes from the app, the pattern knows no routes;
- **parts with their own rich interface** (a grid, a filter bar, pages) are nodes too. The pattern gives them a place and does not
  repeat their props.

## Guardrails (D11)

A manifest says not only what a component is, but what must never change when a model is asked for something else.
Example: [ACT-09.close-button.yaml](../core/components/ACT-09.close-button.yaml), [ACT-01.button.yaml](../core/components/ACT-01.button.yaml).

```yaml
rationale: Closing looks, works and is announced the same in every overlay, so people recognize it instantly.

props:
  label:
    type: string
    default: null
    change: fixed                 # fixed | extendable (default) | overridable
    rationale: The label only refines the name, the default comes from localization.

invariants:
  - id: name-always-present
    rule: The accessible name is always present, the label or else the localized Close.
  - id: fixed-look
    rule: The icon is close, the intent neutral and the emphasis ghost. No prop changes them.
    rationale: Composition narrows the choice on purpose, the less freedom the fewer surprises.

mustNot:
  - Expose icon, intent or emphasis as props.
  - Add visible text next to the icon.

conformance:
  - id: default-name
    covers: [name-always-present]
    steps: …
```

- **`invariants`** (`id`, `rule`, optional `rationale` and `verifiedBy`): what always holds. `verifiedBy: conformance`
  (default) requires at least one scenario with the invariant in `covers`, otherwise the validator fails: an invariant
  without a test cannot be locked. `review` is for structural rules no scenario can express. Behaviors use their `rules`
  the same way.
- **`mustNot`**: explicit prohibitions in plain language for whoever generates or changes the component. Prefer concrete
  ones that a reviewer can check in the code ("do not use the native disabled state while loading").
- **`rationale`**: one or two sentences of why, on the spec, invariants, props, events, states and parts. Write it where a
  request could reasonably go either way.
- **`change`** on props (behavior options), events, states and parts: what a project may do with the entry in its copy
  of the manifest (D9). `fixed` = stays as adopted (descriptions and rationale may change); `extendable` (default) = the
  existing definition stays, additions are allowed (enum values, keys); `overridable` = free. Mark as `fixed` what an
  invariant or the accessibility contract depends on.

In a project, `project.mjs check` compares a modified manifest with its adopted original (`morphical/origin/`). Invariants,
the scenarios that cover them, `mustNot` and `a11y` can only grow. A guarded change is accepted only as a deviation:

```yaml
deviations:
  - { path: props.label, reason: Our product copy says Close everywhere. }
```

Core manifests have no `deviations`; the validator rejects them.

**Adapters (D13).** What a manifest cannot express goes through a named extension point with a typed interface:

```yaml
adapters:
  iconArtwork:                    # Icon (PRI-15)
    description: The project's own artwork for an abstract icon name.
    params: { name: { type: icon, required: true }, size: { type: enum, values: [sm, md, lg] } }
    returns: node                 # node | boolean | string | number | files | void
    fallback: The icon set, the project's own drawing or the default one.
```

`async: true` on an adapter means that its implementation answers later (the contract types a promise): it opens system UI,
such as `datePicker` and `timePicker`. `returns: files` is always asynchronous.

A project copy adds `implementations: { react: custom/brand-icon.tsx }`; the file lives outside generated folders, and
`check` verifies it exists, is not a generated file and lists it. Core manifests declare adapters, never implementations.
The adapter interface is part of the component interface (a change makes dependents stale, D12). The generated contract
types it (`<Name>Adapters`) and the app plugs implementations in once near its root (`MorphicalAdapters`,
`provideMorphicalAdapters`, see the platform documents); every adapter is optional and the component uses the `fallback`
without it. Core adapters: `iconArtwork` (Icon), `logoArtwork` (Logo), `imageSource` (Image), `filePicker` (FileUpload),
`datePicker` (DatePicker, the system date picker on React Native), `timePicker` (TimePicker, the system time picker there),
`highlighter` (CodeBlock, the project's syntax highlighter), `illustrationArtwork` (Illustration, the project's drawings),
`shareSheet` (ShareButton, the system's share sheet), `embedView` (Embed, a web view on React Native), `animationPlayer`
(Animation, the project's Lottie player), `emojiNames` (EmojiPicker) and `iconNames` (IconPicker), names and key words in the
app's language. An app-wide setting the
project supplies as code is an adapter of the component that uses it, not a provider component (SYS-07 IconProvider was
dropped for `iconArtwork`).

A scenario tests the composed component with `adapters: [name]`: the harness plugs in the test implementation from the
fixture (React and React Native `fixture.adapters`, Angular a static `adapters` on the fixture class), which marks its
output as a fixture part named in `fixture.parts`, so a step can target it (`{ expect: present, target: artwork }`).
Without `adapters` every adapter is missing and the fallback runs. Plugging in test adapters is the `adapters` capability
of a target (`_capabilities.yaml`); a target without it skips such scenarios.

## Behavior spec (BHV)

Schema: [core/schema/behavior.schema.json](../core/schema/behavior.schema.json). Files: `core/behaviors/<ID>.<kebab-name>.yaml`, e.g. [BHV-01.interactions.yaml](../core/behaviors/BHV-01.interactions.yaml).

A behavior has no appearance, so it has no `anatomy`, `visual` or `a11y`. It describes a **contract**:

| Section | Purpose |
|---|---|
| `options` | Configuration from the component (same shape as `props`) |
| `state` | State the behavior exposes (`isPressed`, `selectedKeys`…). The component takes it over through `states.*.from` |
| `events`, `keyboard` | Events and handled keys |
| `rules` | Normative rules with IDs. `verifiedBy: conformance` (default) = at least one scenario must verify them (`covers`); `review` = structural rules and usage errors, verified in review |
| `fixture` | Test scene: named elements that `target` points to (every press/focus action must have a target) |
| `platforms` | Hints for targets, key = profile id from `core/platforms` (React Aria, native SwiftUI). With D6, recommendations for the project's LLM. Figma only a note, because a behavior shows up in Figma as state variants |
| `conformance` | Scenarios in the same language as for components, plus `covers` |

**Conventions for behaviors:**

- **No numbers in options.** Distances and durations are given as an enum (`none`/`sm`/`md`/`lg`, `fast`/`normal`/`slow`, `short`/`normal`/`long`) mapped to a token. The mapping is in the option description, e.g. `offset` → `{space.inline.$offset}` (BHV-04), `speed` → `{motion.duration.$speed}` (BHV-10), `timeout` → `{motion.hold.$timeout}` (BHV-22, how long a confirmation holds).
- **Input from the system as an option.** What the platform takes from the environment (reduced motion, text direction) is exposed as an option with the default `system`, so it can be set in `given` and verified by a scenario. Example: `reducedMotion: system | always | never` (BHV-10).
- **Timing in scenarios.** `wait` waits longer than the longest token value across all seeds (for transitions 1000 ms versus 420 ms). The scenario thus does not depend on the seed. The wait value also belongs in the `fixture` description.
- **What a scenario cannot do, review verifies.** Rules that cannot be verified by a scenario have `verifiedBy: review`: usage errors, structural rules and things the scenario language has no means for (RTL text direction, exact dimensions such as `availableHeight`). Scenarios can handle position, scroll and resize (`geometry`, `scroll`, `resize`), see BHV-04.
- **Fixture as a single scene.** All scenarios share one fixture. Different situations are set up with options in `given`, not with a different scene. That is why in BHV-04 the anchor is at the viewport edge and the side is chosen with `side`.

Token foundations (FND) have no spec of their own. They are covered by [recipes.yaml](../core/tokens/recipes.yaml) (section `covers`: FND → token groups) and their "conformance" is the contrast and reference checks in `npm run tokens`.

## What the schema checks and what the validator checks

**Schema** (one file): structure, types, allowed values, format of IDs and token references, `values` of enum props, shape of conditions and steps.

**Validator** ([tools/validate.mjs](../tools/validate.mjs)) checks relations across files:

```bash
npm run validate
```

```bash
npm run check
```

`validate` checks specs and the graph. `check` runs validation and then token derivation including the token reference check. Validator options: `--specs`, `--catalog`, `--phase MVP|1|2|3` (which phase to compute the order for), `--quiet`.

| Area | Checks |
|---|---|
| Catalog (CATALOG.md) | row shape, duplicate IDs, dependencies exist, no item depends on itself |
| Guardrails (D11) | every invariant (rule of a behavior) with `verifiedBy: conformance` is covered by a scenario (invariant without one = error, behavior rule = warning); `covers` names existing invariants or rules; no `deviations` and no adapter `implementations` in core manifests |
| Spec internals | schema; file name `<ID>.<kebab-name>.yaml`; conditions, `visual`, `a11y`, Figma and conformance refer only to existing props, parts, states and events; values in conditions and `given` match the type/enum; `default` matches the type; variant axes are enum/boolean; `$prop` in tokens is an enum; scenario IDs are unique; required props are in every `given`; keys of `platforms` and `platforms.exclude` are existing profiles; `platforms.<target>.idioms` names idioms of that profile with one of their options; `of` in a `geometry` assertion is an existing target or `viewport`, and relations other than `inside` have it; general prose (outside `platforms`) does not mention `aria-*` |
| Spec × catalog | ID is in the catalog, phase matches (name = warning); `dependsOn` contains everything the catalog lists and nothing outside the catalog; `composes` is directly in `dependsOn`; `states.*.from` and `behaviors` are among the dependencies directly or transitively; `behaviors.*.config` uses only existing behavior options and `$prop` refers to an existing prop; `$prop` on keyword properties is an enum prop with allowed values; the keyword in a `style` assertion belongs to the property |
| Graph | cycles (error); dependency on a later phase (warning); generation order layers for the chosen phase |
| Tokens | references exist in all modes after substituting all axis values, done by `npm run tokens` |

**The graph** is built from `dependsOn` for items that already have a spec, and from catalog dependencies for the rest. Wildcards in the catalog (`FND-*`, `TYP-01–10`) do not enter the graph and the validator lists them as ambiguous. The result goes to `build/graph.json`: layers (layer n depends only on layers < n, so items in one layer can be generated in parallel), nodes with dependencies and a link to the spec.

**The current order** is printed by `npm run validate` (layers, ✓ = the item has a spec). It is not copied into the documentation, because it changes with every new spec: once a spec refines the catalog dependencies, the item can move to a different layer.
