// Runtime support for generated contracts (src/generated/*.contract.ts).
// Part of the generator, not its output: changed by hand together with tools/generate/react-native.mjs.
import { createContext, createElement, useContext, type ReactNode } from 'react';
import { I18nManager, Platform, type TextStyle, type ViewStyle } from 'react-native';
import { MORPHICAL_DENSITIES, MORPHICAL_TOKENS, type MorphicalDensity, type MorphicalMode, type MorphicalTokens } from './generated/tokens';

export type { MorphicalMode, MorphicalTokens };
export type PointerType = 'mouse' | 'touch' | 'pen' | 'keyboard' | 'virtual';
/** Abstract icon name (check, chevronDown): the names of the icon set, the project's own included. */
export type { IconName } from './generated/icons';

/** Direction of the layout around, set by LocaleProvider and by a component with a locale of its own; null = the app's (I18nManager). */
export const LayoutRtlContext = createContext<boolean | null>(null);
/** Whether the layout around runs right to left. */
export function useIconMirror(): boolean {
  return useContext(LayoutRtlContext) ?? I18nManager.isRTL;
}

// --- token values -------------------------------------------------------------

export interface Typography { fontFamily: string[]; fontSize: number; fontWeight: number; lineHeight: number; letterSpacing: number }
export interface FocusRing { color: string; width: number; offset: number }
export interface Shadow { color: string; offsetX: number; offsetY: number; blur: number; spread: number }
export interface TransitionToken { duration: number; delay: number; timingFunction: [number, number, number, number] }

/**
 * Font family for a token list. React Native cannot tell whether a named font is bundled, so named fonts are used only when
 * the app registers them (registerFonts); otherwise the first generic name maps to a system font (monospace → Menlo /
 * monospace, serif → Georgia / serif, sans → the system font).
 */
const bundledFonts = new Set<string>();
export function registerFonts(...names: string[]): void { for (const n of names) bundledFonts.add(n); }
const GENERIC: Record<string, { ios?: string; default?: string } | null> = {
  'system-ui': null, 'sans-serif': null, 'ui-sans-serif': null,
  serif: { ios: 'Georgia', default: 'serif' }, 'ui-serif': { ios: 'Georgia', default: 'serif' },
  monospace: { ios: 'Menlo', default: 'monospace' }, 'ui-monospace': { ios: 'Menlo', default: 'monospace' },
};
export function fontFamilyFor(list: string[]): string | undefined {
  for (const name of list) {
    if (name in GENERIC) { const g = GENERIC[name]; return g ? Platform.select(g) : undefined; }
    if (bundledFonts.has(name)) return name;
  }
  return undefined;
}

/** Typography token as a React Native text style. lineHeight in the token is a multiplier, React Native wants points. */
export function textStyle(t: Typography): TextStyle {
  return {
    fontFamily: fontFamilyFor(t.fontFamily),
    fontSize: t.fontSize,
    fontWeight: String(t.fontWeight) as TextStyle['fontWeight'],
    lineHeight: Math.round(t.fontSize * t.lineHeight),
    letterSpacing: t.letterSpacing,
  };
}

// --- theme --------------------------------------------------------------------

export interface MorphicalTheme { mode: MorphicalMode; tokens: MorphicalTokens }
export const MorphicalThemeContext = createContext<MorphicalTheme>({ mode: 'light', tokens: MORPHICAL_TOKENS.light });
/** Density of the nearest DensityProvider (SYS-08), undefined = the seed's. Independent of the theme, so the two nest in any order. */
export const MorphicalDensityContext = createContext<MorphicalDensity | undefined>(undefined);
const densityCache = new WeakMap<MorphicalTokens, Map<MorphicalDensity, MorphicalTokens>>();
function withDensity(tokens: MorphicalTokens, density: MorphicalDensity | undefined): MorphicalTokens {
  if (!density) return tokens;
  let byDensity = densityCache.get(tokens);
  if (!byDensity) densityCache.set(tokens, (byDensity = new Map()));
  let out = byDensity.get(density);
  if (!out) {
    const replaced = Object.entries(MORPHICAL_DENSITIES[density]).map(([to, from]) => [to, tokens[from as keyof MorphicalTokens]]);
    byDensity.set(density, (out = { ...tokens, ...Object.fromEntries(replaced) } as MorphicalTokens));
  }
  return out;
}
/** Tokens of the nearest theme (ThemeProvider), light without one, with the control sizes of the nearest density. */
export const useMorphicalTokens = () => withDensity(useContext(MorphicalThemeContext).tokens, useContext(MorphicalDensityContext));
export const useMorphicalTheme = () => useContext(MorphicalThemeContext);
export { MORPHICAL_TOKENS };

