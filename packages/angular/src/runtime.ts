// Runtime support for generated contracts (src/generated/*.contract.ts) and fixtures.
// Part of the generator, not its output: changed by hand together with tools/generate/angular.mjs.
// The state logic is the same as packages/react/src/runtime.ts (same DOM contract); keep the two in step.
import {
  DestroyRef,
  DOCUMENT,
  Directive,
  ElementRef,
  HostAttributeToken,
  InjectionToken,
  Renderer2,
  TemplateRef,
  ViewContainerRef,
  afterNextRender,
  afterRenderEffect,
  effect,
  inject,
  makeEnvironmentProviders,
  input,
  reflectComponentType,
  signal,
  untracked,
  type ComponentRef,
  type EmbeddedViewRef,
  type EnvironmentProviders,
  type InputSignal,
  type InputSignalWithTransform,
  type ModelSignal,
  type OutputEmitterRef,
  type OutputRef,
  type Signal,
  type Type,
} from '@angular/core';
import { SIGNAL } from '@angular/core/primitives/signals';

export type PointerType = 'mouse' | 'touch' | 'pen' | 'keyboard' | 'virtual';
/** Abstract icon name (check, chevronDown): the names of the icon set, the project's own included. */
export type { IconName } from './generated/icons';
/** Content of a node prop other than children (children are projected with ng-content): a template or plain text. */
export type MfContent = TemplateRef<unknown> | string;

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

const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

export function resolveContract<P extends object, D extends object>(
  props: P,
  defaults: D,
  states: readonly StateDef[],
  dataProps: readonly string[],
  interaction: Record<string, boolean | undefined>,
) {
  const p = { ...defaults } as Record<string, unknown>;
  for (const [k, v] of Object.entries(props)) if (v !== undefined) p[k] = v;
  const active = resolveStates(states, p, interaction);
  const dataAttributes: Record<string, string> = {};
  for (const k of dataProps) {
    const v = p[k];
    if (v !== null && v !== undefined) dataAttributes[`data-${kebab(k)}`] = String(v);
  }
  if (active.length) dataAttributes['data-state'] = active.join(' ');
  const has = (s: string) => active.includes(s);
  return { props: p as Resolved<P, D>, states: active, has, dataAttributes };
}

/** State of a repeated part's item: active states and the data-state attribute for the item element. */
export function resolveItemState(
  props: object,
  defaults: object,
  states: readonly StateDef[],
  interaction: Record<string, boolean | undefined>,
) {
  const p = { ...defaults } as Record<string, unknown>;
  for (const [k, v] of Object.entries(props)) if (v !== undefined) p[k] = v;
  const active = resolveStates(states, p, interaction);
  return { states: active, has: (s: string) => active.includes(s), dataState: active.length ? active.join(' ') : undefined };
}

/**
 * Applies a record of attributes to its element and removes the ones that are no longer in it (Angular has no
 * attribute spread). Used for the contract's data attributes: `<div [mfAttrs]="contract().dataAttributes">`.
 */
@Directive({ selector: '[mfAttrs]' })
export class MfAttrs {
  readonly mfAttrs = input.required<Record<string, string | null | undefined>>();
  private readonly el = inject<ElementRef<Element>>(ElementRef);
  private readonly renderer = inject(Renderer2);
  private applied = new Set<string>();

  constructor() {
    effect(() => {
      const next = this.mfAttrs();
      const keep = new Set<string>();
      for (const [k, v] of Object.entries(next)) {
        if (v === null || v === undefined) continue;
        this.renderer.setAttribute(this.el.nativeElement, k, v);
        keep.add(k);
      }
      for (const k of this.applied) if (!keep.has(k)) this.renderer.removeAttribute(this.el.nativeElement, k);
      this.applied = keep;
    });
  }
}

// --- scenario fixtures (src/fixtures) ------------------------------------------

/** Fixture parts of one mount: part name → template (node props) or string value. Provided by the test harness. */
export type FixtureParts = Map<string, TemplateRef<unknown> | string>;
export const MF_FIXTURE_PARTS = new InjectionToken<FixtureParts>('MF_FIXTURE_PARTS');

/**
 * A fixture part (spec fixture.parts): `<ng-template mfPart="content">…</ng-template>`. The harness renders the template
 * where the scenario uses the part in a node prop (children are projected). With `mfPartValue="…"` the part is that
 * string instead (a string prop that refers to a scene element by its id, e.g. Label `for`).
 * Elements a scenario targets carry `data-fixture="<name>"`.
 */
