# Compose (Android)

Reference target for Android (profile `core/platforms/compose.yaml`). The shared generator contract, input hash,
platform profiles and conformance results are in [targets.md](../targets.md).


Gradle project `packages/compose` with the library `:morphical` (Android library, namespace `dev.morphical`, minSdk 26,
compileSdk 37.1, Compose BOM 2026.12, only `foundation` and `ui`, no Material). The component is `Morphical<Name>`,
the contract is the object `Morphical<Name>Contract`. Environment: JDK 17 and the Android SDK (`platforms;android-37.1`), on macOS
`brew install openjdk@17 android-commandlinetools`. `npm run test:compose` finds the JDK and SDK on its own (variables `JAVA_HOME`
and `ANDROID_HOME`, otherwise Homebrew paths), generates with `--strict` and runs `./gradlew :morphical:testDebugUnitTest`.


## Tokens (Kotlin)

`MorphicalTokens` is an interface with a property for each token (`colorIntentPrimarySolidBg`) and an object for each mode
(`MorphicalTokensLight`, `MorphicalTokensDark`, `MorphicalTokensHighContrast`, `MorphicalMode.tokens`). A data class
is not possible: it has over 300 properties and the JVM allows a method at most 255 parameters. Colors are `Color`, dimensions `Dp`, durations
in milliseconds (`Int`), composite tokens have types from `Support.kt` (`MorphicalTypography`, `MorphicalFocusRing`,
`MorphicalShadow`, `MorphicalTransitionToken`). The active mode is carried by `LocalMorphicalTokens` (default light).

**Font family.** `MorphicalTypography.textStyle` maps the first generic name in the token's list (named fonts come first and
are skipped) to a system family: monospace → `FontFamily.Monospace`, serif → `FontFamily.Serif`, otherwise sans. A project
supplies its own fonts through `FontFamily`.

## Contract (`generated/Morphical<Name>Contract.kt`)

The same members as for SwiftUI: `Part`, prop enums, `Props` (data class with defaults, slots outside), `Slots`
(`@Composable () -> Unit`), `Events` with payload data classes (`OnPressEvent(pointerType)`), `State`,
`Interaction`, `states()`, `Style` and `style()` (`MorphicalPartStyle` for each part) and `inspect()`. Enum cases
carry the values from the spec (`Intent.primary`), a Kotlin keyword or a leading digit goes into backticks.
A prop in `platforms.compose.unsupportedProps` (Button `type`) does not appear in the contract and scenarios with it are N/A.

Icons (`generated/MorphicalIcons.kt`) are the default icon set, the same as on the web and in Figma (`tools/generate/icons.mjs`),
converted to `ImageVector` (stroke from the token `icon.strokeWidth`), not Material icons. The color inherited by nested icons
and the spinner (the counterpart of `currentColor`) is carried by `LocalMorphicalContentColor`.

## Conformance tests (Robolectric)

Tests run on the JVM in the same process as the component (`createComposeRule`), without an emulator. Props are Kotlin values
(`setProps` = `copy`), events are written by `Recorder`. The harness `conformance/Harness.kt` finds parts by the test tag
`mf.<Name>[.part]` (scene parts `fixture.<name>`), reads states and style tokens from custom semantics keys
(`MorphicalStatesKey`, `MorphicalTokensKey` through `morphicalInspect`), and the role, name and accessibility states from the merged
tree (as TalkBack reads it). The keys of the `compose.yaml` profile are semantics property names (`Role.Button`,
`ProgressBarRangeInfo`, `HideFromAccessibility`, `ToggleableState`).

