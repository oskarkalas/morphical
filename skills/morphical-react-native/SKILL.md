---
name: morphical-react-native
description: >
  Writes and updates React Native (iOS and Android) components from Morphical manifests: components against the
  generated contract, behaviors, fixtures, the @morphical-generated header and Jest conformance tests with React Native
  Testing Library in Node. Use when generating or changing React Native code in a project with a morphical/ folder, or
  when the morphical guide skill reaches code generation for the react-native target.
---

# Morphical for React Native

Platform part of the Morphical guide (skill `morphical`). The reference is `<morphical>/docs/targets/react-native.md`
together with `<morphical>/docs/targets.md`; read them before writing code. `<morphical>` is two directories above
this file, or `$MORPHICAL_HOME`.

Notes on single behaviors and components are in `docs/targets/react-native-notes.md`. Do not read it as a whole: print only those that concern
your components with `node <morphical>/tools/target-notes.mjs <ID|Name>… --target react-native`.

## Package

`node <morphical>/tools/project.mjs generate . --target react-native --into <package>` writes the template part:

- template, never edit: `src/generated/` (tokens, icons, contracts), `src/index.ts`, `test/conformance/`; generator
  runtime `src/runtime.ts` and `test/harness.tsx` (copied on every run);
- copied once, then the project's: `package.json`, `tsconfig.json`, `jest.config.js`, `babel.config.js`;
- yours (LLM): `src/components/<Name>.tsx`, `src/behaviors/`, `src/fixtures/<Name>.fixture.tsx`.

## Writing a component

Work in the dependency order printed by `check .`.

1. Read the local manifest, the generated contract and the components it composes. The reference
   `<morphical>/packages/react-native/src/components/<Name>.tsx` is a pattern, not a copy.
2. Only `react-native` core components (and `react-native-svg` for icons, rings and charts; it drops unknown props, so a part drawn in SVG reports on a View layer around its `Svg`). Props, slots and events from the contract;
   style from `<name>Style(props, states, tokens)` (`.view`, `.text`, `.outline`, `foreground`); tokens from
   `useMorphicalTokens()`; inherited text color through `ForegroundContext` (React Native does not inherit it). Every
   part spreads `<name>Inspect(part, states, style)`; a composed component gets the composing report as `mfInspect`;
   a repeated item with its own fixture testID passes it as `tag`.
3. Interaction through `usePressable` (BHV-01): pointer type, hover, pressed, focusVisible. Semantics with `role` and
   `aria-*` props as mapped by `morphical/platforms/react-native.yaml`; hide decoration with `aria-hidden`,
   `importantForAccessibility="no-hide-descendants"` and `accessibilityElementsHidden`. A touch does not focus
   (`conventions.pressFocus` is N/A).
4. A label names a field through `aria-labelledby` to a `nativeID` (Android) and `accessibilityLabel` (iOS). Layers
   (Popover, Dialog, Select's list) are transparent `Modal`s with a full-screen backdrop marked `mfBackdrop`; iOS has no
   live regions, so announce with `AccessibilityInfo` (through the LiveAnnouncer behavior when the manifest uses BHV-12).
   A panel that must not block the page (a non-modal Drawer, toasts) is not a Modal: it renders through `Portal`
   (`behaviors/portal.tsx`) into the OverlayProvider's layer host, in place without one. A combobox's suggestions panel is not a Modal either (a Modal takes the keyboard from the TextInput): it renders
   through the Portal into the dropdown layer. List props are read-only arrays. A clipboard write goes through `setClipboardWriter` (React Native core has no
   clipboard module); the app plugs in its own module once, a fixture an in-memory writer. A file picker is the
   component's `filePicker` adapter (the app's document picker module), without it the button is disabled; React Native
   has no file drop. The locale and direction of a subtree come from LocaleProvider's context and `style.direction`,
   never `I18nManager`; numbers and dates go through `Intl` (Hermes). Date values are ISO calendar dates computed on
   the UTC calendar and formatted in UTC; the first day of the week falls back to a CLDR region table where Hermes has
   no `Intl.Locale` week info. A system date picker is the DatePicker's `datePicker` adapter, never a package dependency.
   Fixture parts the component renders itself (days, segments) or a composed component renders (the TopBar's menu button
   inside AppShell, NavItems inside SideNav) go in the fixture's `names` (part → accessible name). Safe area insets come
   from the runtime's `MorphicalSafeAreaContext`, which the app fills from its own module (no native dependency); a
   shell provides consumed edges as 0 to its subtree. A shell and the bars inside it talk through contexts exported by
   the lower component (`TopBarMenuContext`, `SideNavContext`), so each bar also works standalone. Inside a Form, fields register through FormField
   (`mfValidation`), and the app's submit and reset buttons call `useFormActions()`.
5. Type refs to views as `ComponentRef<typeof View>` (in React Native 0.89 `View` is a function component).
6. First line: `// @morphical-generated <ID> <Name> <manifest version> inputs:HASH`, then
   `project.mjs stamp . --target react-native --model <your model id> --via morphical-react-native`. Stamp before
   `generate`: the generator rejects the placeholder.
7. Verify: `project.mjs generate . --target react-native --strict`, then `npx tsc --noEmit` and `npx jest` in the
   package (Node 22 with npm 11 for `npm ci`).

## Guardrails and stamped code (D11, D12)

- Before writing, read the manifest's `invariants`, `mustNot` and `rationale`. The code must satisfy every invariant and
  break no prohibition, even when the request does not mention them. If a request conflicts with one, stop and ask.
- A stamped file (`inputs:… output:…` in the header) is a build output. Change it only when `generate` reports it as
  stale, and then as a patch: start from the existing file and the manifest diff, keep everything the diff does not
  touch, do not reformat or "improve" other code. Do not touch components outside the reported impact set.
- To fix a file you stamped yourself before review, reset its header to `inputs:HASH` and stamp again.
- After review and passing tests: `project.mjs stamp . --target react-native --reviewed <ID…> --model <your model id> --via morphical-react-native`,
  then `project.mjs verify .`.
- Code the manifest cannot express goes through an adapter declared in the manifest (`adapters`), implemented outside
  generated folders (e.g. `custom/`), never inline in a generated file. It is plugged in through `<MorphicalAdapters>` (runtime) and `use<Name>Adapters()` from the contract; without it
  the component renders the spec's `fallback`.

## What the tests cannot see

Keyboard, focus, typing and layout scenarios are untestable in Node (no focus model, key events or layout engine);
they count as passed but are not verified. Check them on a device or simulator with VoiceOver, TalkBack and a hardware
keyboard before calling a component done, and say so when you could not. See "Pitfalls" in the platform document.

Layout that depends on the container size measures it with `onLayout` (Grid). A view cannot pin itself: Sticky pins
inside the exported `StickyScrollView`.
