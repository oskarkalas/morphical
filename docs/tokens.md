# Seed and tokens

How brand decisions become a token set. Step 1 of the build in [generation-flow.md](generation-flow.md).

```
brand/seed.yaml ──► core/tokens/recipes.yaml ──► build/tokens/<brand>/<mode>.json
  (WHAT the brand wants)  (HOW tokens are made from it)  (light, dark, highContrast)
                                  │
                                  ├─ contrast checks (WCAG)
                                  └─ check of references from component specs
```

Run:

```bash
npm run tokens
```

Options: `--seed`, `--recipes`, `--specs`, `--out` (paths relative to the current folder, so it can also run from a project, D9). Exit code 1 = error (seed does not match the schema, unresolved alias, low contrast, missing token).

## Seed

Schema: [core/schema/seed.schema.json](../core/schema/seed.schema.json). Sample: [brand/seed.yaml](../brand/seed.yaml).

| Key | What it sets | Default |
|---|---|---|
| `color.primary` | The brand anchor color (required): hex, or `{ value, anchorStep }` | – |
| `color.neutral` | Hex, or `{ chroma }` = gray tinted with the primary hue | `{ chroma: 0.015 }` |
| `color.danger` / `success` / `warning` / `info` | Anchors of status colors, same shape as primary | red / green / amber / = primary |
| `color.accent` | Second brand color (highlights, badges, decoration), same shape as primary. Palette `color.palette.accent.*` and intent `color.intent.accent.*` | = primary |
| `typography.fontFamily` | `sans` (text, labels), `mono` (code), `display` (headings, without it = `sans`) | system fonts |
| `typography.baseSize`, `scaleRatio` | Type scale | 16 px, 1.2 |
| `typography.weights` | regular / medium / semibold / bold | 400 / 500 / 600 / 700 |
| `shape` | `sharp` · `soft` · `round` · `pill` | `soft` |
| `density` | `compact` · `comfortable` · `spacious` | `comfortable` |
| `motion` | `none` · `snappy` · `standard` · `expressive` | `standard` |
| `elevation` | `flat` · `subtle` · `pronounced` | `subtle` |
| `icons` | Icon set (`morphical`, or `project` = only your own drawings, [icons.md](icons.md)) and stroke width | `morphical`, 1.75 |
| `modes` | Generated modes; light is required. The core generates all three, a project (`project.mjs generate`) only these | `[light, dark]` |
| `contrast` | `AA` (4.5:1) or `AAA` (7:1) for text; highContrast always 7:1 | `AA` |
| `overrides` | Direct token override (also for a single mode). An approved import from Figma writes here (D5, `npm run figma:import -- --apply`) | `{}` |

The grid is fixed at 4 px in the recipe. Size variability is handled by `density`, not by changing the grid.

## Recipes

The file [core/tokens/recipes.yaml](../core/tokens/recipes.yaml) is declarative (D1: templates, no LLM).

**Palettes.** For each anchor, `color.palette.<name>.<50–950>` is generated in OKLCH. Hue and chroma come from the anchor, lightness is a fixed table per step (`palette.lightness`) and chroma is multiplied by a curve (`palette.chroma`). Thanks to the fixed lightness, the same steps of different colors have similar contrast, so the same mapping works for all intents. Colors outside sRGB are clamped by reducing chroma.

**Exact brand color (`anchorStep`).** An anchor given only as hex sets hue and chroma, but the palette steps take lightness from the table. The brand color therefore may not appear exactly in the palette. With `{ value, anchorStep }`:

```yaml
primary: { value: "#4F46E5", anchorStep: 600 }   # color.palette.primary.600 = #4F46E5 exactly
primary: { value: "#4F46E5", anchorStep: auto }  # the step with the closest lightness
```

- The chosen step is exactly `value`.
- The lightness of the other steps is remapped piecewise linearly: the ends 50 and 950 stay, the steps between them shift smoothly. The mapping is monotonic, so the step order is not broken. Chroma is normalized to the anchor step.
- Choose the step the recipe actually uses for the brand surface. Solid in light mode is `600`.
- When a step shifts lightness by more than 0.06 and another step would fit better, the engine prints a warning with the recommended step. The contrast check decides, though: an anchor that breaks readability stops the build.
- A color with lightness outside the palette range (e.g. white) is an error.