| Action | Translation |
|---|---|
| `press` | `performTouchInput { click(point) }` or `performMouseInput` by `pointer`; pen = untestable. The point is the element center, and when another marked part covers it (the dialog panel above the scrim), an uncovered corner or edge |
| `focus`, `blur` | semantics action `RequestFocus`, `FocusManager.clearFocus` |
| `tab`, `keyDown` | `KeyEvent` to the focused window (the main window, or the top focusable popup or dialog through its root): switches the input mode to keyboard (`focusVisible`), Tab moves focus |
| `type` | into the focused text field character by character (`performTextReplacement` with the text plus one more character, `onChange` after each character); without a field, a letter key (typeahead) |
| `hover`, `pointerDown/Up/Leave` | `performMouseInput` / `performTouchInput` |
| `wait` | `mainClock.advanceTimeBy` (the animation clock does not advance otherwise) |
| `setProps` | `copy` of props and right away `Snapshot.sendApplyNotifications()` (otherwise the Recomposer would see the change only after the next action) |
| `resize` | display size (`ShadowDisplay`, narrow 360, medium 768, wide 1280 dp, height 800 dp) and remeasuring of windows, without recreating the activity |

| Expectation | Translation |
|---|---|
| `geometry` | rectangles on screen (`positionOnScreen` and node size; popups and dialogs have their own window), viewport = root of the main window, tolerance 1.5 px |
| `announced` | a live region (`LiveRegionMode` Polite or Assertive) contains the text; the test does not hear TalkBack speech |
| `state`, `style` on a scene part | also on `fixture.<name>`: the component gives the tag to the collection item (`inspect(…, tag)`) and the item element carries the state |

The harness imitates an Android window (`ViewRootImpl`), because input from the test goes straight to Compose:

- **Touch mode.** The window starts in touch mode without focus. A press and `pointerDown` turn it on, a key turns it off.
  When the first element gets focus this way (`leaveTouchMode`), the navigation key (Tab, arrows) is consumed, as on a device.
  The switch goes through `ViewRootImpl.ensureTouchMode` (reflection). Compose takes the input mode (`focusVisible`) from this mode.
- **Programmatic focus** (`focus`) leaves the mode first: elements with an action are not focusable in touch mode
  (`clickable` has `Focusability.SystemDefined`).
- **Manual clock** (`mainClock.autoAdvance = false`): two frames run after an action, an expectation waits at most five frames
  (80 ms, less than the fastest transition). The progress of a transition is thus visible (content still present after `setProps`) and only `wait`
  advances timing.
- **Native graphics** in Robolectric (`graphicsMode=NATIVE`): the legacy mode measures text as a character count (an asterisk is 1 px).
- **Name from content:** an element without its own name (description, text) gets a name from the merged texts of its visible descendants.
- **Visibility** is visual (a placed node with an area after clipping), hiding from TalkBack does not change it.
- **Windows.** A Compose popup and dialog are separate windows (`WindowManagerGlobal`). Keys go to the top focusable
  window through its root, so Escape is handled by `Dialog` and `PopupLayout` as on a device. A press outside a popup sends
  `ACTION_OUTSIDE` to windows with `FLAG_WATCH_OUTSIDE_TOUCH` that do not contain the target (like WindowManager), touch mode is
  switched in all windows.

Helper elements for fixtures are in the harness: `FixtureAction` (a focusable action with the tag `fixture.<name>`, it uses
the trigger modifier `LocalMorphicalTrigger`) and `FixtureText`. Linking a label to a field is done by the registry `LocalMorphicalFields` (`Support.kt`, the counterpart of `<label for>`):
a field with `morphicalFieldId(id)` gets its name from the label text and a press on the label gives it focus.

Specifics:

- `InstrumentationRegistry.sendKeySync` does not work in Robolectric on the main thread, keys go through `View.dispatchKeyEvent`.
- A mouse click does not focus a `clickable`, so "no `focusVisible` after a click" holds on every implementation.
- A nested component as a part (spinner and icons in Button) has its own tag and `clearAndSetSemantics {}`, so its
  semantics are not merged into the button.
