// Harness for conformance tests generated from spec scenarios (tools/generate/react.mjs).
// Part of the generator, not its output. Scenario steps → real events in the browser (Vitest browser mode, Playwright).
import { createElement, type ComponentType, type ReactNode } from 'react';
import { expect, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { computeAccessibleName, getRole, isInaccessible } from 'dom-accessibility-api';
import '../src/generated/tokens.css';

import { MorphicalAdapters, type AdapterImplementations, type Fixture, type MorphicalAdapterMap } from '../src/runtime';

interface ComponentUnderTest {
  Component: ComponentType<any>;
  classes: Record<string, string>;
  events: readonly string[];
  parents?: Record<string, string>;
  fixture?: Fixture;
}

type Target = { part: string } | { fixture: string } | undefined;
type Pointer = 'mouse' | 'touch' | 'pen' | 'keyboard' | 'virtual';

// Element role; an element without an implicit role (div, span) has the ARIA role generic.
const roleOf = (e: Element) => getRole(e) ?? 'generic';

// Accessible name. An element with the role generic (or a role that takes no name from its content, such as a list item or
// a term) has no name, but a screen reader reads its text: the text of accessible descendants is compared (without
// aria-hidden and hidden elements), with normalized whitespace.
const READ_AS_TEXT = new Set(['generic', 'listitem', 'term', 'definition', 'paragraph']);
function nameOf(e: Element) {
  const name = computeAccessibleName(e);
  if (name || !READ_AS_TEXT.has(roleOf(e))) return name;
  const parts: string[] = [];
  const walk = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) parts.push(n.textContent ?? '');
    else if (n instanceof Element && !isInaccessible(n)) n.childNodes.forEach(walk);
  };
  walk(e);
  return parts.join('').replace(/\s+/g, ' ').trim();
}

const settle = () => new Promise((r) => setTimeout(r, 30));

// Named test sources (docs/component-spec.md, External resources): resolved locally, never from the network.
// test-image-ok is a 4 × 3 PNG that loads at once, test-image-missing a data URL that fails to decode.
const TEST_SOURCES: Record<string, string> = {
  'test-image-ok': 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAEElEQVR4nGPwd3sKRww4OQBSshG5ipod/gAAAABJRU5ErkJggg==',
  'test-image-missing': 'data:image/png;base64,AAAA',
  // A small page with a button, served by the test server from its own localhost origin.
  'test-embed-ok': new URL('./embed-ok.html', import.meta.url).href,
};
const testSource = (v: unknown) => (typeof v === 'string' && v in TEST_SOURCES ? TEST_SOURCES[v] : v);

// Named test files (docs/component-spec.md, Files in scenarios) for drop and chooseFiles, created locally: zero-filled
// contents of the stated size and type.
const TEST_FILES: Record<string, { name: string; type: string; size: number }> = {
  'test-file-text': { name: 'notes.txt', type: 'text/plain', size: 2 * 1024 },
  'test-file-image': { name: 'photo.png', type: 'image/png', size: 200 * 1024 },
  'test-file-large': { name: 'video.mp4', type: 'video/mp4', size: 5 * 1024 * 1024 },
};
function testFiles(names: string[]) {
  const dt = new DataTransfer();
  for (const n of names) {
    const f = TEST_FILES[n];
    if (!f) throw new Error(`Unknown test file ${n}.`);
    dt.items.add(new File([new Uint8Array(f.size)], f.name, { type: f.type }));
  }
  return dt;
}

// Test implementations of adapters (D13) a scenario plugs in (adapters: [name]): they come from the fixture.
function testAdapters(fixtureAdapters: AdapterImplementations | undefined, wanted: Record<string, string[]>): MorphicalAdapterMap {
  return Object.fromEntries(Object.entries(wanted).map(([component, names]) => [component, Object.fromEntries(names.map((n) => {
    const impl = fixtureAdapters?.[n];
    if (!impl) throw new Error(`The scenario plugs in the adapter ${n}, but the fixture has no test implementation of it (adapters.${n}).`);
    return [n, impl];
  }))]));
}