Example: yellow `#FACC15` with `anchorStep: 600` triggers a warning ("step 200 fits best") and 31 contrast failures. With `auto` it lands on step 200 and only 2 checks fail in dark mode (soft text on a pressed surface 4.48 / 4.5). Very light brand colors will need a recipe change or an override.

**Rules** (`rules`) are applied in order, a later one overwrites an earlier one on the same path:

```yaml
- type: color                  # token $type (DTCG)
  each: intents                # or { size: [sm, md, lg] }, combination = Cartesian product
  set:
    color.intent.$intent.solid.bg: { light: "{color.palette.$palette.600}", dark: "{color.palette.$palette.400}" }
```

The value can be:

| Shape | Example |
|---|---|
| alias | `"{color.palette.neutral.900}"`, also a field of a composite token `"{focus.ring.default.color}"` |
| literal | `0.4`, `"#FFFFFF"`, `[0.2, 0, 0, 1]` |
| value from the seed | `$seed.typography.fontFamily.sans` |
| per mode | `{ light: …, dark: …, highContrast: …, default: … }` |
| function | `{ fn: choose, by: [$seed.density, $size], values: {…} }` |
| composite token | `{ fontFamily: …, fontSize: …, fontWeight: … }` |

Functions:

- `choose { by, values }`: picks from a table by value (or a path of values). This is how `shape`, `density`, `motion` and `elevation` reach the tokens.
- `grid { units }`: units × 4 px.
- `typeScale { step }`: `baseSize × scaleRatio^step`, rounded.
- `pickContrast { bg, candidates, min = 4.5 }`: the first candidate with enough contrast against `bg`. That is why a yellow or light intent automatically gets dark text.
- `alpha { color, amount }`: transparency.
- `oklch { hueFrom, hueShift, lightness, chroma }`: a color at a given OKLCH lightness and chroma with the hue of
  `hueFrom` shifted by `hueShift` degrees (clamped to sRGB by chroma). The data-viz series use it, so they follow the
  brand hue but keep an equal visual weight.

**Checks** (`checks.contrast`): foreground × background pairs, level `text` (4.5 / 7) or `nonText` (3). A transparent background is composited over `over` (the page background). It covers text on surfaces, borders, the focus ring, the primary solid color against the page (the on track of a Switch, the border of an on ToggleButton or FilterChip) and all combinations of intent × emphasis × state (default, hover, pressed).

## What is produced

Overview of groups (seed `default`, 573 tokens in each mode):

