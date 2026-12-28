// Runtime types for generated tokens (Generated/MorphicalTokens.swift).
// This file is part of the generator, not its output: it is changed by hand together with tools/generate/tokens.mjs.
import SwiftUI

public extension Color {
    init(hex: UInt32, alpha: Double) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255,
            opacity: alpha
        )
    }
}

public struct MorphicalBezier: Sendable {
    public let x1, y1, x2, y2: Double
    public init(_ x1: Double, _ y1: Double, _ x2: Double, _ y2: Double) {
        (self.x1, self.y1, self.x2, self.y2) = (x1, y1, x2, y2)
    }
}

public struct MorphicalTypography: Sendable {
    public let fontFamily: [String]
    public let size: CGFloat
    public let weight: Font.Weight
    public let lineHeight: CGFloat
    public let letterSpacing: CGFloat

    /// Font from the first installed named family; otherwise the system font in the design of the first generic name
    /// (monospace → monospaced, serif → serif). The size scales with Dynamic Type: a named font relative to body, a system
    /// font through the body font metrics.
    public var font: Font {
        for name in fontFamily {
            if let design = Self.genericDesigns[name] { return .system(size: Self.scaled(size), weight: weight, design: design) }
            if Self.isInstalled(name, size: size) { return .custom(name, size: size, relativeTo: .body).weight(weight) }
        }
        return .system(size: Self.scaled(size), weight: weight)
    }

    private static func scaled(_ size: CGFloat) -> CGFloat {
        #if canImport(UIKit)
        return UIFontMetrics(forTextStyle: .body).scaledValue(for: size)
        #else
        return size
        #endif
    }

    private static func isInstalled(_ name: String, size: CGFloat) -> Bool {
        #if canImport(UIKit)
        return UIFont(name: name, size: size) != nil
        #elseif canImport(AppKit)
        return NSFont(name: name, size: size) != nil
        #else
        return false
        #endif
    }

    private static let genericDesigns: [String: Font.Design] = [
        "system-ui": .default, "sans-serif": .default, "ui-sans-serif": .default,
        "serif": .serif, "ui-serif": .serif, "monospace": .monospaced, "ui-monospace": .monospaced,
    ]
}

public struct MorphicalFocusRing: Sendable {
    public let color: Color
    public let width: CGFloat
    public let offset: CGFloat
}

public struct MorphicalShadow: Sendable {
    public let color: Color
    public let x, y, blur, spread: CGFloat
}

public struct MorphicalTransitionToken: Sendable {
    public let duration: Double
    public let delay: Double
    public let curve: MorphicalBezier

    public var animation: Animation {
        .timingCurve(curve.x1, curve.y1, curve.x2, curve.y2, duration: duration).delay(delay)
    }
}

// MARK: - Component contract (counterpart of runtime.ts in React)

/// Length from the visuals: `fill` (the whole available width), `hug` (per content) or a fixed value from a token.
public enum MorphicalLength: Sendable, Equatable {
    case fill
    case hug
    case fixed(CGFloat)

    /// Fixed length, or nil for fill and hug.
    public var points: CGFloat? { if case .fixed(let v) = self { v } else { nil } }
}

public enum MorphicalAxis: Sendable { case horizontal, vertical }
public enum MorphicalAlign: Sendable { case start, center, end, stretch, baseline, between }

/// Press input type. SwiftUI does not provide it for Button: a tap is touch, VoiceOver and keyboard are virtual.
public enum MorphicalPointerType: String, Sendable, Codable { case mouse, touch, pen, keyboard, virtual }