@Directive({ selector: 'ng-template[mfPart]' })
export class MfPart {
  constructor() {
    const name = inject(new HostAttributeToken('mfPart'));
    const value = inject(new HostAttributeToken('mfPartValue'), { optional: true });
    inject(MF_FIXTURE_PARTS, { optional: true })?.set(name, value ?? inject(TemplateRef));
  }
}

export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

// --- idioms (core/platforms/angular.yaml idioms; the generated contract picks the helpers) ---------------------

/** Idioms a contract was generated with (the options of core/platforms/angular.yaml idioms). */
export interface MfIdioms {
  hostAttributes: 'forward' | 'host' | 'none';
  namedContent: 'template-input' | 'content-projection' | 'both';
  controllableValues: 'model' | 'input-output';
  selector: { kind: 'element' | 'attribute'; prefix: string };
}

const FORWARDED = /^(id|aria-.+|data-.+)$/;

/**
 * hostAttributes: forward. id, aria-* and data-* attributes written on the host element are moved to a record the
 * contract merges into the root's attributes (the host is display: contents, an id or aria-* there would duplicate or
 * name nothing). Static attributes are taken at construction, bound ones ([attr.aria-label]) as they change.
 * A binding that later removes the attribute (null) is not seen: the host no longer has it, so no mutation is recorded.
 */
export function forwardHostAttributes(): Signal<Record<string, string>> {
  const host = inject<ElementRef<Element>>(ElementRef).nativeElement;
  const out = signal<Record<string, string>>({});
  const take = () => {
    let next: Record<string, string> | null = null;
    for (const a of [...host.attributes]) {
      if (!FORWARDED.test(a.name)) continue;
      (next ??= { ...untracked(out) })[a.name] = a.value;
      host.removeAttribute(a.name);
    }
    if (next) out.set(next);
  };
  take();
  if (typeof MutationObserver !== 'undefined') {
    const mo = new MutationObserver(take);
    mo.observe(host, { attributes: true });
    inject(DestroyRef).onDestroy(() => mo.disconnect());
  }
  return out.asReadonly();
}

/**
 * A controllable value (BHV-02) as the generated contract exposes it, whatever the controllableValues idiom: the value the
 * parent binds (undefined = uncontrolled) and emit(next), which notifies the parent without changing the bound value.
 * The controllableState behavior builds the displayed value and the uncontrolled state on top of it.
 */
export interface MfControl<T> {
  readonly value: Signal<T | undefined>;
  emit(next: T): void;
}

/**
 * controllableValues: model. The change goes out through the model's own output (<prop>Change, so [(checked)] works), then
 * the model is set back to the bound value, so a parent that does not take the change keeps the displayed value (BHV-02
 * controlled). Restoring goes through the input path of the signal node (applyValueToInputSignal), which does not emit.
 * With two-way binding the parent then passes the new value as a normal input change.
 */
export function modelControl<T>(m: ModelSignal<T | undefined>): MfControl<T> {
  return {
    value: m.asReadonly(),
    emit(next: T) {
      const prev = untracked(m);
      if (Object.is(prev, next)) return;
      m.set(next);
      const node = m[SIGNAL];
      node.applyValueToInputSignal(node, prev);
    },
  };
}

/** controllableValues: input-output. The value is a plain input, the change is the spec event with its payload. */
export function outputControl<T, P>(
  i: InputSignal<T | undefined> | InputSignalWithTransform<T | undefined, unknown>,
  o: OutputEmitterRef<P>,
  payload: (v: T) => P,
): MfControl<T> {
  return { value: i, emit: (next: T) => o.emit(payload(next)) };
}

/**
 * Renders a node prop other than children (namedContent template-input or both): a template or plain text.
 * `<ng-container [mfOutlet]="footerContent()" />`. Projected content of the same prop goes to its own
 * `<ng-content select="[mfFooter]" />` next to it, so the component template is the same with every idiom.
 */
@Directive({ selector: '[mfOutlet]' })
export class MfOutlet {
  readonly mfOutlet = input<MfContent | null | undefined>();
  private readonly vcr = inject(ViewContainerRef);
  private readonly renderer = inject(Renderer2);
  private view?: EmbeddedViewRef<unknown>;
  private text?: Text;

  constructor() {
    effect(() => {
      const c = this.mfOutlet();
      this.view?.destroy();
      this.view = undefined;
      this.text?.remove();
      this.text = undefined;
      if (c === null || c === undefined || c === '') return;
      if (typeof c === 'string') {
        const anchor = this.vcr.element.nativeElement as Comment;
        this.text = this.renderer.createText(c) as Text;
        this.renderer.insertBefore(this.renderer.parentNode(anchor), this.text, anchor);
      } else this.view = this.vcr.createEmbeddedView(c);
    });
    inject(DestroyRef).onDestroy(() => this.text?.remove());
  }
}