| Group | Tokens |
|---|---|
| `color.palette.*` | 7 palettes × 11 steps (primary, neutral, danger, success, warning, info, accent) |
| `color.bg / fg / border / overlay` | semantic surfaces, text, borders, scrim |
| `color.intent.<intent>.<emphasis>.*` | 7 intents (incl. `accent`) × solid/soft/outline/ghost × bg, bgHover, bgPressed, fg, border |
| `focus.ring.default` | color, width, offset (wider in highContrast) |
| `space.*`, `space.inset/stack/inline.*` | scale and semantic spacing |
| `size.control.<size>.height`, `space.control.<size>.*`, `size.icon.*`, `size.target.min` | controls by density (FND-14) |
| `density.mode` | the seed's density as a string, for code that adapts to it |
| `density.<density>.control.<size>.height / .paddingX` | control sizes of all three densities, put in place of `size.control` and `space.control` by DensityProvider (SYS-08); components never reference them |
| `layer.*` | stacking order (FND-10): base 0, raised 1, dropdown 1000, sticky 1100, overlay 1200, modal 1300, popover 1400, toast 1500, tooltip 1600; popover above modal so a menu in a dialog shows |
| `breakpoint.*` | minimum window or container width of each size class (FND-11): compact 0, medium 600, expanded 840, large 1200, extraLarge 1600 px |
| `layout.<class>.columns / margin / gutter`, `layout.container.sm–xl` | layout grid per size class (FND-12): 4, 8 or 12 columns; container widths 640–1280 px |
| `size.measure.prose` | maximum line length of running text (680 px, about 70 characters), Paragraph |
| `size.dialog.sm / md / lg` | maximum dialog width (400, 560, 720 px), independent of density |
| `size.tooltip.maxWidth` | maximum tooltip width (320 px), independent of density |
| `size.fab.sm / md / lg` | floating action button diameter and height (40, 56, 72 px), FAB (ACT-08), independent of density |
| `size.menu.minWidth` | minimum width of a Menu panel (180 px, OVL-04), independent of density |
| `size.dataGrid.column.minWidth` | minimum width of a DataGrid column (120 px, DAT-16), independent of density |
| `size.hoverCard.maxWidth` | maximum width of a HoverCard (320 px, OVL-03), independent of density |
| `size.sheet.maxWidth`, `size.sheet.grip.width / height` | BottomSheet (OVL-10): maximum width on a wide window (640 px) and the grip of its handle (40 × 4 px), independent of density |
| `size.drawer.sm / md / lg` | width of a side Drawer (320, 400, 560 px, OVL-09); on a narrower display the panel takes the window width |
| `size.topBar.height` | height of the TopBar row (64 px, NAV-01) |
| `size.sideNav.width` | width of a permanent SideNav column (256 px, NAV-02) |
| `size.bottomNav.height` | height of the BottomNav row (80 px, NAV-04), without the system bottom safe area |
| `size.toast.width` | width of a Toast (360 px, FBK-03); on a narrower display the toast takes the window width |
| `size.arrow.sm / md .width / .height` | overlay arrow: triangle base and height (sm 8 × 4, md 12 × 6 px) |
| `size.dot.sm / md / lg` | status dot diameter (6, 8, 10 px), StatusIndicator, independent of density |
| `size.track.sm / md / lg` | progress track height (4, 8, 12 px), ProgressBar |
| `size.badge.sm / md` | badge height and minimum width (16, 20 px), so one digit is a circle, Badge |
| `size.tag.sm / md` | tag height (20, 24 px), one step above the badge so a leading icon fits, Tag; md is also the small FilterChip height; independent of density |
| `size.switch.sm / md / lg .width / .height / .thumb` | switch track and thumb (sm 28 × 16, md 36 × 20, lg 44 × 24 px; thumb 12, 16, 20 px = track height minus `border.width.thick` on each side), Switch, independent of density |
| `size.progressCircle.sm / md / lg .diameter / .stroke` | progress ring diameter and stroke width (sm 16 / 2, md 32 / 3, lg 48 / 4 px), ProgressCircle; sm equals `size.icon.sm`; independent of density |
| `size.imagePreview.sm / md / lg` | side of the preview (64, 96, 160 px), ImageUpload; independent of density |
| `size.sparkline.sm / md / lg .width / .height` | sparkline default width and height (sm 64 × 16, md 96 × 32, lg 128 × 48 px), Sparkline; `fullWidth` replaces the width; independent of density |
| `size.chart.sm / md / lg .height` | height of the plot of a chart (160 / 240 / 360 px), ChartContainer; independent of density |
| `size.chart.marker / point / bar.maxWidth` | marker in the legend and the tooltip (12 px), point on a line (8 px), thickest bar (24 px) |
| `size.carousel.dot / current` | indicator of a slide (8 px) and of the current one (24 px wide), Carousel |
| `size.gallery.sm / md / lg` | smallest width of a thumbnail (96 / 160 / 240 px), ImageGallery; the number of columns follows |
| `size.illustration.sm / md / lg / xl` | side of an Illustration (96 / 160 / 240 / 320 px) |
| `size.qrCode.sm / md / lg` | side of a QRCode with its margin (128 / 192 / 256 px) |
| `size.masonry.sm / md / lg` | smallest width of a column in Masonry (160 / 240 / 320 px); the number of columns follows |
| `size.deviceFrame.bar / phone / tablet / browser` | bar of a browser window (32 px) and the largest width of a DeviceFrame (320 / 640 / 1024 px) |
| `size.coachmark.maxWidth` | largest width of a Coachmark (320 px) |
| `space.band.sm / md / lg` | space above and below a band of a marketing page (32 / 64 / 96 px), Hero and CTASection |
| `size.featureGrid.minWidth` | smallest width of a column in FeatureGrid (240 px); the number of columns follows |
| `size.logoCloud.sm / md / lg .width / .height` | box every logo of a LogoCloud fits into (96 × 32, 128 × 40, 176 × 56 px) |
| `size.cascader.column` | width of a column in Cascader (192 px) |
| `size.transferList.height / minWidth` | height of a list in TransferList (240 px) and the smallest width of one before the lists stack (200 px) |
| `size.pricingTable.minWidth` | smallest width of a plan in PricingTable (240 px); the number of columns follows |
| `size.cartItem.sm / md` | side of the picture in CartItem (64 / 96 px) |
| `size.colorPicker.width / area` | width of the panel (256 px) and height of the area (160 px) in ColorPicker |
| `size.glyphPicker.width / height` | width of the panel (320 px) and height of the grid (240 px) in EmojiPicker and IconPicker |
| `size.signaturePad.sm–lg` | height of the pad in SignaturePad (120 / 160 / 240 px) |
| `size.imageCropper.sm–lg` | largest width of the frame in ImageCropper (192 / 288 / 384 px) |
| `size.megaMenu.column.width` | width of a column in a MegaMenu (224 px) |
| `size.tour.maxWidth` | largest width of a step of a Tour (360 px) |
| `size.notificationCenter.width / dot` | width of the panel (384 px) and the dot of an unread notification (8 px) |
| `size.propertyPanel.label` | column of names in a PropertyPanel (96 px) |
| `size.orgChart.card` | width of a card in an OrgChart (224 px) |
| `size.comparisonTable.column` | smallest width of a column in a ComparisonTable (144 px) |
| `size.messageBubble.maxWidth` | largest width of a message in a conversation (480 px) |
| `size.modelSelector.width` | width of the panel of a ModelSelector (288 px) |
| `motion.distance.sm` | slide distance in a transition (8 px) |
| `gesture.slop`, `gesture.swipe.distance / velocity` | gesture thresholds (BHV-24) where the platform has no recognizer of its own: movement before a pan starts (8 px), minimum swipe travel (32 px) and speed (0.3 px/ms); native targets use the system values; independent of the seed and of density |
| `motion.hold.short / normal / long` | how long a transient confirmation holds before it resets (1000, 2000, 4000 ms), the copied state of Clipboard (BHV-22); independent of the seed `motion` and of reduced motion |
| `motion.dwell.short / normal / long` | how long a Toast (FBK-03) stays before it closes by itself (4000, 6000, 10000 ms); independent of the seed `motion` and of reduced motion, paused on hover and focus |
| `ratio.square / portrait / landscape / video / wide` | named aspect ratios, width / height (1, 0.75, 1.3333, 1.7778, 2.3333), FND-17; a ratio prop (AspectRatio, Image, Figure) takes one of them or any number |
| `color.media.placeholder / placeholderFg` | a media box while it loads or after it fails, and its icon (FND-17) |
| `color.media.scrim / onScrim` | a dark layer behind text laid over a picture and the text on it, the same in light and dark mode (the picture does not change), denser in highContrast; checked as text over the scrim on white |
| `color.illustration.primary / secondary / accent / neutral / surface / outline` | the only colors an illustration uses (FND-17), so it follows the brand and the mode |
| `color.dataViz.categorical.1–8` | series colors (FND-18): the primary hue rotated around the wheel (order 0°, 150°, 60°, 210°, 300°, 30°, 240°, 120°, neighbors far apart) at one chroma, neighbors alternating between a lighter and a darker step, so that they stay apart with a color vision deficiency too (checked, see `checks.separation`); each checked nonText 3:1 against the page and the subtle background |
| `color.dataViz.sequential.1–7` | one hue (primary) from low (close to the page) to high, mirrored in dark mode |
| `color.dataViz.diverging.1–7` | warning (orange) below, a neutral midpoint (4), primary above; orange and blue stay apart for the common color vision deficiencies. Not good and bad: status uses the intents |
| `color.dataViz.other / grid / axis` | the rest series ("other", checked 3:1), grid lines, axis lines |
| `radius.*`, `radius.control.<size>` | by `shape` (pill = fully rounded controls) |
| `border.width.*` | thicker control borders in highContrast |
| `typography.family.sans / mono / display` | typefaces from the seed; `display` for headings (without it the same as `sans`) |
| `typography.label / body / code / prose.<size>`, `typography.heading.<level>` | text styles sm–lg, headings xs–xxl (typeface `family.display`, scale steps md–4xl, semibold, tight line height); `prose` = body with the relaxed line height for paragraphs |
| `opacity.*`, `typography.*`, `motion.*`, `shadow.*`, `icon.*` | other foundations |
| `opacity.chartArea` | fill of an area under its line (0.25, high contrast 0.4), AreaChart |

