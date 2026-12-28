// Runtime types for generated tokens and contracts (generated/). Counterpart of Support.swift and runtime.ts.
// This file is part of the generator, not its output: it is changed by hand together with tools/generate/compose.mjs.
@file:OptIn(ExperimentalLayoutApi::class)
package dev.morphical

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowColumn
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.composed
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.TweenSpec
import androidx.compose.animation.core.tween
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsPropertyKey
import androidx.compose.ui.semantics.SemanticsPropertyReceiver
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp

data class MorphicalBezier(val x1: Float, val y1: Float, val x2: Float, val y2: Float) {
    val easing get() = CubicBezierEasing(x1, y1, x2, y2)
}

/** Text style from a token. Size in sp (scales with the system font size), line height as a multiple of the size. */
data class MorphicalTypography(
    val fontFamily: List<String>,
    val size: Float,
    val weight: FontWeight,
    val lineHeight: Float,
    val letterSpacing: Float,
) {
    /**
     * Font family: the first generic name in the list (named fonts such as "JetBrains Mono" come first and are skipped)
     * maps to a system font. A project supplies its own font through FontFamily (default sans here).
     */
    val textStyle: TextStyle
        get() = TextStyle(
            fontFamily = when (fontFamily.firstOrNull { it in GENERIC_FAMILIES }) {
                "serif", "ui-serif" -> FontFamily.Serif
                "monospace", "ui-monospace" -> FontFamily.Monospace
                else -> FontFamily.SansSerif
            },
            fontSize = size.sp,
            fontWeight = weight,
            lineHeight = lineHeight.em,
            letterSpacing = letterSpacing.sp,
        )

    private companion object {
        val GENERIC_FAMILIES = setOf("serif", "ui-serif", "sans-serif", "ui-sans-serif", "system-ui", "monospace", "ui-monospace")
    }
}

data class MorphicalFocusRing(val color: Color, val width: Dp, val offset: Dp)

data class MorphicalShadow(val color: Color, val x: Dp, val y: Dp, val blur: Dp, val spread: Dp)

data class MorphicalTransitionToken(val durationMs: Int, val delayMs: Int, val curve: MorphicalBezier) {
    fun <T> spec(): TweenSpec<T> = tween(durationMs, delayMs, curve.easing)
}

/** Length from the visuals: fill (the whole available width), hug (per content) or a fixed value from a token. */
sealed interface MorphicalLength {
    data object Fill : MorphicalLength
    data object Hug : MorphicalLength
    data class Fixed(val value: Dp) : MorphicalLength
}

enum class MorphicalAxis { horizontal, vertical }
enum class MorphicalAlign { start, center, end, stretch, baseline, between }

/** Press input type (payload of PRI-12 events). */
enum class MorphicalPointerType { mouse, touch, pen, keyboard, virtual }

/**
 * Resolved style of one part: values from tokens and with them the token path (or keyword) in [tokens].
 * null means the visuals do not set it (it is inherited or the platform default applies).
 */
class MorphicalPartStyle {
    var background: Color? = null
    var foreground: Color? = null
    var borderColor: Color? = null
    var borderWidth: Dp? = null
    var radius: Dp? = null
    var paddingX: Dp? = null
    var paddingY: Dp? = null
    var gap: Dp? = null
    var width: MorphicalLength? = null
    var height: MorphicalLength? = null
    var minWidth: Dp? = null
    var maxWidth: Dp? = null
    var minHeight: Dp? = null
    var iconSize: Dp? = null
    var opacity: Float? = null
    var shadow: MorphicalShadow? = null
    var focusRing: MorphicalFocusRing? = null
    var typography: MorphicalTypography? = null
    var transition: MorphicalTransitionToken? = null
    var distance: Dp? = null
    var textDecoration: String? = null
    var textAlign: String? = null
    var direction: MorphicalAxis? = null
    var align: MorphicalAlign? = null
    var justify: MorphicalAlign? = null
    var wrap: Boolean? = null
    /** Property → token path (color.bg.default) or keyword (none, fill, hug). For the inspector and tests. */
    val tokens: MutableMap<String, String> = mutableMapOf()
}

/** Content color that children without their own color inherit (counterpart of currentColor and foregroundStyle). */
val LocalMorphicalContentColor = compositionLocalOf { Color.Unspecified }

/**
 * Trigger modifier from a component that wraps an element in a slot (Popover, Select): expansion, action and focus target.
 * Compose has no asChild; the element in the slot (Pressable, a project element) reads the modifier and applies it to its own node,
 * it does not pass it to its children. Without a wrapper it is empty.
 */
val LocalMorphicalTrigger = compositionLocalOf<Modifier> { Modifier }

/** Tokens of the active mode (set by ThemeProvider, default light). */
val LocalMorphicalTokens = compositionLocalOf<MorphicalTokens> { MorphicalTokensLight }

// --- inspector (counterpart of data-state in the DOM and MorphicalInspector in SwiftUI) ---