export async function mount(
  c: ComponentUnderTest,
  given: Record<string, unknown>,
  adapters: Record<string, string[]> = {},
  options: { deferred?: boolean } = {},
) {
  const adapterMap = testAdapters(c.fixture?.adapters, adapters);
  const events = Object.fromEntries(c.events.map((e) => [e, vi.fn()]));
  const fromFixture = (v: unknown) => (typeof v === 'string' && c.fixture?.parts && v in c.fixture.parts ? c.fixture.parts[v] : testSource(v));
  let props: Record<string, unknown> = Object.fromEntries(Object.entries(given).map(([k, v]) => [k, fromFixture(v)]));
  const Scene = c.fixture?.Scene ?? (({ children }: { children: ReactNode }) => <>{children}</>);
  // unmount step: the component leaves the tree, the scene stays (overlays and their layers must disappear with it).
  // deferred: the scenario has steps before render (resize, focus on a scene element); the scene is rendered without the
  // component and the render step mounts it.
  let mounted = !options.deferred;
  const ui = () => (
    <div data-theme="light" data-testid="mf-scene" style={{ padding: 48 }}>
      {/* Default focus point: blur returns focus here, so the next Tab enters the scene from the start. */}
      <span tabIndex={-1} data-mf-focus-start="" />
      <MorphicalAdapters adapters={adapterMap}>
        <Scene>{mounted ? createElement(c.Component, { ...props, ...events }) : null}</Scene>
      </MorphicalAdapters>
    </div>
  );
  // Test isolation: the pointer from the previous test must not stay over the new scene.
  // The page is found by its test ID: without one the locator is made from its text, and a message that a live region of the
  // previous test clears meanwhile would leave the hover waiting for a page that is gone.
  document.body.dataset.testid = 'page';
  await userEvent.hover(document.body, { position: { x: 1, y: 1 }, force: true });
  // The live regions of the announcer outlive the previous test; its last message must not count as announced in this one.
  for (const region of document.querySelectorAll('[data-mf-layer="announcer"] [aria-live]')) region.textContent = '';
  const screen = await render(ui());
  const scene = screen.container.querySelector('[data-testid="mf-scene"]') as HTMLElement;
  // The test page must not navigate away (link, form submission). The Navigation API cancels navigation only after all
  // event handlers, so the component sees an uncanceled click and the default link behavior happens only in appearance.
  const nav = (window as unknown as { navigation: EventTarget }).navigation;
  const blockNavigation = (e: Event) => e.preventDefault();
  nav.addEventListener('navigate', blockNavigation);
  // A link with target _blank is not a navigation of this page: it would open a real tab, and Chromium slows timers and frames of the page left
  // in the background for every test after it. The window is the last to hear the click, so the handlers of the component see it untouched.
  const blockNewTab = (e: Event) => {
    if ((e.target as Element | null)?.closest?.('a[target]')) e.preventDefault();
  };
  window.addEventListener('click', blockNewTab);
  await settle();

  const root = () => {
    const el = scene.querySelector(`.${c.classes.root}`);
    if (!el) throw new Error(`Root ${c.classes.root} is not in the tree.`);
    return el as HTMLElement;
  };
  const find = (t: Target): HTMLElement | null => {
    // No exception: present false must be verifiable on root too.
    // Root may be in a portal (overlays), it is looked up in the scene first, then in the document.
    const rootOrNull = () => (scene.querySelector(`.${c.classes.root}`) ?? document.querySelector(`.${c.classes.root}`)) as HTMLElement | null;
    if (!t) return rootOrNull();
    if ('part' in t) return t.part === 'root' ? rootOrNull() : (document.querySelector(`.${c.classes[t.part]}`) as HTMLElement | null);
    // A fixture part may be in a portal (overlay content).
    const sel = `[data-fixture="${t.fixture}"]`;
    const tagged = (scene.querySelector(sel) ?? document.querySelector(sel)) as HTMLElement | null;
    const names = c.fixture?.names?.[t.fixture];
    if (tagged || !names) return tagged;
    // A part the component renders itself (a Calendar day, a DateField segment) is found by its accessible name,
    // in the scene first, then in the document (a calendar in a popover).
    const wanted = typeof names === 'string' ? [names] : names;
    for (const scope of [scene, document.body]) {
      for (const e of scope.querySelectorAll<HTMLElement>('[role], [aria-label], button, input, a[href], th, td')) {
        if (!isInaccessible(e) && wanted.includes(computeAccessibleName(e))) return e;
      }
    }
    return null;
  };
  const el = (t: Target) => {
    const e = find(t);
    if (!e) throw new Error(`Target ${JSON.stringify(t ?? 'root')} is not in the tree.`);
    return e;
  };

  const center = (e: Element) => {
    const r = e.getBoundingClientRect();
    return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
  };
  // Synthetic pointer event that react-aria does not consider virtual (screen reader).
  const firePointer = (type: string, e: Element, pointerType: Pointer, at: Element = e) =>
    e.dispatchEvent(
      new PointerEvent(type, {
        bubbles: !['pointerenter', 'pointerleave'].includes(type),
        cancelable: true,
        composed: true,
        pointerId: pointerType === 'touch' ? 2 : 1,
        pointerType,
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        width: pointerType === 'touch' ? 20 : 1,
        height: pointerType === 'touch' ? 20 : 1,
        pressure: type === 'pointerup' ? 0 : 0.5,
        detail: 1,
        ...center(at),
      }),
    );

  // A point inside the target where the target is actually on top (press on the scrim under the dialog window). Without such a point, the center.
  const hitPoint = (e: Element) => {
    const r = e.getBoundingClientRect();
    for (const [fx, fy] of [[0.5, 0.5], [0.05, 0.05], [0.95, 0.05], [0.05, 0.95], [0.95, 0.95], [0.5, 0.05], [0.5, 0.95], [0.05, 0.5], [0.95, 0.5]]) {
      const x = r.left + r.width * fx;
      const y = r.top + r.height * fy;
      const hit = document.elementFromPoint(x, y);
      if (hit && e.contains(hit)) return { x: x - r.left, y: y - r.top };
    }
    return undefined;
  };

  // A drag in progress. Synthetic pointer events cannot be captured by the browser (setPointerCapture ignores them), so for
  // the time of the drag the harness keeps the capture itself and sends the events where the browser would: to the
  // capturing element (a touch is captured by the element it started on), otherwise to the element under the pointer.
  let activeDrag: { finish(how: 'drop' | 'cancel'): Promise<void> } | undefined;
  const startDrag = async (e: HTMLElement, to: { x: number; y: number }, pointerType: Pointer) => {
    if (activeDrag) throw new Error('A drag is already in progress (release: hold needs a pointerUp step).');
    const pointerId = pointerType === 'touch' ? 2 : 1;
    const r = e.getBoundingClientRect();
    const hit = hitPoint(e);
    const from = hit ? { x: r.left + hit.x, y: r.top + hit.y } : { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    let at = from;
    const under = () => document.elementFromPoint(at.x, at.y) ?? document.documentElement;
    const downOn = hit ? under() : e;
    let captured: Element | null = pointerType === 'touch' ? downOn : null;
    const proto = Element.prototype;
    const { setPointerCapture, releasePointerCapture, hasPointerCapture } = proto;
    proto.setPointerCapture = function (this: Element, id: number) {
      if (id === pointerId) captured = this;
      else setPointerCapture.call(this, id);
    };
    proto.releasePointerCapture = function (this: Element, id: number) {
      if (id !== pointerId) releasePointerCapture.call(this, id);
      else if (captured === this) captured = null;
    };
    proto.hasPointerCapture = function (this: Element, id: number) {
      return id === pointerId ? captured === this : hasPointerCapture.call(this, id);
    };
    const init = (down: boolean) => ({
      bubbles: true, cancelable: true, composed: true, view: window, button: 0, buttons: down ? 1 : 0, detail: 1,
      clientX: at.x, clientY: at.y,
    });
    const fire = (type: string, target: Element, down: boolean) =>
      target.dispatchEvent(new PointerEvent(type, {
        ...init(down), button: type === 'pointermove' ? -1 : 0, pointerId, pointerType, isPrimary: true,
        width: pointerType === 'touch' ? 20 : 1, height: pointerType === 'touch' ? 20 : 1, pressure: down ? 0.5 : 0,
      }));
    const receiver = () => (captured?.isConnected ? captured : under());
    const frame = () => new Promise((done) => requestAnimationFrame(done));

    activeDrag = {
      async finish(how) {
        activeDrag = undefined;
        const target = receiver();
        const wasCaptured = captured;
        try {
          fire(how === 'drop' ? 'pointerup' : 'pointercancel', target, false);
          if (wasCaptured?.isConnected) fire('lostpointercapture', wasCaptured, false);
        } finally {
          Object.assign(proto, { setPointerCapture, releasePointerCapture, hasPointerCapture });
        }
        // The browser fires a click after a release: on the capturing element, otherwise on the nearest common ancestor of
        // the elements the pointer went down and up on. A component must not take it for a press.
        if (how === 'drop') {
          let common: Element | null = wasCaptured ?? downOn;
          while (common && !common.contains(target)) common = common.parentElement;
          if (common?.isConnected) common.dispatchEvent(new MouseEvent('click', init(false)));
        }
        await settle();
      },
    };
    fire('pointerdown', downOn, true);
    // A mouse press focuses the nearest focusable ancestor unless the component prevents it.
    if (pointerType === 'mouse' && downOn.dispatchEvent(new MouseEvent('mousedown', init(true)))) {
      downOn.closest<HTMLElement>('button, input, select, textarea, a[href], [tabindex]')?.focus();
    }
    await frame();
    const steps = 12;
    for (let i = 1; i <= steps; i++) {
      at = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps };
      fire('pointermove', receiver(), true);
      await frame();
    }
    await settle();
  };

  return {
    async press(t: Target, pointer: Pointer = 'mouse') {
      const e = el(t);
      if (pointer === 'mouse') {
        const position = hitPoint(e);
        await userEvent.click(e, position ? { force: true, position } : { force: true });
      } else {
        firePointer('pointerdown', e, pointer);
        firePointer('pointerup', e, pointer);
        e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...center(e) }));
        // After touch, emulated mouse events (and with them the real mouse) are briefly ignored, in practice around 300 ms.
        // A user with a hybrid device never has a shorter pause between a tap and a mouse move, so the harness simulates it.
        await new Promise((r) => setTimeout(r, 500));
      }
      await settle();
    },
    // A press on the page beside everything the scene and its layers draw (the corner of the window).
    async pressOutside(pointer: Pointer = 'mouse') {
      if (pointer === 'mouse') await userEvent.click(document.body, { force: true, position: { x: 1, y: 1 } });
      else {
        const at = { bubbles: true, cancelable: true, composed: true, clientX: 1, clientY: 1, detail: 1 };
        const init = { ...at, pointerId: pointer === 'touch' ? 2 : 1, pointerType: pointer, isPrimary: true, button: 0 };
        document.body.dispatchEvent(new PointerEvent('pointerdown', { ...init, buttons: 1, pressure: 0.5 }));
        document.body.dispatchEvent(new PointerEvent('pointerup', { ...init, buttons: 0 }));
        document.body.dispatchEvent(new MouseEvent('click', at));
        await new Promise((r) => setTimeout(r, 500));
      }
      await settle();
    },
    // Held longer than the long press threshold (500 ms) without moving. A click after the release is what some browsers send;
    // a component that took the long press must not take it for a press.
    async longPress(t: Target, pointer: Pointer = 'touch') {
      const e = el(t);
      firePointer('pointerdown', e, pointer);
      await new Promise((r) => setTimeout(r, 700));
      firePointer('pointerup', e, pointer);
      if (e.isConnected) e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...center(e) }));
      await new Promise((r) => setTimeout(r, 500));
      await settle();
    },
    // The real right button, the browser then asks for a context menu.
    async secondaryPress(t: Target) {
      await userEvent.click(el(t), { button: 'right', force: true });
      await settle();
    },
    async focus(t: Target) {
      el(t).focus();
      await settle();
    },
    async blur() {
      const start = scene.querySelector<HTMLElement>("[data-mf-focus-start]")!;
      start.focus();
      start.blur();
      await settle();
    },
    async tab(shift = false) {
      await userEvent.tab({ shift });
      await settle();
    },
    async key(key: string, modifiers: ('shift' | 'ctrl' | 'alt' | 'meta')[] = []) {
      const k = key === 'Space' ? '[Space]' : key.length === 1 ? key : `{${key}}`;
      const mac = navigator.platform.startsWith('Mac');
      const held = modifiers.map((m) => ({ shift: 'Shift', ctrl: mac ? 'Meta' : 'Control', alt: 'Alt', meta: 'Meta' })[m]);
      await userEvent.keyboard(held.map((m) => `{${m}>}`).join('') + k + held.reverse().map((m) => `{/${m}}`).join(''));
      await settle();
    },
    async type(text: string) {
      // A person continues typing at the end of the text; programmatic focus leaves the caret of a textarea at the start.
      const a = document.activeElement;
      if (a instanceof HTMLTextAreaElement || (a instanceof HTMLInputElement && a.selectionStart !== null)) a.setSelectionRange(a.value.length, a.value.length);
      await userEvent.keyboard(text);
      await settle();
    },
    // One step like the system does it: the paste event with the clipboard data, then, unless the component took it over,
    // the text in place of the selection (or at the end) with one input event.
    async paste(t: Target, text: string) {
      const e = el(t) as HTMLInputElement | HTMLTextAreaElement;
      e.focus();
      if (e.selectionStart !== null && e.selectionStart === e.selectionEnd) e.setSelectionRange(e.value.length, e.value.length);
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', text);
      if (e.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }))) document.execCommand('insertText', false, text);
      await settle();
    },
    async hover(t: Target, pointer: Pointer = 'mouse') {
      const e = el(t);
      if (pointer === 'mouse') await userEvent.hover(e, { force: true });
      else {
        firePointer('pointerover', e, pointer);
        firePointer('pointerenter', e, pointer);
      }
      await settle();
    },
    async unhover(t: Target) {
      await userEvent.unhover(el(t), { force: true });
      await settle();
    },
    async pointer(kind: 'down' | 'up' | 'leave', t: Target, pointer: Pointer = 'mouse') {
      // Releases a drag held by drag … release: hold, at the place where it is.
      if (kind === 'up' && activeDrag) return activeDrag.finish('drop');
      const e = el(t);
      if (kind === 'down') firePointer('pointerdown', e, pointer);
      if (kind === 'up') firePointer('pointerup', e, pointer);
      if (kind === 'leave') {
        // Pointer leaving the element: a move and pointerleave with coordinates outside the element.
        const out = { clientX: e.getBoundingClientRect().right + 50, clientY: e.getBoundingClientRect().bottom + 50 };
        for (const type of ['pointermove', 'pointerout', 'pointerleave']) {
          e.dispatchEvent(
            new PointerEvent(type, { bubbles: type !== 'pointerleave', pointerId: 1, pointerType: pointer, isPrimary: true, buttons: 1, width: 1, height: 1, pressure: 0.5, ...out }),
          );
        }
      }
      await settle();
    },
    // The pointer goes down on the target, moves in small steps to the center of onto (where it was when the drag started)
    // or straight to the viewport edge, and is released, held (a pointerUp step releases it) or canceled by the system.
    async drag(t: Target, to: { onto: Target } | { toward: string }, pointer: Pointer = 'mouse', release: 'drop' | 'hold' | 'cancel' = 'drop') {
      const e = el(t);
      let point: { x: number; y: number };
      if ('onto' in to) {
        const c = center(el(to.onto));
        point = { x: c.clientX, y: c.clientY };
      } else {
        const c = center(e);
        const rtl = getComputedStyle(e).direction === 'rtl';
        const m = 2;
        const left = to.toward === (rtl ? 'end' : 'start');
        if (to.toward === 'up') point = { x: c.clientX, y: m };
        else if (to.toward === 'down') point = { x: c.clientX, y: window.innerHeight - m };
        else point = { x: left ? m : document.documentElement.clientWidth - m, y: c.clientY };
      }
      await startDrag(e, point, pointer);
      if (release !== 'hold') await activeDrag!.finish(release);
      else await settle();
    },
    async setProps(next: Record<string, unknown>) {
      props = { ...props, ...Object.fromEntries(Object.entries(next).map(([k, v]) => [k, fromFixture(v)])) };
      await screen.rerender(ui());
      await settle();
    },
    async render() {
      mounted = true;
      await screen.rerender(ui());
      await settle();
    },
    async unmountComponent() {
      mounted = false;
      await screen.rerender(ui());
      await settle();
    },
    async resize(width: 'narrow' | 'medium' | 'wide') {
      await page.viewport({ narrow: 360, medium: 768, wide: 1280 }[width], 800);
      await settle();
    },
    async scroll(t: Target, to: string) {
      const e = el(t);
      const r = e.getBoundingClientRect();
      const m = 8;
      if (to === 'intoView') e.scrollIntoView({ block: 'center', inline: 'center' });
      else if (to === 'outOfView') window.scrollBy(0, r.bottom + m);
      else if (to === 'nearTop') window.scrollBy(0, r.top - m);
      else if (to === 'nearBottom') window.scrollBy(0, r.bottom - window.innerHeight + m);
      else if (to === 'nearStart') window.scrollBy(r.left - m, 0);
      else if (to === 'nearEnd') window.scrollBy(r.right - window.innerWidth + m, 0);
      await settle();
    },
    // Files dragged from the operating system and dropped on the target: dragenter, dragover and drop with a DataTransfer
    // that carries the named test files (the component reads e.dataTransfer.files).
    async drop(t: Target, files: string[]) {
      const e = el(t);
      const dataTransfer = testFiles(files);
      for (const type of ['dragenter', 'dragover', 'drop']) {
        e.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer, ...center(e) }));
        await settle();
      }
    },
    // The user picks files in the picker the target opens. A press on the target must open the picker through a file
    // input's click() or showPicker() (the web fallback of FileUpload); the harness intercepts it instead of the system
    // dialog, sets the input's files and fires input and change, as the browser does after the dialog closes.
    async chooseFiles(t: Target, files: string[]) {
      const proto = HTMLInputElement.prototype;
      const { click, showPicker } = proto;
      let opened = false;
      const pick = (input: HTMLInputElement) => {
        opened = true;
        input.files = testFiles(files).files;
        input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      };
      proto.click = function (this: HTMLInputElement) {
        if (this.type === 'file') pick(this);
        else click.call(this);
      };
      proto.showPicker = function (this: HTMLInputElement) {
        if (this.type === 'file') pick(this);
        else showPicker.call(this);
      };
      try {
        const e = el(t);
        const position = hitPoint(e);
        await userEvent.click(e, position ? { force: true, position } : { force: true });
        await settle();
        await expect.poll(() => opened, { message: 'the target opened a file picker' }).toBe(true);
      } finally {
        proto.click = click;
        proto.showPicker = showPicker;
      }
      await settle();
    },
    async wait(ms: number) {
      await new Promise((r) => setTimeout(r, ms));
    },

    async expectEvent(name: string, times?: number, payload?: Record<string, unknown>) {
      const fn = events[name];
      if (!fn) throw new Error(`Event ${name} is not in the spec.`);
      await settle();
      if (times !== undefined) await expect.poll(() => fn.mock.calls.length, { message: `${name} call count` }).toBe(times);
      if (payload) expect(fn.mock.lastCall?.[0]).toMatchObject(payload);
    },
    async expectRole(t: Target, role: string) {
      await expect.poll(() => roleOf(el(t))).toBe(role);
    },
    async expectName(t: Target, name: string) {
      await expect.poll(() => nameOf(el(t))).toBe(name);
    },
    async expectFocused(t: Target, value: boolean) {
      await settle();
      // An element that is not in the tree is not focused (the items of a closed group).
      await expect.poll(() => (value ? document.activeElement === el(t) : document.activeElement === find(t) && find(t) !== null)).toBe(value);
    },
    async expectAttribute(t: Target, name: string, value: unknown) {
      const expected = value === null ? null : String(value);
      // current (aria-current) is a token: page, step, location, date and time all mean true; false or missing mean false.
      if (name === 'aria-current' && (expected === 'true' || expected === 'false')) {
        const on = () => { const v = el(t).getAttribute(name); return v !== null && v !== 'false'; };
        await expect.poll(on, { message: `attribute ${name}` }).toBe(expected === 'true');
        return;
      }
      await expect.poll(() => el(t).getAttribute(name), { message: `attribute ${name}` }).toBe(expected);
    },
    async expectPresent(t: Target, value: boolean) {
      await expect.poll(() => find(t) !== null, { message: `presence of ${JSON.stringify(t)}` }).toBe(value);
    },
    async expectVisible(t: Target, value: boolean) {
      // Visible = checkVisibility, and after clipping by ancestors (overflow, clip-path) more than 1×1 px remains.
      // Visually hidden content (VisuallyHidden) is in the tree, but clipped to 1×1 px.
      const visible = () => {
        const e = find(t);
        if (!e || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
        let r = e.getBoundingClientRect();
        // The window clips as well: a header that scrolled away with the page is not visible.
        let left = Math.max(r.left, 0), top = Math.max(r.top, 0), right = Math.min(r.right, window.innerWidth), bottom = Math.min(r.bottom, window.innerHeight);
        for (let a: HTMLElement | null = e; a && a !== document.body; a = a.parentElement) {
          const s = getComputedStyle(a);
          const clips = s.overflowX !== 'visible' || s.overflowY !== 'visible' || s.clipPath !== 'none' || s.clip !== 'auto';
          if (!clips) continue;
          r = a.getBoundingClientRect();
          left = Math.max(left, r.left);
          top = Math.max(top, r.top);
          right = Math.min(right, r.right);
          bottom = Math.min(bottom, r.bottom);
        }
        return right - left > 1 && bottom - top > 1;
      };
      await expect.poll(visible).toBe(value);
    },
    async expectState(t: Target, name: string, active: unknown) {
      const states = () => (el(t).getAttribute('data-state') ?? '').split(/\s+/).filter(Boolean);
      if (typeof active === 'boolean') await expect.poll(() => states().includes(name), { message: `state ${name}` }).toBe(active);
      else await expect.poll(() => el(t).getAttribute(`data-${name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`)).toBe(String(active));
    },
    // Style: declarations from the generator are applied to a helper element next to the target and the computed values are compared.
    async expectStyle(t: Target, decls: Array<[string, string]>) {
      const target = el(t);
      // hug (inline-size fit-content, block-size auto) has no value of its own to compare: the target hugs when its size
      // does not change when it is set to hug inline.
      const hug = decls.filter(([k, v]) => (k === 'inline-size' && v === 'fit-content') || (k === 'block-size' && v === 'auto'));
      for (const [k, v] of hug) {
        const size = () => {
          const r = target.getBoundingClientRect();
          return k === 'inline-size' ? r.width : r.height;
        };
        const hugs = () => {
          const before = size();
          const prev = target.style.getPropertyValue(k);
          const prio = target.style.getPropertyPriority(k);
          target.style.setProperty(k, v, 'important');
          const after = size();
          if (prev) target.style.setProperty(k, prev, prio);
          else target.style.removeProperty(k);
          return Math.abs(before - after) <= 1;
        };
        await expect.poll(hugs, { message: `style ${k} hug` }).toBe(true);
      }
      decls = decls.filter((d) => !hug.includes(d));
      if (!decls.length) return;
      const probe = document.createElement('div');
      probe.style.cssText = 'position:absolute;visibility:hidden;display:block;transition:none;';
      for (const [k, v] of decls) probe.style.setProperty(k, v);
      // An absolute probe resolves percentages (fill) against the nearest positioned ancestor. When the target's parent
      // is not positioned, the probe sits in an absolute holder of the parent's content-box size instead, so fill
      // resolves against the same box as the target in flow (no positioned fixture area needed).
      const parent = target.parentElement!;
      const ps = getComputedStyle(parent);
      let holder: HTMLElement = probe;
      if (ps.position === 'static') {
        holder = document.createElement('div');
        const w = parent.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight);
        const hgt = parent.clientHeight - parseFloat(ps.paddingTop) - parseFloat(ps.paddingBottom);
        holder.style.cssText = `position:absolute;visibility:hidden;inline-size:${w}px;block-size:${hgt}px;`;
        probe.style.position = 'static';
        holder.appendChild(probe);
      }
      parent.appendChild(holder);
      try {
        for (const [k] of decls) {
          const want = getComputedStyle(probe).getPropertyValue(k);
          await expect.poll(() => getComputedStyle(target).getPropertyValue(k), { message: `style ${k}` }).toBe(want);
        }
      } finally {
        holder.remove();
      }
    },
    // Position with a 1 px tolerance. inside: the whole target in of; above/below/before/after: the whole target lies on that side;
    // sameWidth: the same width; centeredOn: centers match on the axis on which the elements do not overlap (arrow above a button → x);
    // a target that overlaps of on both axes (inside it, e.g. a container in the viewport) is compared horizontally.
    async expectGeometry(t: Target, relation: string, of: Target | 'viewport') {
      const rectOf = () =>
        of === 'viewport' ? new DOMRect(0, 0, document.documentElement.clientWidth, window.innerHeight) : el(of).getBoundingClientRect();
      const check = () => {
        const a = el(t).getBoundingClientRect();
        const b = rectOf();
        const e = 1;
        switch (relation) {
          case 'inside': return a.left >= b.left - e && a.top >= b.top - e && a.right <= b.right + e && a.bottom <= b.bottom + e;
          case 'above': return a.bottom <= b.top + e;
          case 'below': return a.top >= b.bottom - e;
          case 'before': return a.right <= b.left + e;
          case 'after': return a.left >= b.right - e;
          case 'sameWidth': return Math.abs(a.width - b.width) <= e;
          case 'centeredOn': {
            const vertical = a.bottom <= b.top + e || a.top >= b.bottom - e;
            const sideBySide = a.right <= b.left + e || a.left >= b.right - e;
            return vertical || !sideBySide
              ? Math.abs(a.left + a.width / 2 - (b.left + b.width / 2)) <= e
              : Math.abs(a.top + a.height / 2 - (b.top + b.height / 2)) <= e;
          }
          default: throw new Error(`Unknown relation ${relation}.`);
        }
      };
      await expect.poll(check, { message: `position ${relation} relative to ${JSON.stringify(of)}` }).toBe(true);
    },
    // Announcement: a live region with the given politeness (aria-live, or role status = polite, alert = assertive) contains the text.
    async expectAnnounced(text: string, politeness: string, expected = true) {
      const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
      const announced = () =>
        [...document.querySelectorAll('[aria-live], [role="status"], [role="alert"]')].some((r) => {
          const p = r.getAttribute('aria-live') ?? (r.getAttribute('role') === 'alert' ? 'assertive' : 'polite');
          return p === politeness && norm(r.textContent ?? '').includes(norm(text));
        });
      if (!expected) {
        // Not announced: it must stay out of the live regions for a while, not only at this moment.
        for (const end = Date.now() + 500; Date.now() < end; await new Promise((r) => setTimeout(r, 25))) if (announced()) throw new Error(`unexpected announcement "${text}" (${politeness})`);
        return;
      }
      await expect.poll(announced, { message: `announcement "${text}" (${politeness})` }).toBe(true);
    },
    // Part tree (anatomy.parent): each rendered part lies inside its parent. none = outside root, not checked.
    structure() {
      const bad: string[] = [];
      for (const [part, parent] of Object.entries(c.parents ?? {})) {
        if (parent === 'none') continue;
        for (const el of document.querySelectorAll(`.${c.classes[part]}`)) {
          if (!el.parentElement?.closest(`.${c.classes[parent]}`)) bad.push(`${part} is not inside ${parent}`);
        }
      }
      expect(bad, 'part tree per anatomy.parent').toEqual([]);
    },
    async unmount() {
      await activeDrag?.finish('cancel');
      await page.viewport(1280, 800);
      window.scrollTo(0, 0);
      nav.removeEventListener('navigate', blockNavigation);
      window.removeEventListener('click', blockNewTab);
      await screen.unmount();
    },
  };
}
