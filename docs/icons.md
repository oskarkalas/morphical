# Icons

Components name icons by meaning (`close`, `chevronDown`, `search`), never by a set or a file. What an icon looks like is
decided in one place, so a project can replace one icon, or all of them, and every component follows.

Where a drawing comes from, in this order:

1. the project's **adapter** `iconArtwork`, when it returns something (icons that exist only in code),
2. the project's **own file** `morphical/icons/<name>.svg`,
3. the **default set** of Morphical.

## The catalog and the default set

[`core/icons/catalog.yaml`](../core/icons/catalog.yaml) lists every name: its `meaning`, whether it points along the text
(`mirror`), and which components draw it themselves (`usedBy`). Before drawing an icon of your own, read its meaning there:
`checkCircle` is success, `alertCircle` an error.

The default drawings are in `core/icons/default.json`: 24 × 24, no fill, round strokes. They are taken from
[lucide](https://lucide.dev) (ISC, the license is in the file) and vendored, so neither Morphical nor a project needs an icon
package. The stroke width is the seed's `icons.strokeWidth`.

## Your own icons

Put SVG files into `morphical/icons/` in the project and run `generate` again:

```
morphical/icons/
  close.svg            replaces close in every component
  chevron-down.svg     the same as chevronDown.svg
  truck.svg            a new name, truck, for any icon prop
  icons.yaml           optional settings
```

A few files are enough, the rest stays in the default set. The names, yours included, are the type `IconName` in the
generated code, so a typo is a type error.

`icons.yaml` has settings by icon name, all optional:

```yaml
close:  { file: ic_dismiss_24 }        # the file has another name
truck:  { mirror: true }               # points along the text: mirrored in right-to-left text
logout: { adapter: true }              # no file, the iconArtwork adapter draws it; the name is still typed
```

Icons that replace one from the catalog keep its `mirror`.

### What a file can have

- `path`, `circle`, `ellipse`, `line`, `rect`, `polyline`, `polygon` in groups, with attributes or a `style` attribute, any
  `viewBox` (a square one, otherwise the drawing is centered). Outlined and filled icons both work.
- **One color.** It is replaced by the color of the text around, so the icon follows the theme and the state. Several colors,
  gradients, masks, filters, text, images, CSS classes and `<use>` are errors: simplify the file or use the adapter.
- A stroke without a width in a 24 × 24 drawing is as wide as the seed says (`icons.strokeWidth`); a width in the file is kept.

`npx morphical check` lists which icons are yours, which are added, which come from the default set, and reports a file it
cannot use.

### A whole set of your own

`icons.set: project` in `morphical/seed.yaml` turns the default set off as a silent fallback: `check` and `generate` fail while an
icon that the project's components draw has no file (or `adapter: true`), and name the missing ones. With the default
`icons.set: morphical` a missing file simply means the default drawing. `lucide`, the former name of the default set, still works.

## Icons in code

A set that exists as components (Phosphor, Material Symbols, an internal package) is plugged in once, near the root of the
app, through the adapter of Icon:

- React, React Native: `<MorphicalAdapters adapters={{ Icon: { iconArtwork: ({ name, size }) => <BrandIcon name={name} /> } }}>`
- Angular: `provideMorphicalAdapters({ Icon: { iconArtwork: () => BrandIcon } })`, the component gets `name` and `size` as inputs

Returning `null` for a name means the icon set draws it, so an adapter can cover only some names. Size, color, the accessible
name and mirroring stay with Icon. An adapter exists only in code: Figma does not know its drawings.

## Right-to-left text

Icon mirrors an icon with `mirror`, the adapter's artwork included. A component never mirrors an icon itself and never swaps
left and right by the direction.

## Figma

`npx morphical generate --target figma` writes `morphical/build/figma/icons.js`. Run in the project's library file (built from
Morphical, [targets/figma.md](targets/figma.md)), it adds the icons the library does not have and redraws the project's own inside the
existing `Icon/<name>` components, so every instance keeps its size and color. It needs the variables of the token script.

## Platforms

| Target | Default set | `morphical/icons/` | Adapter |
|---|---|---|---|
| React, Angular, React Native | `src/generated/icons.ts` | ✓ | ✓ |
| Figma | `Icon/<name>` | ✓ | – |
| SwiftUI | SF Symbols (map in `Icon.swift`) | not yet | ✓ |
| Compose | `MorphicalIcons.kt` | not yet | ✓ |

SwiftUI and Compose are paused; they take the project's files over when they are reopened.

## Adding an icon to the catalog (Morphical itself)

Add the name with its meaning and `source` (the name of the drawing in lucide) to `catalog.yaml`, run `npm run icons:vendor`,
`npm run generate` and `npm run test:icons`, then `build/figma/icons.js` in the Figma library. A component that starts to draw an
icon goes into its `usedBy`; the test reports a missing one.