/** Active states of a part. The conformance harness reads them from the semantics tree. */
val MorphicalStatesKey = SemanticsPropertyKey<List<String>>("MorphicalStates")
/** Token paths of the part style (property → token or keyword). */
val MorphicalTokensKey = SemanticsPropertyKey<Map<String, String>>("MorphicalTokens")
/** Component part, when the node carries its own test tag (a collection item with identity from the fixture). */
val MorphicalPartKey = SemanticsPropertyKey<String>("MorphicalPart")
var SemanticsPropertyReceiver.morphicalStates by MorphicalStatesKey
var SemanticsPropertyReceiver.morphicalTokens by MorphicalTokensKey

/** Part test tag (counterpart of the mf-<Name>__<part> class): root mf.<Name>, part mf.<Name>.<part>. */
fun morphicalTag(component: String, part: String) = if (part == "root") "mf.$component" else "mf.$component.$part"

/**
 * Part report: test tag, active states and style tokens in the semantics tree. It does not change accessibility
 * (a screen reader does not read custom keys) and does not merge children.
 */
fun Modifier.morphicalInspect(component: String, part: String, states: List<String>, tokens: Map<String, String>, identify: Boolean = true, tag: String? = null): Modifier =
    (if (tag != null) this.testTag(tag) else if (identify) this.testTag(morphicalTag(component, part)) else this).semantics {
        morphicalStates = states
        morphicalTokens = tokens.toMap()
        if (tag != null) this[MorphicalPartKey] = morphicalTag(component, part)
    }

// --- applying style and layout (counterpart of the generated CSS and morphicalStyle in SwiftUI) ---

/** Text style that children without their own typography inherit (Compose Foundation has no LocalTextStyle). */
val LocalMorphicalTextStyle = compositionLocalOf { TextStyle.Default }

/** Text truncation to lines (truncate in TYP-01), inherited by MorphicalPlainText. */
val LocalMorphicalMaxLines = compositionLocalOf { Int.MAX_VALUE }

/**
 * Part box model: size (fill, fixed, iconSize, min and max width), shadow, focus ring offset, background and border with
 * radius, padding and opacity. [MorphicalProvide] supplies the content color and typography.
 */
fun Modifier.morphicalStyle(s: MorphicalPartStyle): Modifier {
    var m = this
    val shape = RoundedCornerShape(s.radius ?: 0.dp)
    m = when (val w = s.width) {
        MorphicalLength.Fill -> m.fillMaxWidth()
        is MorphicalLength.Fixed -> m.width(w.value)
        else -> s.iconSize?.let { m.width(it) } ?: m
    }
    m = when (val h = s.height) {
        MorphicalLength.Fill -> m.fillMaxHeight()
        is MorphicalLength.Fixed -> m.height(h.value)
        else -> s.iconSize?.let { m.height(it) } ?: m
    }
    if (s.minWidth != null || s.maxWidth != null) m = m.widthIn(min = s.minWidth ?: Dp.Unspecified, max = s.maxWidth ?: Dp.Unspecified)
    s.minHeight?.let { m = m.heightIn(min = it) }
    s.shadow?.let { sh -> m = m.shadow(sh.blur / 2, shape, ambientColor = sh.color, spotColor = sh.color) }
    s.focusRing?.let { ring -> m = m.morphicalFocusRing(ring, s.radius ?: 0.dp) }
    s.background?.let { m = m.background(it, shape) }
    if ((s.borderWidth ?: 0.dp) > 0.dp && s.borderColor != null) m = m.border(s.borderWidth!!, s.borderColor!!, shape)
    if (s.radius != null) m = m.clip(shape)
    if (s.paddingX != null || s.paddingY != null) m = m.padding(horizontal = s.paddingX ?: 0.dp, vertical = s.paddingY ?: 0.dp)
    s.opacity?.let { m = m.alpha(it) }
    return m
}

/** Focus ring outside the element (counterpart of outline with outline-offset). */
fun Modifier.morphicalFocusRing(ring: MorphicalFocusRing, radius: Dp): Modifier = drawBehind {
    val o = (ring.offset + ring.width / 2).toPx()
    drawRoundRect(
        ring.color, Offset(-o, -o), Size(size.width + 2 * o, size.height + 2 * o),
        CornerRadius((radius + ring.offset).toPx()), style = Stroke(ring.width.toPx()),
    )
}

/** Content color and typography of a part for children (text, icons and spinner inherit them). */
@Composable
fun MorphicalProvide(s: MorphicalPartStyle, content: @Composable () -> Unit) {
    val color = s.foreground ?: LocalMorphicalContentColor.current
    val base = LocalMorphicalTextStyle.current
    val text = (s.typography?.textStyle?.let { base.merge(it) } ?: base).let { t ->
        when (s.textDecoration) {
            "underline" -> t.copy(textDecoration = TextDecoration.Underline)
            "none" -> t.copy(textDecoration = TextDecoration.None)
            else -> t
        }
    }.let { t ->
        when (s.textAlign) {
            "start" -> t.copy(textAlign = TextAlign.Start)
            "center" -> t.copy(textAlign = TextAlign.Center)
            "end" -> t.copy(textAlign = TextAlign.End)
            else -> t
        }
    }
    CompositionLocalProvider(LocalMorphicalContentColor provides color, LocalMorphicalTextStyle provides text, content = content)
}