/// Resolved style of one part: values from tokens and with them the token path (or keyword) in `tokens`.
/// A nil value means the visuals do not set it (it is inherited or the platform default applies).
public struct MorphicalPartStyle: Sendable {
    public var background: Color?
    public var foreground: Color?
    public var borderColor: Color?
    public var borderWidth: CGFloat?
    public var radius: CGFloat?
    public var paddingX: CGFloat?
    public var paddingY: CGFloat?
    public var gap: CGFloat?
    public var width: MorphicalLength?
    public var height: MorphicalLength?
    public var minWidth: CGFloat?
    public var maxWidth: CGFloat?
    public var minHeight: CGFloat?
    public var iconSize: CGFloat?
    public var opacity: Double?
    public var shadow: MorphicalShadow?
    public var focusRing: MorphicalFocusRing?
    public var typography: MorphicalTypography?
    public var transition: MorphicalTransitionToken?
    /// Transition movement distance (motion.distance.*), used by Transition for slide*.
    public var distance: CGFloat?
    public var textDecoration: String?
    /// Alignment of text lines (start, center, end); components apply it with multilineTextAlignment.
    public var textAlign: String?
    public var direction: MorphicalAxis?
    public var align: MorphicalAlign?
    public var justify: MorphicalAlign?
    public var wrap: Bool?
    /// Property → token path (`color.bg.default`) or keyword (`none`, `fill`, `hug`). For the inspector and tests.
    public var tokens: [String: String] = [:]
    public init() {}
}

/// Inspector: the component reports active states, style and part presence to it. In an app it is nil,
/// the conformance host puts it into the environment and writes the reports for XCUITest (analogous to data-state in the DOM).
open class MorphicalInspector: @unchecked Sendable {
    public init() {}
    open func report(component: String, part: String, present: Bool, states: [String], tokens: [String: String]) {}
}

private struct InspectorKey: EnvironmentKey {
    static let defaultValue: MorphicalInspector? = nil
}

private struct TokensKey: EnvironmentKey {
    static let defaultValue: MorphicalTokens = .light
}

public extension EnvironmentValues {
    var morphicalInspector: MorphicalInspector? {
        get { self[InspectorKey.self] }
        set { self[InspectorKey.self] = newValue }
    }
    /// Tokens of the active mode (set by ThemeProvider, default light).
    var morphicalTokens: MorphicalTokens {
        get { self[TokensKey.self] }
        set { self[TokensKey.self] = newValue }
    }
}

/// Part identifier for XCUITest (counterpart of the mf-<Name>__<part> class): root `mf.<Name>`, part `mf.<Name>.<part>`.
public func morphicalIdentifier(_ component: String, _ part: String) -> String {
    part == "root" ? "mf.\(component)" : "mf.\(component).\(part)"
}

/// Part report for the inspector (state, style, presence) and identifier for XCUITest. A part repeated for collection items
/// (tab, option) passes `item` = the item identifier: it also reports under it (component.identifier), so the state
/// of a specific item can be verified.
public struct MorphicalInspect: ViewModifier {
    @Environment(\.morphicalInspector) private var inspector
    let component: String
    let part: String
    let states: [String]
    let tokens: [String: String]
    let identify: Bool
    let item: String?

    public init(component: String, part: String, states: [String], tokens: [String: String], identify: Bool = true, item: String? = nil) {
        (self.component, self.part, self.states, self.tokens, self.identify, self.item) = (component, part, states, tokens, identify, item)
    }

    public func body(content: Content) -> some View {
        content
            .modifier(Identify(id: identify ? morphicalIdentifier(component, part) : nil))
            .onAppear { send(true) }
            .onDisappear { send(false) }
            .onChange(of: states) { send(true) }
            .onChange(of: tokens) { send(true) }
    }

    private func send(_ present: Bool) {
        inspector?.report(component: component, part: part, present: present, states: states, tokens: tokens)
        if let item { inspector?.report(component: component, part: item, present: present, states: states, tokens: tokens) }
    }

    private struct Identify: ViewModifier {
        let id: String?
        func body(content: Content) -> some View {
            if let id { content.accessibilityIdentifier(id) } else { content }
        }
    }
}

/// JSON key by prop name (Decodable contracts).
public struct MorphicalCodingKey: CodingKey {
    public let stringValue: String
    public var intValue: Int? { nil }
    public init(_ s: String) { stringValue = s }
    public init?(stringValue: String) { self.stringValue = stringValue }
    public init?(intValue: Int) { nil }
}

// MARK: - Applying style and layout (counterpart of the generated CSS)

public extension View {
    /// Applies the resolved style of a part: typography, color, padding, size, background, border, shadow, opacity.
    /// MorphicalFlexLayout handles the layout of children (direction, gap, align, justify, wrap).
    func morphicalStyle(_ s: MorphicalPartStyle, alignment: Alignment = .leading) -> some View {
        modifier(MorphicalStyleModifier(s: s, alignment: alignment))
    }
}

