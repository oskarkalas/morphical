# Figma

Optional reference target (D7, profile `core/platforms/figma.yaml`). The shared generator contract and platform profiles
are in [targets.md](../targets.md).


The component library in Figma (role 2 in [generation-flow.md](../generation-flow.md), D5). The generator `tools/generate/figma.mjs`
writes Plugin API scripts to `build/figma/`. They run in the library file through Figma MCP (`use_figma`), the script content
is pasted unchanged. The limit for one script is 50,000 characters, the generator rejects a longer script.

| Script | Content |
|---|---|
| `tokens.js` | variable collections Primitives, Theme (Light, Dark, High contrast) and Dimension, text styles and effect styles |
| `cover.js` | the library's cover: the "Cover" page, first in the file (see Cover below); independent of the other scripts |
| `1-zaklad.js` | icons (the icon set, `Icon/<name>`), `_Slot`, PRI-15, FBK-08, PRI-07, PRI-10, TYP-04, FRM-03, FRM-04, OVL-06 |
| `2-akce.js` | ACT-01, ACT-02, ACT-09, TYP-05 |
| `3-formulare.js` | SEL-01, FRM-02, FRM-06, SEL-08, SEL-05 |
| `4-navigace-data.js` | NAV-05, DAT-06, DAT-14 |
| `5-overlaye.js` | FBK-01, OVL-01, OVL-02, OVL-07 |
| `6-states-layout.js` | FBK-02, FBK-11, FBK-12, LAY-03 |
| `7-navigation.js` | ACT-10, NAV-18, NAV-16, NAV-10, NAV-08, NAV-07 |
| `8-form-inputs.js` | FRM-10, FRM-22 |
| `9-text-status.js` | TYP-06, TYP-07, TYP-09, DAT-08, DAT-03, FBK-14, FBK-05, FBK-09, MED-12 |
| `10-media-toggles.js` | PRI-16, DAT-01, ACT-03, ACT-04, ACT-05 |
| `11-chips-selection.js` | SEL-04, SEL-11, DAT-04, DAT-05, SEL-10 |
| `12-groups.js` | FRM-05, SEL-02, SEL-03, FRM-08 |
| `13-field-variants.js` | SEL-06, FRM-07, FRM-09 |
| `14-search-slider.js` | FRM-11, SEL-13 |
| `15-menus-trails.js` | NAV-06, ACT-07 |
| `16-overlays-notices.js` | OVL-04, OVL-08, OVL-09, FBK-03 |
| `17-data-lists.js` | DAT-13, DAT-07, DAT-15, SEL-09 |
| `18-dates.js` | DTM-01, DTM-03, DTM-05 |
| `19-app-bars.js` | NAV-01, NAV-02, NAV-04 |
| `20-app-pages.js` | NAV-20, LAY-02, LAY-01 |
| `21-quotes-meters.js` | TYP-08, TYP-10, FBK-06, FBK-07, VIZ-08, MED-10 |
| `22-panes-lists.js` | LAY-04, DAT-21, DAT-20 |
| `23-action-bars.js` | ACT-06, ACT-08, ACT-11, ACT-12, ACT-14 |
| `24-results-loading.js` | FBK-04, FBK-10, FBK-13, FBK-17, SYS-04 |
| `25-codes-amounts.js` | FRM-12, FRM-13, FRM-14, FRM-15 |
| `26-tags-edits.js` | FRM-16, SEL-07, FRM-18, FRM-23 |
| `27-choices-ratings.js` | SEL-12, SEL-14, SEL-15, SEL-19 |
| `28-previews-sheets.js` | OVL-03, OVL-05, OVL-10, OVL-11 |
| `29-ranges-times.js` | DTM-02, DTM-04, DTM-09 |
| `30-range-time-pickers.js` | DTM-07, DTM-06, DTM-08 |
| `31-site-navigation.js` | NAV-14, NAV-19, LAY-08, NAV-11 |
| `32-rail-wizard-commands.js` | NAV-03, NAV-09, NAV-17 |
| `33-prose-code-stats.js` | TYP-12, DAT-17, DAT-09 |
| `34-people-activity.js` | DAT-02, COM-08, DAT-10, DAT-11, DAT-12 |
| `35-records.js` | DAT-16, DAT-24, LAY-05 |
| `36-chart-parts.js` | VIZ-09, VIZ-10, VIZ-01 |
| `37-charts.js` | VIZ-02, VIZ-03, VIZ-04, VIZ-05 (with the frame of VIZ-01) |
| `38-media.js` | MED-08 (with the drawings of the basic set), MED-03, MED-04 |
| `39-ai.js` | AIX-03, AIX-07, AIX-02, AIX-01 |
| `40-sign-in.js` | PAT-01, PAT-02, PAT-03 |
| `41-forms-errors.js` | PAT-14, PAT-20, PAT-09, PAT-05 |
| `42-record-pages.js` | PAT-07, PAT-08 |
| `43-embeds-frames.js` | MED-05, MED-06, MED-09, LAY-10 |
| `44-short-forms-sharing.js` | TYP-16, ACT-13, DTM-10 |
| `45-hints-presence.js` | COM-04, FBK-16, OVL-13, OVL-14 |
| `46-prices-calls.js` | ACT-15, MKT-10, MKT-11, MKT-14 |
| `47-marketing-bands.js` | MKT-01, MKT-02, MKT-06, MKT-08 |
| `48-customers-questions.js` | MKT-04, MKT-05, MKT-07 |
| `49-hierarchies-transfer.js` | SEL-16, SEL-17, SEL-18 |
| `50-products-cart.js` | MKT-09, MKT-12, MKT-15 |
| `51-pricing-consent.js` | MKT-03, MKT-13 |
| `52-pickers.js` | SEL-20, SEL-21, SEL-22 |
| `53-mentions-addresses.js` | FRM-17, FRM-25 |
| `54-signatures-cropping.js` | FRM-24, MED-11 |
| `55-menus-guides.js` | NAV-13, NAV-12, OVL-12, FBK-15 |
| `56-code-data.js` | DAT-19, DAT-18 |
| `57-panels-structures.js` | DAT-23, DAT-25, DAT-26 |
| `58-messages.js` | COM-07, COM-06, COM-01, COM-02 |
| `59-conversations.js` | COM-09, COM-03, COM-05 |
| `60-ai-sources.js` | AIX-04, AIX-10, AIX-05, AIX-09 |
| `61-ai-tools-models.js` | AIX-06, AIX-08 |
| `icons.js` | the icons the library does not have yet, and the project's own drawn into the existing ones ([icons.md](../icons.md)); group 1 and every instance of its icons stay. A project gets it from `morphical generate --target figma` |