/** Text with inherited color and typography (counterpart of text in a CSS container). */
@Composable
fun MorphicalPlainText(
    text: String,
    modifier: Modifier = Modifier,
    maxLines: Int = LocalMorphicalMaxLines.current,
    overflow: TextOverflow = if (maxLines == Int.MAX_VALUE) TextOverflow.Clip else TextOverflow.Ellipsis,
) {
    val color = LocalMorphicalContentColor.current.takeIf { it != Color.Unspecified } ?: Color.Black
    val collect = LocalMorphicalTextCollector.current
    if (collect != null) SideEffect { collect(text) }
    BasicText(text, modifier, style = LocalMorphicalTextStyle.current.copy(color = color), maxLines = maxLines, overflow = overflow)
}

/**
 * Flex layout (counterpart of flexbox): axis, gap, cross axis alignment and main axis distribution (between),
 * with wrapping via FlowRow / FlowColumn. The default is the horizontal axis and start alignment.
 */
@Composable
fun MorphicalFlex(s: MorphicalPartStyle, modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    val gap = s.gap ?: 0.dp
    val vertical = s.direction == MorphicalAxis.vertical
    val main = when (s.justify) {
        MorphicalAlign.center -> Arrangement.spacedBy(gap, Alignment.CenterHorizontally)
        MorphicalAlign.end -> Arrangement.spacedBy(gap, Alignment.End)
        MorphicalAlign.between -> Arrangement.SpaceBetween
        else -> Arrangement.spacedBy(gap, Alignment.Start)
    }
    val mainV = when (s.justify) {
        MorphicalAlign.center -> Arrangement.spacedBy(gap, Alignment.CenterVertically)
        MorphicalAlign.end -> Arrangement.spacedBy(gap, Alignment.Bottom)
        MorphicalAlign.between -> Arrangement.SpaceBetween
        else -> Arrangement.spacedBy(gap, Alignment.Top)
    }
    if (vertical) {
        val cross = when (s.align) {
            MorphicalAlign.center -> Alignment.CenterHorizontally
            MorphicalAlign.end -> Alignment.End
            else -> Alignment.Start
        }
        if (s.wrap == true) FlowColumn(modifier, verticalArrangement = mainV, horizontalArrangement = Arrangement.spacedBy(gap)) { content() }
        else Column(modifier.then(if (s.align == MorphicalAlign.stretch) Modifier.width(IntrinsicSize.Max) else Modifier), verticalArrangement = mainV, horizontalAlignment = cross) { content() }
    } else {
        val cross = when (s.align) {
            MorphicalAlign.center -> Alignment.CenterVertically
            MorphicalAlign.end -> Alignment.Bottom
            else -> Alignment.Top
        }
        if (s.wrap == true) FlowRow(modifier, horizontalArrangement = main, verticalArrangement = Arrangement.spacedBy(gap)) { content() }
        else Row(modifier.then(if (s.align == MorphicalAlign.stretch) Modifier.height(IntrinsicSize.Max) else Modifier), horizontalArrangement = main, verticalAlignment = cross) { content() }
    }
}

// --- linking a label with a field (counterpart of <label for> and aria-describedby, MorphicalLabelPair in SwiftUI) ---

/** Link of one field: name from the label, description (hint, error) and field focus for a label press. */
class MorphicalFieldLink {
    var label by mutableStateOf<String?>(null)
    var description by mutableStateOf<String?>(null)
    val focus = FocusRequester()
    var attached by mutableStateOf(false)
}

/** Registry of links by field id. The parent (form, scene) supplies it through LocalMorphicalFields. */
class MorphicalFields {
    private val links = mutableStateMapOf<String, MorphicalFieldLink>()
    fun link(id: String): MorphicalFieldLink = links.getOrPut(id) { MorphicalFieldLink() }
}

val LocalMorphicalFields = staticCompositionLocalOf<MorphicalFields?> { null }

/** Collects content text (a label with for finds out what name it gives the field). MorphicalPlainText reports its text into it. */
val LocalMorphicalTextCollector = compositionLocalOf<((String) -> Unit)?> { null }

/** Field with an id: name and description from the linked label, focus for a label press. Without a registry it changes nothing. */
fun Modifier.morphicalFieldId(id: String?): Modifier = composed {
    val link = id?.let { LocalMorphicalFields.current?.link(it) } ?: return@composed this
    DisposableEffect(link) {
        link.attached = true
        onDispose { link.attached = false }
    }
    this.focusRequester(link.focus).semantics {
        link.label?.let { contentDescription = it }
        link.description?.let { stateDescription = it }
    }
}