- Android has no `busy` (profile: N/A), so ACT-01 `loading-keeps-focus` is partial.
- An empty `data class` is not possible in Kotlin, a contract without props has a plain class.
- Shared style: `Modifier.morphicalStyle` (the part's box model), `MorphicalProvide` (color and typography for descendants through
  `LocalMorphicalContentColor` and `LocalMorphicalTextStyle`), `MorphicalFlex` (flexbox: axis, gap, alignment, wrapping)
  and `MorphicalPlainText` (text with the inherited style and truncation `LocalMorphicalMaxLines`). Behaviors are
  in `dev/morphical/behaviors/` (LLM, the hash is checked as for components): Presence (BHV-10), collections and selection (BHV-09)
  and field context (FRM-02).
- **Trigger in a slot** (Popover, Select): Compose has no asChild. The component passes a modifier (expansion `Expand`
  and `Collapse`, toggling by press and Enter, focus target) through `LocalMorphicalTrigger`, the element in the slot applies it to its own
  node (Pressable and `FixtureAction` do this) and does not pass it on to descendants. A project element used as a trigger must do the same.
- **Collections** (Tabs, Listbox, Select): Compose cannot read children as data. Items `MorphicalItem(key, disabled,
  textValue, tag)` and panels `MorphicalPanel(key, tag)` register themselves in `LocalMorphicalCollection` within children
  and render nothing, the component renders them itself. `tag` goes to the item element (state `selected`, focus), not the content.
  Roving focus (`MorphicalRoving`): the only Tab stop is the selected (otherwise the first enabled) item, arrows move
  focus across enabled items, typeahead by `textValue`.
- **Field context** (FormField): the control inside gets, through `LocalMorphicalField` and `Modifier.morphicalField()`,
  its name from the label, the error (semantics `error`), the description (`stateDescription`) and disabling. The label, error and description are
  hidden from TalkBack, the field reads them.
- **Overlays** are windows: Tooltip and Popover in a `Popup` (Popover is `focusable`, opening gives focus to the first content element through
  `focusGroup`, after closing with focus in the panel it returns to the trigger), Dialog in a `Dialog` with the scrim and panel inside
  the window. The position at the trigger is computed by `MorphicalAnchoredPosition` (side, alignment, flip, shift into the window).
- **State read in a handler** (key, press) is read directly from the state (`p.open ?: internal`), not through
  `rememberUpdatedState`: a second key can arrive before the composition after the first one runs.
- **Presence** mounts content in the same composition in which `present` turns true (not later in an effect); otherwise the dialog
  window would open one frame later.
- The tab indicator is in `matchParentSize`, otherwise `fillMaxWidth` would stretch the tab to the full width of the list.


## Pitfalls

- Compose BOM 2026.12 requires compileSdk 37.1, written in Gradle as: `compileSdk { version = release(37) { minorApiLevel = 1 } }`.
- `fetchSemanticsNodes` only through `onAllNodes(…)`, for a single node it fails when the node does not exist.
- Import `Target` explicitly in tests, otherwise it collides with `kotlin.annotation.Target`.
- An empty `data class` is not possible in Kotlin (props of a component without properties = `object` or a class without `data`).

## In the project (D9)

`node <morphical>/tools/project.mjs generate <project> --target compose --into <folder>` generates the template part
from the project's local manifests. The package folder has the same layout as `packages/compose`:

| Path in `<folder>` | Who | Commit |
|---|---|---|
| `morphical/src/main/kotlin/dev/morphical/generated/` (tokens, icons, contracts), `morphical/src/test/kotlin/dev/morphical/conformance/generated/` | template | no |
| `morphical/src/main/kotlin/dev/morphical/Support.kt`, `…/conformance/Harness.kt`, `morphical/src/test/resources/robolectric.properties` | part of the generator, copied on every `generate` | no |
| Gradle: `settings.gradle.kts`, `build.gradle.kts`, `gradle.properties`, wrapper, `morphical/build.gradle.kts` | copied on the first `generate`, then they belong to the project | yes |
| `morphical/src/main/kotlin/dev/morphical/components/`, `…/behaviors/`, `…/conformance/fixtures/` | the project's LLM, header with hash (`stamp --target compose`) | yes |

Tests: `./gradlew :morphical:testDebugUnitTest` in the package folder (JDK 17, Android SDK with `platforms;android-37.1`).