public struct MorphicalStyleModifier: ViewModifier {
    let s: MorphicalPartStyle
    let alignment: Alignment

    public func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: s.radius ?? 0, style: .continuous)
        let fixedW: CGFloat? = { if case .fixed(let v) = s.width { return v } else { return s.iconSize } }()
        let fixedH: CGFloat? = { if case .fixed(let v) = s.height { return v } else { return s.iconSize } }()
        content
            .modifier(Typography(t: s.typography))
            .modifier(Foreground(color: s.foreground))
            .padding(.horizontal, s.paddingX ?? 0)
            .padding(.vertical, s.paddingY ?? 0)
            .frame(width: fixedW, height: fixedH, alignment: alignment)
            .frame(
                minWidth: s.minWidth,
                maxWidth: s.width == .fill ? .infinity : s.maxWidth,
                minHeight: s.minHeight,
                maxHeight: s.height == .fill ? .infinity : nil,
                alignment: alignment
            )
            .background(shape.fill(s.background ?? .clear))
            .overlay(shape.strokeBorder(s.borderColor ?? .clear, lineWidth: s.borderWidth ?? 0))
            .modifier(Shadow(shadow: s.shadow))
            .opacity(s.opacity ?? 1)
    }

    private struct Typography: ViewModifier {
        let t: MorphicalTypography?
        func body(content: Content) -> some View {
            if let t {
                content.font(t.font).tracking(t.letterSpacing).lineSpacing(max(0, t.size * (t.lineHeight - 1)))
            } else {
                content
            }
        }
    }

    private struct Foreground: ViewModifier {
        let color: Color?
        func body(content: Content) -> some View {
            if let color { content.foregroundStyle(color) } else { content }
        }
    }

    private struct Shadow: ViewModifier {
        let shadow: MorphicalShadow?
        func body(content: Content) -> some View {
            if let s = shadow { content.shadow(color: s.color, radius: s.blur / 2, x: s.x, y: s.y) } else { content }
        }
    }
}

/// Flex layout (counterpart of CSS flexbox): axis, gap, cross axis alignment (stretch, baseline),
/// main axis distribution (between) and wrapping into rows. It receives children individually even through AnyView.
public struct MorphicalFlexLayout: Layout {
    public var axis: MorphicalAxis
    public var gap: CGFloat
    public var align: MorphicalAlign
    public var justify: MorphicalAlign
    public var wrap: Bool

    public init(axis: MorphicalAxis = .vertical, gap: CGFloat = 0, align: MorphicalAlign = .stretch, justify: MorphicalAlign = .start, wrap: Bool = false) {
        (self.axis, self.gap, self.align, self.justify, self.wrap) = (axis, gap, align, justify, wrap)
    }

    /// Convenience variant from the part style (direction, gap, align, justify, wrap).
    public init(_ s: MorphicalPartStyle, defaultAxis: MorphicalAxis = .vertical) {
        self.init(axis: s.direction ?? defaultAxis, gap: s.gap ?? 0, align: s.align ?? .stretch, justify: s.justify ?? .start, wrap: s.wrap ?? false)
    }

    public struct Cache {
        var sizes: [CGSize] = []
        var lines: [[Int]] = []
    }

    public func makeCache(subviews: Subviews) -> Cache { Cache() }

    private var horizontal: Bool { axis == .horizontal }
    private func main(_ s: CGSize) -> CGFloat { horizontal ? s.width : s.height }
    private func cross(_ s: CGSize) -> CGFloat { horizontal ? s.height : s.width }

    private func measure(_ subviews: Subviews, _ proposal: ProposedViewSize, _ cache: inout Cache) {
        let crossLimit = horizontal ? proposal.height : proposal.width
        cache.sizes = subviews.map { v in
            horizontal
                ? v.sizeThatFits(ProposedViewSize(width: nil, height: align == .stretch ? crossLimit : nil))
                : v.sizeThatFits(ProposedViewSize(width: crossLimit, height: nil))
        }
        let limit = horizontal ? proposal.width : proposal.height
        cache.lines = []
        var line: [Int] = []
        var used: CGFloat = 0
        for (i, s) in cache.sizes.enumerated() {
            let add = main(s) + (line.isEmpty ? 0 : gap)
            if wrap, let limit, !line.isEmpty, used + add > limit {
                cache.lines.append(line)
                line = [i]
                used = main(s)
            } else {
                line.append(i)
                used += add
            }
        }
        if !line.isEmpty { cache.lines.append(line) }
    }