/**
 * A part that is another Morphical component without projected content, created by its class, because its selector depends
 * on the selector idiom: `<ng-container [mfCompose]="Avatar" [mfComposeInputs]="{ name: name() }" mfComposeClass="mf-Feed__avatar" />`.
 * The inputs follow the record (an input that dropped out keeps its last value, so pass the same keys), the part class is
 * added to the component's root element whatever the hostAttributes idiom. The root must stay the same element for the life
 * of the component. Outputs are subscribed once. Text for a named content goes through mfComposeText, by the selector of its
 * slot: `{ '[mfFallback]': alt }`; an input of a named content exists only with some namedContent idioms.
 */
@Directive({ selector: '[mfCompose]' })
export class MfCompose {
  readonly mfCompose = input.required<Type<unknown>>();
  readonly mfComposeInputs = input<Record<string, unknown>>({});
  readonly mfComposeClass = input('');
  readonly mfComposeText = input<Record<string, string>>({});
  readonly mfComposeOutputs = input<Record<string, (payload: any) => void>>({});
  private readonly vcr = inject(ViewContainerRef);
  private readonly ref = signal<ComponentRef<unknown> | null>(null);
  private readonly texts = new Map<string, Text>();
  private readonly document = inject(DOCUMENT);

  constructor() {
    effect((onCleanup) => {
      const type = this.mfCompose();
      untracked(() => {
        this.texts.clear();
        const texts = this.mfComposeText();
        const projectableNodes = reflectComponentType(type)?.ngContentSelectors.map((slot) => {
          if (!(slot in texts)) return [];
          const node = this.document.createTextNode(texts[slot]);
          this.texts.set(slot, node);
          return [node];
        });
        const ref = this.vcr.createComponent(type, { projectableNodes });
        const outputs = Object.entries(this.mfComposeOutputs()).map(([name, handler]) =>
          (ref.instance as Record<string, OutputRef<unknown>>)[name].subscribe(handler),
        );
        this.ref.set(ref);
        onCleanup(() => {
          outputs.forEach((o) => o.unsubscribe());
          ref.destroy();
        });
      });
    });
    effect(() => {
      const ref = this.ref();
      const inputs = this.mfComposeInputs();
      if (ref) untracked(() => Object.entries(inputs).forEach(([k, v]) => ref.setInput(k, v)));
    });
    effect(() => {
      for (const [slot, text] of Object.entries(this.mfComposeText())) {
        const node = this.texts.get(slot);
        if (node && node.data !== text) node.data = text;
      }
    });
    // Before the paint of the render that created the root.
    afterRenderEffect(() => {
      // The root is under the component's host, and under the host of its part where it is drawn by one.
      let root = this.ref()?.location.nativeElement as HTMLElement | null | undefined;
      while (root?.style?.display === 'contents') root = root.firstElementChild as HTMLElement | null;
      const names = this.mfComposeClass().split(/\s+/).filter(Boolean);
      if (root && names.length) root.classList.add(...names);
    });
  }
}

/**
 * Outputs of a component created by its class (mfComposeOutputs) by their spec events and with the spec payload, whatever the
 * controllableValues idiom: a model() is a property without the Change of its output and brings the bare value.
 * `composedOutputs(switchOutputs, switchModels, { onChange: ({ selected }) => … })`
 */
export function composedOutputs(
  outputs: Record<string, string>,
  models: Record<string, string>,
  handlers: Record<string, (payload: any) => void>,
): Record<string, (payload: any) => void> {
  return Object.fromEntries(
    Object.entries(handlers).map(([event, handler]) =>
      event in models
        ? [outputs[event].slice(0, -'Change'.length), (value: unknown) => handler({ [models[event]]: value })]
        : [outputs[event], handler],
    ),
  );
}

/**
 * A part that exists only while it has content (anatomy presentWhen of children or named content). Projected content
 * cannot be tested in the template (Angular has no API for it), so the element checks its own children after render and
 * whenever they change: without an element or non-blank text it is taken out of the DOM (a comment keeps its place) and
 * put back when content arrives. `<div class="mf-Card__footer" mfPresent><ng-content select="[mfFooter]" />…</div>`
 */