Each group is one section on the "Components" page. **The order is binding:** later groups insert instances
from earlier ones (icons, Label, CloseButton, Option, Button, Checkbox, IconButton, Spinner, Image in Figure; within a group,
ToggleButton before ToggleGroup and Tag before RemovableChip). Rebuilding a group deletes and recreates its components, so
instances in later groups would point to deleted components. After regenerating group N, all groups after it are
run as well. Phase 1 components go into new groups appended after the MVP ones (6 onward), so building them leaves
groups 1–5 and their instances untouched.

**Reference library:** the maintainers' Figma design file "Morphical Library", public to view
([link](https://www.figma.com/design/bhmHSjhD5yerN2VVh03oqD/Morphical-Library), view only: nobody outside the
maintainers can edit it, so the reverse import below stays a review of the maintainers' own changes). Static previews of
every component set are on the component pages of morphical.io (exported after each rebuild, see `docs/site.md` in
the website repository). Built from scratch with the scripts above in order (2026-12-19 and 2026-12-20): the Cover page, the Components page with one section per group
(their names are in `tools/generate/figma.mjs`) and Figma's default empty page. A fresh file needs no preparation: `tokens.js` creates the collections and
styles, the group scripts create the Components page and their sections.

A change only in tokens (a new token, a different value) needs only `tokens.js`: the script updates variables and styles in place
(by name), creates missing ones, and component bindings stay. Groups are rebuilt only when a spec, a builder
or the runtime layer changes. A set that only gets a hidden layer behind a new BOOLEAN property (Option with a description, AvatarGroup with
the dots of the states) can be changed in place instead of a rebuild: add the layer to every variant as the builder would, move existing nodes instead of
making them anew, and the instances in later groups stay valid. Check after an update: the number of sets and of bindings to nonexistent variables (0).

## Cover

`cover.js` puts a "Cover" page first in the file with one 1920 × 960 frame (Figma's thumbnail size): the library name
from the seed (`brand.name`) in its display typeface (`typography.fontFamily.display`, Inter when Figma does not have
it), "Component library" under it, then the Morphical butterfly in Figma colors and "Built with Morphical", linked to
morphical.io. It is the `platform` theme of the badge for `figma` ([brand.md](../brand.md)) at cover size, in fixed colors
(paper on ink), so the attribution looks the same in every library. A run replaces the frame, it duplicates nothing.

The script also tries to make the frame the file thumbnail (`setFileThumbnailNodeAsync`). The Figma MCP host refuses
that API, and the script goes on without it: a file with no thumbnail set by hand takes its thumbnail from the first
page, which is the cover. If the file already has a thumbnail chosen by hand, right-click the frame → Set as thumbnail.

## Template and LLM

- **Runtime layer** `packages/figma/runtime.js` (maintained by hand, minified into the scripts): loading variables and styles,
  computing variants (axes × states, active states with suppression as in the contract), composing the style from `visual`, mapping
  properties to Figma (`mfApply`), helpers for builders (`frame`, `text`, `icon`, `instance`, `slot`, `rect`, `arrow`),
  assembling a component set with properties (`mfBuild`, `mfComposite`) and the scenario check (`mfVerify`).
- **Contract** (template): from each spec, the script gets `anatomy`, `props`, `states`, `visual`, `variants`, `figma`
  and the scenarios usable in Figma (`figmaScenarios`).
- **Builders** `packages/figma/components/<Name>.js` (LLM, header `@morphical-generated <ID> <Name> <version> inputs:HASH`,
  `npm run stamp`): they compose the layer tree of one variant. Options `preview` (sample values), `axes`, `previewWidth`,
  `setName` and `rootPart` (a set for a repeated part, Option and Tab), `composite` (a composite component from instances of a set),
  `verifyState`. `npm run generate` reports stale and missing builders as for the other targets.
- **Item states without a set:** when a repeated part's state (a step's status in Stepper, the current page in Pagination)
  has no state axis in the spec, the builder draws each item with its own helper,
  `mfHelper(h.spec, builder, { props: h.props, axes: {}, state, active: [state] }, [])`, so the item gets that state's style.
- **Composed components:** a part that `composes` another component takes the composed component's look where the
  spec's own `visual` does not restyle it. In the same script the builder reads it with `mfStyle(SPECS[id], …)` (ErrorState
  from EmptyState); otherwise it binds the composed spec's tokens itself (CopyButton from IconButton, Banner from Alert).
  A composed component without a Figma builder yet (Badge in NavItem) is drawn from the part's own tokens; one whose
  set lies in an earlier group but whose spec is not in the script (TextField's field frame in NumberInput, FormField's
  column in FileUpload) gets that spec's tokens bound by the builder.
- **Axes beyond the spec:** a builder may list `axes` itself when a scenario needs a prop the spec does not make an
  axis (CheckboxGroup `orientation`, PasswordInput `strength`); otherwise the scenario would be skipped.
- **States of a repeated part:** when the set of a repeated part has states the spec's `stateAxis` does not list, the builder
  lists them in `states` (RatingStar: half, filled).
- **A repeated part with a composite:** for a set of a repeated part (`rootPart`) with a `composite`, a scenario step
  on `root` is read from the composite (SegmentedControl's track), steps on the repeated part from the set's variant
  (`verifyState`). The composite places its instances under a part name without style (`item`) and renames them, so
  the repeated part's own style (Segment's `background: none`) does not override the instance's state fill.
- **Instance properties from the composing spec:** `h.instance(…, { props })` skips a property whose value is
  `undefined` (a prop the composing spec does not define, Label's `required` in SearchInput), so the instance keeps its
  default; Figma's `setProperties` rejects `undefined`.
- **A component in a fixed mode:** Lightbox is always dark, its builder sets the Dark mode of the Theme collection
  (`MF.theme`) on the root with `setExplicitVariableModeForCollection`; its tokens stay the ordinary ones.
  An instance override keeps the stored light color and Figma draws that one: the builder stores the resolved dark color
  in the paint (the arrows).
- **A field nested in a fieldset:** DateRangePicker and DateTimePicker compose DateField, DatePicker and TimePicker and have
  their own error and helper text, so the builder hides the nested ones in every instance.
- **Item sets beside the component:** NavigationRail, NavigationMenu and CommandPalette build the sets of their repeated
  parts themselves ("NavigationRail Item", "NavigationMenu Button" and "NavigationMenu Link", "Command"), as BottomNav does,
  because the items need their own TEXT and INSTANCE_SWAP properties. These sets are not part of the reverse import.
- **A state axis for a size class:** a builder lists a size class state in `states` when both looks belong in one set
  (Footer `stacked`, Wizard `compact`); `state=default` is the wide one.
- **A line on one side:** the builder unbinds `strokeWeight` and binds only that side's weight (TableOfContents'
  link at the start, CommandPalette's field at the bottom). `mfRead` does not read such a `borderWidth`.
- **A sample of a composed set that does not fit:** Wizard has three steps, the Stepper sample four: the builder hides
  one in the instance and overrides the other labels and numbers.
- **A part present only with a list prop** (`presentWhen: { presets: { not: null } }`): the preview has no list, so the
  builder passes `presence: true` to draw it.
- **Swapping an icon drops its recolor:** setting an INSTANCE_SWAP property of a composed instance (Button's
  `trailingIcon`), even to the icon it already shows, resets the icon's color to the icon component's own. Only turn on
  an icon that is already the default (MenuButton's chevronDown); a swapped icon needs its color set again.
- **No builder:** components without their own look get none: PRI-18 Show (not a component, designers place content per
  frame width), LAY-06 Sticky and PRI-11 ScrollArea (a frame with Fix position when scrolling, or Clip content and
  prototype scrolling), TYP-11 Truncate (a text layer with Truncate text). By their specs also FRM-01 Form (composed
  from fields), TYP-13 FormattedNumber, TYP-14 FormattedDate and TYP-15 RelativeTime (text layers), SYS-02 LocaleProvider, SYS-03
  ErrorBoundary (its fallback is ErrorState), SYS-05 ToastProvider (a frame of stacked Toast instances), SYS-06
  OverlayProvider, NAV-15 ScrollSpy (behavior only, TableOfContents shows its result) and TYP-17 Markdown (its output is
  Prose with the text components).
- **A TEXT property flattens colored ranges:** binding a text layer to a component property drops `setRangeFills`, so
  CodeBlock's code has one color, as without a highlighter. The `color.syntax.*` variables are for designs that detach it.
- **A TEXT property shares the underline:** all text layers bound to one component property have the same underline, setting it on
  one changes the others, and binding can drop it (`mfBuild` puts it back). A text that must look different in one variant
  stays unbound (the short form in Abbreviation's full variant).
- **A code or drawing as one vector:** QRCode's modules are a flattened SVG path, so the layer `modules` is a VECTOR and its
  `foreground` is read from the fill. The code in the library is a real one (the address of the website), kept in the builder as one
  number per row.
- **Colors that are data:** the gradients of ColorPicker, its swatches and the sample picture of ImageCropper are plain paints, not
  variables. The thumb of a composed Slider cannot be moved in an instance, so the sample color has the hue that lies under it.
- **Combinations without a variant:** `variants.exclude` of the spec leaves them out (DeviceFrame has no landscape browser window). `exclude` of a
  builder does the same for a value that only the code knows (`layout: auto` of DiffViewer).
- **Focus ring of a filled frame that does not clip:** Figma drops the spread shadow there. The builder asks for the ring as a layer with
  `mfRing(node, token, true)` (the card of OrgChart, whose number lies over its edge).
- **A vector with a translucent color** is filled with `mfFill`, which sets the opacity from the variable; a plain bound paint is opaque (the scrim of
  Tour).
- **`root` inside a composite:** when a composite shows more than the component (a menu bar with an open menu, the bell with its panel), its layer
  `root` is the one the scenarios of `root` read.
- **No set:** Countdown is a text and Masonry only a layout, so neither has a set in the library.
- **Fixture names in a composite:** for a set of a repeated part with a composite, a scenario target that is not in
  the variant (Calendar's `day16`) is looked up in the composite, so the composite names its instances after the
  fixture (`day1` … `day31`).
- **A fill over a Button instance renders black:** replacing an instance's fill with a paint bound to a variable keeps
  the binding but draws the paint's fallback color (black). Copy the variant's own paint instead
  (`confirm.fills = confirm.mainComponent.fills` in AlertDialog), or avoid overriding the fill.
- **A swapped slot keeps its size:** swapping a slot instance (`_Slot`, Popover's `content`) for a larger component
  keeps the slot's width, and resizing the swapped layer is ignored. To place a real component in an overlay from an
  earlier group, draw the panel as a frame from that spec's tokens and instance the component inside it (DatePicker,
  Combobox).
- **Nested instances after a swap:** a swap renames the layer; find the nested instance by its component properties
  (the one with an `icon` property), not by name. `isExposedInstance` cannot be set from a builder (the node is not
  inside a component yet when `build()` runs), so a composed control's labels are text overrides on the instance.
- **Texts of a composed instance:** `mfText(instance, layer, text)` overrides one text inside an instance (the labels of a pattern's
  fields and buttons). A state of a given text (`when: { errorMessage: { not: null } }`) is drawn too, the prop then reads `…`.
- **Children of a hidden instance cannot be found:** `findOne` and `findAll` return nothing inside an instance that is
  hidden (behind a BOOLEAN toggle). Show it while working on it, then restore its visibility (TopBar's menu button,
  Carousel's play button). The same goes for a hidden layer inside a visible instance (ChartLegend's `value`): set
  `figma.skipInvisibleInstanceChildren = false` for the search and restore it afterwards.
- **Boolean axes only from the spec, no builder state axes:** a boolean prop listed in `variants.axes` is an axis with the
  values false and true (FAB `extended`, LoadingOverlay `loading`); one that only shows a part stays a BOOLEAN property.
  A builder cannot add a state axis,
  so TopBar `menu` and PageHeader's slots are BOOLEAN toggles, BottomNav builds its own "BottomNav Item" set with the
  item states, and AppShell's narrow size class is a composite ("AppShell narrow") next to the wide component.
- **iconSize on a composed control:** Figma does not let an instance override the size of a layer inside it (binding
  or resizing the icon layer of an IconButton instance is silently ignored, also after an instance swap). A part that
  composes a control and sets its own `iconSize` (NumberInput's step buttons) is therefore drawn as a frame from the
  composed spec's tokens with an icon layer named `icon`, and the builder binds that layer's size (`h.bindSize`). The
  scenario check and the reverse import read `iconSize` of a frame part from its `icon` layer (the frame's own width
  stays the control size).
- **A ring arc from a stroke:** a part drawn as an arc with a border (ProgressCircle's `fill`) is an ellipse with
  `arcData` and `innerRadius: 1` (Figma's ratio 100 %), so only the arc's stroke shows and no wedge lines to the center.
  Its stroke is centered and the ellipse inset by half the stroke weight, so it lies on the track's inside stroke; the
  sweep is the preview value (the start at the top is `startingAngle: -π/2`, angles run clockwise).
- **Chart geometry:** a series drawn from sample data (Sparkline) is a vector path (`vectorPaths`, coordinates
  normalized to the layer's origin, then positioned) with `SCALE` constraints in a root frame without auto layout, so
  it follows the size tokens. An open path only takes a center stroke: the builder resets `strokeAlign` after `mfApply`
  and insets the points by half the stroke so the line stays inside the plot area.
- **A builder used by another group:** the option `with` of a group in `tools/generate/figma.mjs` puts another component's builder
  and the part of its contract a style needs into the script without building the component again. The four charts draw
  their frame with `chart()` of ChartContainer's builder this way.
- **Layout of a set:** the columns are the states. A set without a state axis has the values of its last axis in columns (the
  charts: `size`), so many variants do not make one long column. Sets built before 2026-12-30 get this layout with their next rebuild.
- **Chart marks:** lines, areas and slices are named after their series or category (`lineVisits`, `sliceDirect`), as in the
  fixtures. They have `SCALE` constraints, so the plot can be stretched. A grid line is a frame with one stroked side, a bar
  has square corners at the baseline and its thickness is read from `size.chart.bar.maxWidth`.
- **Illustrations:** the option `illustrations` puts `core/illustrations/basic.json` into the script. The builder imports each
  drawing as SVG with marker colors and replaces them by paints bound to `color.illustration.*`; it also makes one component per
  drawing (`Illustration/<name>`) above the set.
- **A boolean that changes the look without a layer:** a boolean prop in `booleanProps` that only changes a style
  (Sparkline's `fullWidth` → `width: fill`) has no layer to toggle, so no BOOLEAN property is created and its look is
  not in the library. `mfVerify` treats such a prop as free when the set has no property of that name, so a scenario
  that sets it is skipped, not failed (Sparkline `full-width`).

## Mapping

- **Variants:** axes from `variants.axes` (otherwise enum props that affect appearance), states from `figma.stateAxis` as the `state` axis.
  Variant name `size=md, state=hover`.
- **Component properties:** `figma.textProps` → TEXT, `figma.booleanProps` → BOOLEAN, `figma.instanceSwapProps` and slots
  (`node` props) → INSTANCE_SWAP on `_Slot`. A part with `presentWhen` depending on such a prop gets a BOOLEAN
  `show <prop>` (or the boolean prop directly).
- **Values:** tokens are always bound variables (colors, dimensions, spacing, radius, stroke width, opacity) or styles
  (typography, shadow). The focus ring is a shadow with the `focus/ring/*` variables, on a frame without a fill a stroked layer (Figma specifics). `fill` → FILL in auto layout, `hug` → HUG.
- **Description:** the element's identity is the layer name (anatomy part) and the variant, the component set description carries `ID Name version`.
  MCP does not support plugin data.

## Scenario check

After assembly, `mfVerify` goes through scenarios with `style` and `present` expectations. It finds the variant by `given` (axes, state from `when`
or a behavior state, e.g. `checked: true` → `state=checked`) and reads the bound variables and styles back as `{token}`.
A scenario is skipped only when `given` contains a prop that changes appearance and is not an axis, a state, a component
property or one of `figma.unsupportedProps` (those have no Figma counterpart; the library shows their representative
look, e.g. Image's picture for any `src`). `justify` is read from the primary axis alignment of an auto layout frame.
A part hidden behind a BOOLEAN property counts as present when the scenario expects `true`.
`textAlign` is read from the first text layer of the part (`textAlignHorizontal`; a container passes it down to its
text layers like the foreground). `fill` is read from FILL in auto layout, from an absolute layer stretched by its
constraints (an indicator bar) and from a root layer with a fixed width that no token binds (a variant has no parent to
fill, `mfSize` gives it the preview width).
`mfStructure` additionally verifies the part tree in each variant by `anatomy.parent` (result `structure`, empty = OK).
Layers inside nested instances and parts the builder does not draw are skipped.

## Reverse import (role 3)

A designer's changes in the library reach the project through a review diff, never directly (D3, D5).

1. Next to the assembly scripts, `npm run generate` also writes the comparison scripts `build/figma/import/tokens.js` and
   `build/figma/import/<group>.js`. They change nothing and are pasted into `use_figma` unchanged, like the assembly scripts.
2. **Tokens** (`import/tokens.js`): variables of all modes and text styles in Figma against the values from the tokens. It reports changed
   values (aliases as `@name`), missing and new variables.
3. **Components** (`import/<group>.js`, `mfImport`): the builder reassembles each variant from the current spec
   (virtually, deleted after reading) and compares it with the variant in the library. Both sides are read the same way (`mfReadFull`:
   the token, and when the binding is missing, the raw value `raw:14`), so a difference is always a real change. The foreground and typography
   of a container are read from its own text, not from text in a nested instance. It reports value differences per part (the same
   difference in all variants as `*`), missing and new variants, new layers and the spec version the set was built from
   (the set description). Composite components (`composite`) are not compared, they consist of instances of a compared set.
4. The results from `use_figma` are saved to `build/figma-import/` (`tokens.json`, `<group>.json`) and
   `npm run figma:import` writes `build/figma-import/review.md` from them: for tokens, an entry in `overrides` in the seed,
   for components, the source of the value in the spec (`visual.base…`, `visual.variants[i]…`, `visual.states…`) and a proposal
   (a new value, an exception for a variant, for a raw value the tokens with the same value).
5. After approval: `npm run figma:import -- --apply` writes the token changes to `brand/seed.yaml` (only the `overrides` block),
   component changes are written to the spec by hand (new version, regeneration of implementations, see CLAUDE.md). Structural
   changes (new variant, layer) are a spec change proposal for review. Then build and rebuild the library.

**Conflict:** a set built from a spec version older than the current one has differences that may not come from the designer. The review
diff marks it, a set without differences is only listed as "built from an older spec". For tokens a conflict cannot be detected
(the library does not carry a token version): the import assumes that the variables in Figma come from the current seed.

## Figma specifics

- **A focus ring on a frame without a fill does not show as a shadow:** Figma draws the spread only around a visible
  fill (a transparent or missing one draws nothing, a stroke does not help). The runtime (`mfRing`) therefore draws the
  ring of such a frame (ghost and outline Button, Tab, Link, NavItem, a sortable row's handle …) as an absolute layer
  `focusRing` stretched over it, with an outside stroke bound to `focus/ring/*`; the frame keeps its own border and
  its parents stop clipping. Filled frames keep the shadow. The ring lies outside the frame either way, so the runtime turns
  off `clipsContent` on every parent of a frame with a focus ring.
- A variable bound to opacity is read in percent (0–100). The token generator therefore converts `opacity.*` to percent.
- Text in a nested instance cannot be bound to a component property ("Cannot set component property references on instance
  sublayer"). The builder only overwrites the instance text.
- Rotation goes counterclockwise around the top left corner. The overlay arrow (`h.arrow`, a triangle from a polygon)
  is therefore positioned after rotation by `absoluteBoundingBox` (`mfArrow`). A triangle made of a polygon fills only
  three quarters of its box, so the box is pushed under the edge of the panel by the last quarter; without it a gap shows.
- A root with HUG and a child with FILL collapses to zero width. `mfHugFill` gives it the fixed width `previewWidth` (default 320).
- `clientStorage` and `setPluginData` do not work in MCP.
- Swapping a nested instance through an INSTANCE_SWAP property renames the layer to the new component (`icon` becomes
  `Icon/plus`), and the size of a layer inside an instance cannot be overridden (see iconSize on a composed control).
- A paint bound to a color variable takes its opacity from the variable's alpha (a transparent token = opacity 0), except
  when it replaces the fill of an instance whose variant already had a fill: it then stays opaque (a ghost Button drawn
  black). `mfFill` sets the opacity from the resolved value (`resolveForConsumer`).
- A cloned variant (`clone()` of a component inside a set) loses the references to the component properties
  (`componentPropertyReferences`). When a state is added to a set in place, copy them layer by layer from the source variant,
  otherwise the BOOLEAN and INSTANCE_SWAP properties do nothing in the new variant.
- A state that builds on another state (`when: { $state: … }`, MasterDetail `detailOnly` on `narrow`) is not in `h.is()` of
  its own variant, because only one state of the axis is active. The builder reads `h.state` instead.
- A set that grew in place can reach into the next section: widen the section and move the sections to its right, or the
  first section to the left.
- A text layer has no minimum width (`setBoundVariable` throws): the part is a frame around the text (QuantityStepper's `quantity`).
- A hugging frame spread to its ends (`justify: between`) drops its gap: such a builder aligns the frame to the start (Testimonial).
- A frame that hugs its width cannot wrap, so Price's row is `NO_WRAP`.