/** Content color of the nearest component with a foreground (the counterpart of CSS currentColor): Icon and Spinner without a tone take it. */
export const ForegroundContext = createContext<string | undefined>(undefined);
export const useForeground = () => useContext(ForegroundContext);

/**
 * Safe area insets of the window (status bar, notch, home indicator), in points. React Native core has no safe area API
 * (SafeAreaView is deprecated and iOS only), and the package adds no native dependency: the app provides the insets once
 * near its root from its own module, e.g. `<MorphicalSafeAreaContext.Provider value={useSafeAreaInsets()}>` with
 * react-native-safe-area-context. Without a provider every inset is 0. A component that pads an edge for its subtree
 * (AppShell around its header and footer) provides that edge as 0 inside, so a nested bar (BottomNav) does not add it again.
 */
export interface SafeAreaInsets { top: number; right: number; bottom: number; left: number }
export const MorphicalSafeAreaContext = createContext<SafeAreaInsets>({ top: 0, right: 0, bottom: 0, left: 0 });
export const useMorphicalSafeArea = () => useContext(MorphicalSafeAreaContext);

// --- states -------------------------------------------------------------------

type Scalar = string | number | boolean | null;
export type Condition = { $state?: string | string[] } & Record<string, Scalar | { in: Scalar[] } | { not: Scalar } | string[] | undefined>;

export interface StateDef {
  name: string;
  priority: number;
  from?: string;
  when?: Condition;
  suppresses: string[];
}

const norm = (v: unknown) => (v === undefined ? null : v);

/** Evaluates a spec condition over props and active states (AND of all keys). */
export function matches(cond: Condition, props: Record<string, unknown>, active: ReadonlySet<string> = new Set()): boolean {
  return Object.entries(cond).every(([k, c]) => {
    if (k === '$state') return ([] as string[]).concat(c as string | string[]).some((s) => active.has(s));
    const v = norm(props[k]);
    if (c && typeof c === 'object' && !Array.isArray(c)) {
      if ('in' in c) return c.in.includes(v as Scalar);
      if ('not' in c) return v !== c.not;
    }
    return v === c;
  });
}

/** Active states: interaction (from) + conditional (when), then suppression (suppresses). Sorted by priority. */
export function resolveStates(defs: readonly StateDef[], props: Record<string, unknown>, interaction: Record<string, boolean | undefined>): string[] {
  const active = new Set<string>();
  for (const d of defs) if (d.from && interaction[d.name]) active.add(d.name);
  // Two passes: a condition may test another state ($state).
  for (let pass = 0; pass < 2; pass++) {
    for (const d of defs) if (d.when && matches(d.when, props, active)) active.add(d.name);
  }
  const suppressed = new Set(defs.filter((d) => active.has(d.name)).flatMap((d) => d.suppresses));
  return defs.filter((d) => active.has(d.name) && !suppressed.has(d.name)).map((d) => d.name);
}

/** Props with filled-in defaults: a prop with a default is not undefined, the type follows props. */
export type Resolved<P, D> = P & { [K in keyof D & keyof P]-?: Exclude<P[K], undefined> };

export function resolveContract<P extends object, D extends object>(
  props: P,
  defaults: D,
  states: readonly StateDef[],
  interaction: Record<string, boolean | undefined>,
) {
  const p = { ...defaults } as Record<string, unknown>;
  for (const [k, v] of Object.entries(props)) if (v !== undefined) p[k] = v;
  const active = resolveStates(states, p, interaction);
  const has = (s: string) => active.includes(s);
  return { props: p as Resolved<P, D>, states: active, has };
}

/** States of one item of a repeated part. */
export function resolveItemState(props: object, defaults: object, states: readonly StateDef[], interaction: Record<string, boolean | undefined>) {
  const p = { ...defaults } as Record<string, unknown>;
  for (const [k, v] of Object.entries(props)) if (v !== undefined) p[k] = v;
  const active = resolveStates(states, p, interaction);
  return { states: active, has: (s: string) => active.includes(s) };
}

// --- style --------------------------------------------------------------------

const FLEX = { start: 'flex-start', end: 'flex-end', center: 'center', stretch: 'stretch', baseline: 'baseline', between: 'space-between' } as const;