    private func lineMain(_ line: [Int], _ cache: Cache) -> CGFloat {
        line.reduce(0) { $0 + main(cache.sizes[$1]) } + gap * CGFloat(max(0, line.count - 1))
    }

    private func lineCross(_ line: [Int], _ cache: Cache) -> CGFloat {
        line.map { cross(cache.sizes[$0]) }.max() ?? 0
    }

    public func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout Cache) -> CGSize {
        measure(subviews, proposal, &cache)
        let contentMain = cache.lines.map { lineMain($0, cache) }.max() ?? 0
        let contentCross = cache.lines.reduce(0) { $0 + lineCross($1, cache) } + gap * CGFloat(max(0, cache.lines.count - 1))
        let propMain = horizontal ? proposal.width : proposal.height
        let propCross = horizontal ? proposal.height : proposal.width
        // Main axis: per content, with distribution (justify other than start) the whole offered length.
        let m = (justify != .start || wrap) ? (propMain.map { $0.isFinite ? $0 : contentMain } ?? contentMain) : contentMain
        // Cross axis of a vertical stack with stretch: the whole offered width (like a block element).
        let c = (!horizontal && align == .stretch) ? (propCross.map { $0.isFinite ? $0 : contentCross } ?? contentCross) : contentCross
        return horizontal ? CGSize(width: m, height: c) : CGSize(width: c, height: m)
    }

    public func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout Cache) {
        if cache.sizes.count != subviews.count { measure(subviews, proposal, &cache) }
        let mainSize = horizontal ? bounds.width : bounds.height
        let crossSize = horizontal ? bounds.height : bounds.width
        var crossPos: CGFloat = 0
        for line in cache.lines {
            let lc = cache.lines.count == 1 ? max(lineCross(line, cache), crossSize) : lineCross(line, cache)
            let free = max(0, mainSize - lineMain(line, cache))
            var pos: CGFloat
            var spacing = gap
            switch justify {
            case .center: pos = free / 2
            case .end: pos = free
            case .between:
                pos = 0
                if line.count > 1 { spacing = gap + free / CGFloat(line.count - 1) }
            default: pos = 0
            }
            let baselines = line.map { subviews[$0].dimensions(in: .unspecified)[VerticalAlignment.firstTextBaseline] }
            let maxBaseline = baselines.max() ?? 0
            for (k, i) in line.enumerated() {
                let s = cache.sizes[i]
                var c = cross(s)
                var off: CGFloat
                switch align {
                case .center: off = (lc - c) / 2
                case .end: off = lc - c
                case .stretch: off = 0; c = lc
                case .baseline: off = horizontal ? maxBaseline - baselines[k] : 0
                default: off = 0
                }
                let point = horizontal
                    ? CGPoint(x: bounds.minX + pos, y: bounds.minY + crossPos + off)
                    : CGPoint(x: bounds.minX + crossPos + off, y: bounds.minY + pos)
                let size = horizontal ? ProposedViewSize(width: s.width, height: c) : ProposedViewSize(width: c, height: s.height)
                subviews[i].place(at: point, anchor: .topLeading, proposal: size)
                pos += main(s) + spacing
            }
            crossPos += lc + gap
        }
    }
}

public extension View {
    /// Container as one accessibility element with children (role generic): the identifier belongs to the container, not the children.
    func morphicalContainer() -> some View {
        accessibilityElement(children: .contain)
    }
}

/// Links a standalone label with an element (counterpart of <label for>): the label and the element get accessibilityLabeledPair
/// with the same id and namespace. The parent (form, scene) sets it, MorphicalLabel reads it from the environment.
public struct MorphicalLabelPair: @unchecked Sendable {
    public let id: String
    public let namespace: Namespace.ID
    public init(id: String, namespace: Namespace.ID) { (self.id, self.namespace) = (id, namespace) }
}

private struct LabelPairKey: EnvironmentKey {
    static let defaultValue: MorphicalLabelPair? = nil
}

public extension EnvironmentValues {
    var morphicalLabelPair: MorphicalLabelPair? {
        get { self[LabelPairKey.self] }
        set { self[LabelPairKey.self] = newValue }
    }
}