**The output format** has the W3C DTCG structure (`$type`, `$value`). Dimensions are in the form `{ value, unit: "px" }`, durations `{ value, unit: "ms" }` and colors as hex. When a token comes from an alias, it carries it in `$extensions["dev.morphical"].alias`. The Figma generator uses it for aliased variables (semantic token → palette). Opacity (`opacity.*`) is written to Figma in percent (0.4 → 40), because that is how Figma reads a variable bound to layer opacity.

## Imagery and illustration (FND-17)

- **Ratios.** Media boxes reserve their space by ratio before the content loads (AspectRatio, PRI-08). Prefer the named
  ratios; a project may use any number.
- **Placeholders.** A box that has not loaded or failed shows `color.media.placeholder`, an icon in it
  `color.media.placeholderFg`. Never a spinner over the whole box for an image.
- **Text over pictures** sits on `color.media.scrim` in `color.media.onScrim`, never directly on the picture: the
  contrast of a photo is unknown.
- **Illustrations** use only `color.illustration.*`, strokes at the icon stroke width (`icon.strokeWidth`) and the
  shape of the brand (`radius.*`). An illustration is decorative (empty text alternative) unless it carries information
  that the text next to it does not.

## Data visualization (FND-18)

- **Categorical** colors are for series without an order, in their order: series 1 first. More than eight series: group
  the rest as "other" (`color.dataViz.other`). Color is never the only way to tell series apart: a legend, a label or a
  pattern says it too.