/**
 * Style of one part, resolved from the spec's visual section. style = React Native style (View and Text props together:
 * a component passes the text part to Text, the rest to View). Values that are not a style (icon size, focus ring,
 * transition, distance, foreground for icons) are separate fields. tokens = what the conformance harness compares:
 * property → token path (or literal value).
 */
export class PartStyle {
  style: ViewStyle & TextStyle = {};
  tokens: Record<string, string> = {};
  foreground?: string;
  iconSize?: number;
  focusRing?: FocusRing;
  transition?: TransitionToken;
  typography?: Typography;
  distance?: number;

  set(prop: string, value: unknown, record: string): void {
    const s = this.style as Record<string, unknown>;
    const none = value === 'none' || value === null || value === undefined;
    this.tokens[prop] = record;
    switch (prop) {
      case 'background': s.backgroundColor = none ? 'transparent' : value; break;
      case 'borderColor': s.borderColor = none ? 'transparent' : value; break;
      case 'foreground':
        this.foreground = none ? undefined : (value as string);
        if (none) delete s.color; else s.color = value;
        break;
      case 'borderWidth': s.borderWidth = none ? 0 : value; break;
      case 'radius': s.borderRadius = none ? 0 : value; break;
      case 'paddingX': s.paddingHorizontal = none ? 0 : value; break;
      case 'paddingY': s.paddingVertical = none ? 0 : value; break;
      case 'gap': s.gap = none ? 0 : value; break;
      case 'width':
        delete s.width; delete s.alignSelf;
        if (value === 'fill') s.alignSelf = 'stretch';
        else if (value === 'hug') s.alignSelf = 'flex-start';
        else if (!none) s.width = value;
        break;
      case 'height':
        delete s.height; delete s.flexGrow;
        if (value === 'fill') s.flexGrow = 1;
        else if (value !== 'hug' && !none) s.height = value;
        break;
      case 'minWidth': if (none) delete s.minWidth; else s.minWidth = value; break;
      case 'minHeight': if (none) delete s.minHeight; else s.minHeight = value; break;
      case 'maxWidth': if (none) delete s.maxWidth; else s.maxWidth = value; break;
      case 'opacity': s.opacity = none ? 1 : value; break;
      case 'iconSize': this.iconSize = none ? undefined : (value as number); break;
      case 'distance': this.distance = none ? undefined : (value as number); break;
      case 'focusRing': this.focusRing = none ? undefined : (value as FocusRing); break;
      case 'transition': this.transition = none ? undefined : (value as TransitionToken); break;
      case 'shadow': {
        if (none) { delete s.boxShadow; break; }
        const v = value as Shadow;
        s.boxShadow = `${v.offsetX}px ${v.offsetY}px ${v.blur}px ${v.spread}px ${v.color}`;
        break;
      }
      case 'typography':
        if (none) break;
        this.typography = value as Typography;
        Object.assign(s, textStyle(value as Typography));
        break;
      case 'textDecoration': s.textDecorationLine = value === 'underline' ? 'underline' : value === 'line-through' ? 'line-through' : 'none'; break;
      case 'textAlign': s.textAlign = value === 'center' ? 'center' : value === 'end' ? 'right' : 'left'; break;
      case 'direction': s.flexDirection = value === 'vertical' ? 'column' : 'row'; break;
      case 'align': s.alignItems = FLEX[value as keyof typeof FLEX]; break;
      case 'justify': s.justifyContent = FLEX[value as keyof typeof FLEX]; break;
      case 'wrap': s.flexWrap = value === 'wrap' ? 'wrap' : 'nowrap'; break;
      default: throw new Error(`Style property ${prop} has no React Native mapping.`);
    }
  }

  /** View part of the style (without text properties). */
  get view(): ViewStyle {
    const { color, fontFamily, fontSize, fontWeight, lineHeight, letterSpacing, textDecorationLine, textAlign, ...rest } = this.style;
    return rest;
  }
  /** Text part of the style. */
  get text(): TextStyle {
    const { color, fontFamily, fontSize, fontWeight, lineHeight, letterSpacing, textDecorationLine, textAlign } = this.style;
    return Object.fromEntries(Object.entries({ color, fontFamily, fontSize, fontWeight, lineHeight, letterSpacing, textDecorationLine, textAlign }).filter(([, v]) => v !== undefined));
  }
  /** Focus ring as an outline (React Native 0.77+), for the focusVisible state. */
  get outline(): ViewStyle {
    const r = this.focusRing;
    return r ? { outlineColor: r.color, outlineWidth: r.width, outlineOffset: r.offset, outlineStyle: 'solid' } : {};
  }
}