@Directive({ selector: '[mfPresent]' })
export class MfPresent {
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const mark = document.createComment('mf-empty');
    const filled = () =>
      [...el.childNodes].some((n) => n.nodeType === Node.ELEMENT_NODE || (n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== ''));
    const sync = () => {
      if (filled()) {
        if (mark.parentNode) mark.parentNode.replaceChild(el, mark);
      } else if (el.parentNode) el.parentNode.replaceChild(mark, el);
    };
    const mo = new MutationObserver(sync);
    mo.observe(el, { childList: true, characterData: true, subtree: true });
    afterNextRender(sync);
    inject(DestroyRef).onDestroy(() => {
      mo.disconnect();
      mark.remove();
    });
  }
}

/**
 * Whether an element of the template holds content (an element or non-blank text), projected or drawn by mfOutlet: for a part that
 * depends on a named content standing elsewhere (Login's divider above the providers). Read after render and on every change of
 * its children. Call in an injection context.
 */
export function hasContent(element: () => Element | null | undefined): Signal<boolean> {
  const filled = signal(false);
  const destroyRef = inject(DestroyRef);
  afterNextRender(() => {
    const el = element();
    if (!el) return;
    const read = () => filled.set(!!el.firstElementChild || (el.textContent ?? '').trim() !== '');
    read();
    const mo = new MutationObserver(read);
    mo.observe(el, { childList: true, characterData: true, subtree: true });
    destroyRef.onDestroy(() => mo.disconnect());
  });
  return filled.asReadonly();
}

// --- adapters (D13) -------------------------------------------------------------------

/** A component's adapter implementations, e.g. { iconArtwork: (p) => MyIconComponent }. */
export type AdapterImplementations = Record<string, ((params: any) => unknown) | undefined>;
/** Adapters by component name: { Icon: IconAdapters, Logo: LogoAdapters }. */
export type MorphicalAdapterMap = Partial<Record<string, AdapterImplementations>>;

export const MORPHICAL_ADAPTERS = new InjectionToken<MorphicalAdapterMap>('MORPHICAL_ADAPTERS', { factory: () => ({}) });

/**
 * Where a project plugs in its adapter code (D13), in the application (or a route's) providers: the implementation lives in
 * the project's own folder (custom/), the component reads it through inject<Name>Adapters() and falls back to the spec's
 * fallback without it. An adapter that returns a node returns a standalone component; the params are its inputs.
 * Providers in a child injector add to (and override) the parent ones, per component and adapter.
 */
export function provideMorphicalAdapters(adapters: MorphicalAdapterMap): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: MORPHICAL_ADAPTERS,
      useFactory: () => {
        const outer = inject(MORPHICAL_ADAPTERS, { skipSelf: true, optional: true }) ?? {};
        const value: MorphicalAdapterMap = { ...outer };
        for (const [k, v] of Object.entries(adapters)) value[k] = { ...outer[k], ...v };
        return value;
      },
    },
  ]);
}

/** Adapters of one component; generated contracts wrap it as inject<Name>Adapters(). Call in an injection context. */
export function injectAdapters<T>(component: string): Partial<T> {
  return (inject(MORPHICAL_ADAPTERS)[component] ?? {}) as Partial<T>;
}

/**
 * A value a component hands to its DOM subtree (LocaleProvider's locale, Form's validation), found by DOM ancestry
 * instead of DI: content projected from another view (a template rendered elsewhere, a fixture part, a template outlet)
 * keeps the injector of the place it was declared, so DI does not see the component it is projected into. The provider
 * registers its host element (it exists in the constructor, before the view; no attribute, which hostAttributes forward
 * would move); a consumer looks up the nearest registered ancestor of its host after render, and again whenever a provider appears or goes away (a consumer rendered before the provider
 * that receives it as projected content). Call `provide` and `consume` in a component constructor.
 */
export function domScope<T>() {
  const values = new WeakMap<Element, T>();
  const consumers = new Set<() => void>();
  const notify = () => consumers.forEach((resolve) => resolve());
  return {
    provide(value: T): void {
      const host = inject<ElementRef<Element>>(ElementRef).nativeElement;
      values.set(host, value);
      afterNextRender(notify);
      inject(DestroyRef).onDestroy(() => {
        values.delete(host);
        queueMicrotask(notify);
      });
    },
    consume(): Signal<T | null> {
      const host = inject<ElementRef<Element>>(ElementRef).nativeElement;
      const current = signal<T | null>(null);
      const resolve = () => {
        let found: T | null = null;
        if (host.isConnected) {
          for (let e = host.parentElement; e; e = e.parentElement) {
            if (values.has(e)) {
              found = values.get(e)!;
              break;
            }
          }
        }
        current.set(found);
      };
      consumers.add(resolve);
      afterNextRender(resolve);
      inject(DestroyRef).onDestroy(() => consumers.delete(resolve));
      return current.asReadonly();
    },
  };
}