- **Sequential** for ordered values (heat maps, density), **diverging** for values around a meaningful midpoint (change
  against a target, above and below average).
- Grid lines `color.dataViz.grid`, axis lines `color.dataViz.axis`, labels the text tokens (`color.fg.subtle` and up).
- Status in a chart (over the limit, an error) uses the intents (`color.intent.danger.*` …), not the data palette.

## Open questions

- ~~Exact anchor color in the palette~~ → `anchorStep` (see above).
- **Very light brand colors** (yellow, light green): the recipe currently assumes that steps 600/400 carry white or dark text. Light anchors may need a recipe variant (e.g. solid on a different step).
- **Exact DTCG value formats** (color as hex vs. an object with a color space) will be fixed with the first generator.
- **Recipe schema.** The recipe is internal for now and only the engine validates it.
- **Multiple brands.** One `brand/seed.yaml` for now. For multiple brands: `brands/<id>/seed.yaml`, the output is already split by `brand.id`.
- ~~Accent color~~ → `color.accent` (palette and intent `accent`). A very light accent (lime `#C7E37A` in the
  GardenHut sample) lands exactly on step 200 in the palette, but the intent's solid background (`solid`, step 600) is
  darker for text contrast (olive `#647A00`). The exact hue is in `color.palette.accent.200` and in the `soft` states;
  see the point on very light brand colors. MVP components do not offer the `accent` intent yet (no `intent` prop has it).
- **Overriding part of a composite token.** `overrides` replaces the whole token; overriding only the typeface or only
  the size of a typography token is not possible. The heading typeface is handled by `fontFamily.display`.
- **Intermediate shape.** `shape` has four values; an image that is "more than soft, less than round" cannot be
  expressed without `overrides` for `radius.*`.
- **Looping animations** (Spinner, Skeleton): FND-09 has tokens only for transitions (`motion.duration.fast|normal|slow`, max. 420 ms). A token for the period of a rotation or pulse is missing, e.g. `motion.duration.loop` derived from the seed `motion`. Until then, the platform decides it.