// --- inspection -----------------------------------------------------------------

/**
 * Props that identify a part for the conformance harness: testID mf.<Component>[.<part>], active states and style tokens.
 * Unknown props on host components are not sent to the native side. A composing component passes its own root report to
 * the composed one as mfInspect: the composed component then reports the composing identity on its root.
 */
export interface InspectProps {
  testID: string;
  mfStates: string;
  mfTokens: Record<string, string>;
  /** The part, when testID carries the item's own identity (tag). */
  mfPart?: string;
}

/**
 * tag: the item's own testID (identity from the fixture, e.g. mf-fixture.tabA). The element then keeps that testID and
 * reports the part as mfPart <Component>.<part>, so one element is both the fixture item and the part.
 */
export function inspect(component: string, part: string, states: readonly string[], style?: PartStyle, override?: InspectProps, tag?: string): InspectProps {
  if (override) return override;
  const id = part === 'root' ? `mf.${component}` : `mf.${component}.${part}`;
  return {
    testID: tag ?? id,
    mfStates: states.join(' '),
    mfTokens: style?.tokens ?? {},
    ...(tag ? { mfPart: id } : {}),
  };
}

/** Scenario fixtures (src/fixtures): values for given and the scene around the component. Scene parts carry testID mf-fixture.<name>. */
export interface Fixture {
  parts?: Record<string, ReactNode>;
  Scene?: import('react').ComponentType<{ children: ReactNode }>;
  /** Test implementations of the component's adapters; a scenario with adapters: [name] plugs them in. */
  adapters?: AdapterImplementations;
  /**
   * Sizes the system would report for a scrolling part (part → size), for a component that decides by them. Jest lays nothing out: the harness
   * reports them after mounting and, one point higher each time, after every change of props. The offset never changes.
   */
  scroll?: Record<string, { width: number; height: number; contentHeight: number }>;
  /**
   * Fixture parts the component renders itself (calendar days, date segments), found by their accessible name: part →
   * name. The harness looks a fixture target up by testID first, then by this name. within: only inside that part, when
   * two parts hold elements of the same name (the day segments of a range's two fields). part: the part of a composed
   * component (ResultPage.title), when its name differs between scenarios; of more parts the first one in the tree.
   */
  names?: Record<string, string | { name: string; within: string } | { part: string | string[] }>;
}

// --- fields (label ↔ field) ------------------------------------------------------

/**
 * A label names a field through aria-labelledby (Android) pointing at the nativeID of the label text; the composing
 * component also sets accessibilityLabel for iOS, which has no labelledby. A press on a label focuses the field
 * registered under the same id.
 */
export const labelIdFor = (fieldId: string) => `${fieldId}-label`;
const fields = new Map<string, { focus(): void }>();
export function registerField(id: string, field: { focus(): void } | null) {
  if (field) fields.set(id, field);
  else fields.delete(id);
}
export const focusField = (id: string) => fields.get(id)?.focus();
/** The element registered under the id, for moving the accessibility focus to it without the keyboard. */
export const fieldElement = (id: string) => fields.get(id) ?? null;

// --- adapters (D13) -------------------------------------------------------------------

/** A component's adapter implementations, e.g. { iconArtwork: (p) => … }. */
export type AdapterImplementations = Record<string, ((params: any) => unknown) | undefined>;
/** Adapters by component name: { Icon: IconAdapters, Logo: LogoAdapters }. */
export type MorphicalAdapterMap = Partial<Record<string, AdapterImplementations>>;

const AdaptersContext = createContext<MorphicalAdapterMap>({});

/**
 * Where a project plugs in its adapter code (D13), once near the root of the app: the implementation lives in the project's
 * own folder (custom/), the component calls it through use<Name>Adapters() and falls back to the spec's fallback without it.
 * Nested providers add to (and override) the outer ones, per component and adapter.
 */
export function MorphicalAdapters({ adapters, children }: { adapters: MorphicalAdapterMap; children?: ReactNode }) {
  const outer = useContext(AdaptersContext);
  const value: MorphicalAdapterMap = { ...outer };
  for (const [k, v] of Object.entries(adapters)) value[k] = { ...outer[k], ...v };
  return createElement(AdaptersContext.Provider, { value }, children);
}

/** Adapters of one component; generated contracts wrap it as use<Name>Adapters(). */
export function useAdapters<T>(component: string): Partial<T> {
  return (useContext(AdaptersContext)[component] ?? {}) as Partial<T>;
}
