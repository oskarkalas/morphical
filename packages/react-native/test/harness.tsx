// Harness for conformance tests generated from spec scenarios (tools/generate/react-native.mjs).
// Part of the generator, not its output. Scenario steps → events on the host component tree in Node (Jest, React Native
// Testing Library). There is no layout and no focus model: geometry, keyboard and scrolling are untestable in the profile.
import { createElement, type ComponentType, type ReactNode } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { act, fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import {
  computeAccessibleName, computeAriaBusy, computeAriaChecked, computeAriaDisabled, computeAriaExpanded, computeAriaModal,
  computeAriaSelected, computeAriaValue, getRole, isHiddenFromAccessibility,
} from '@testing-library/react-native/dist/helpers/accessibility';
import type { TestInstance } from 'test-renderer';

import { MORPHICAL_TOKENS, MorphicalAdapters, type AdapterImplementations, type Fixture, type MorphicalAdapterMap } from '../src/runtime';

interface ComponentUnderTest {
  Component: ComponentType<any>;
  name: string;
  events: readonly string[];
  parents?: Record<string, string>;
  fixture?: Fixture;
}

type Target = { part: string } | { fixture: string } | undefined;
type Pointer = 'mouse' | 'touch' | 'pen' | 'keyboard' | 'virtual';

// Scenario waits run in real time (a toast's dwell plus its exit is over 5 s), so a test gets more than Jest's default 5 s.
jest.setTimeout(30000);

const ALL = { includeHiddenElements: true } as const;
const idOf = (c: ComponentUnderTest, t: Target) =>
  !t ? `mf.${c.name}` : 'part' in t ? (t.part === 'root' ? `mf.${c.name}` : `mf.${c.name}.${t.part}`) : `mf-fixture.${t.fixture}`;

// The press area of an element (Pressability measures it on press start). Without a layout engine, a fixed 100 × 40 region.
const REGION = { x: 0, y: 0, width: 100, height: 40 };
const touch = (x: number, y: number) => {
  const t = { identifier: 0, locationX: x, locationY: y, pageX: x, pageY: y, target: 0, timestamp: Date.now() };
  return { ...t, changedTouches: [t], touches: [t] };
};
const responderEvent = (x: number, y: number) => ({
  nativeEvent: touch(x, y),
  currentTarget: { measure: (cb: (...a: number[]) => void) => cb(REGION.x, REGION.y, REGION.width, REGION.height, REGION.x, REGION.y) },
  persist() {},
  isPersistent: () => true,
});
const pointerEvent = (pointerType: Pointer) => ({ nativeEvent: { pointerType, pointerId: 1, isPrimary: true }, persist() {} });

/** Host element or an ancestor with the given handler (events bubble up the host tree). */
function withHandler(e: TestInstance | null, handler: string): TestInstance | null {
  for (let x = e; x; x = x.parent) if (typeof x.props?.[handler] === 'function') return x;
  return null;
}

const sleep = (ms: number) => act(async () => { await new Promise<void>((r) => setTimeout(r, ms)); });
const settle = () => sleep(20);

// Test implementations of adapters (D13) a scenario plugs in (adapters: [name]): they come from the fixture.
function testAdapters(fixtureAdapters: AdapterImplementations | undefined, wanted: Record<string, string[]>): MorphicalAdapterMap {
  return Object.fromEntries(Object.entries(wanted).map(([component, names]) => [component, Object.fromEntries(names.map((n) => {
    const impl = fixtureAdapters?.[n];
    if (!impl) throw new Error(`The scenario plugs in the adapter ${n}, but the fixture has no test implementation of it (adapters.${n}).`);
    return [n, impl];
  }))]));
}

// Named test files (drop, chooseFiles) every harness creates locally, as a React Native picker returns them.
const TEST_FILES: Record<string, { uri: string; name: string; size: number; type: string }> = {
  'test-file-text': { uri: 'file:///morphical-test/notes.txt', name: 'notes.txt', size: 2 * 1024, type: 'text/plain' },
  'test-file-image': { uri: 'file:///morphical-test/photo.png', name: 'photo.png', size: 200 * 1024, type: 'image/png' },
  'test-file-large': { uri: 'file:///morphical-test/video.mp4', name: 'video.mp4', size: 5 * 1024 * 1024, type: 'video/mp4' },
};

export async function mount(
  c: ComponentUnderTest,
  given: Record<string, unknown>,
  adapters: Record<string, string[]> = {},
  options: { filePicker?: boolean } = {},
) {
  const adapterMap = testAdapters(c.fixture?.adapters, adapters);
  // React Native has no system file picker: the component's filePicker adapter is the app's picker module. For chooseFiles
  // the harness plugs in a test picker that returns the files the step names (then nothing, as a cancelled picker).
  let picked: Array<(typeof TEST_FILES)[string]> = [];
  if (options.filePicker) {
    adapterMap[c.name] = {
      ...adapterMap[c.name],
      filePicker: async () => {
        const files = picked;
        picked = [];
        return files;
      },
    };
  }
  const events = Object.fromEntries(c.events.map((e) => [e, jest.fn()]));
  const fromFixture = (v: unknown) => (typeof v === 'string' && c.fixture?.parts && v in c.fixture.parts ? c.fixture.parts[v] : v);
  let props: Record<string, unknown> = Object.fromEntries(Object.entries(given).map(([k, v]) => [k, fromFixture(v)]));
  let mounted = true;
  const Scene = c.fixture?.Scene ?? (({ children }: { children: ReactNode }) => <>{children}</>);
  const ui = () => (
    <View testID="mf-scene" style={{ padding: 48 }}>
      <MorphicalAdapters adapters={adapterMap}>
        <Scene>{mounted ? createElement(c.Component, { ...props, ...events }) : null}</Scene>
      </MorphicalAdapters>
    </View>
  );
  // Announcements through the API (AccessibilityInfo): plain or queued = polite, interrupting = assertive.
  const announced: Array<{ text: string; politeness: string }> = [];
  const a1 = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation((text: string) => { announced.push({ text, politeness: 'polite' }); });
  const a2 = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation((text: string, o: { queue?: boolean }) => {
    announced.push({ text, politeness: o?.queue === false ? 'assertive' : 'polite' });
  });
  const user = userEvent.setup();
  const r = await render(ui());
  // The Jest Image host never loads anything: the two named test sources are resolved the way a device would, by firing
  // onLoad (test-image-ok, a small 4:3 landscape picture) or onError (test-image-missing) once per source of a host Image.
  const driven = new WeakMap<object, string>();
  const driveImages = async () => {
    for (const e of r.container.queryAll((x) => x.type === 'Image')) {
      const uri = (e.props.source as { uri?: string } | undefined)?.uri;
      if (!uri || driven.get(e) === uri) continue;
      if (uri === 'test-image-ok') await fireEvent(e, 'load', { nativeEvent: { source: { uri, width: 400, height: 300 } } });
      else if (uri === 'test-image-missing') await fireEvent(e, 'error', { nativeEvent: { error: 'not found' } });
      else continue;
      driven.set(e, uri);
    }
  };
  // Sizes of a scrolling part, as the system reports them after layout (fixture.scroll).
  let reports = 0;
  const driveScroll = async () => {
    for (const [part, size] of Object.entries(c.fixture?.scroll ?? {})) {
      const e = r.container.queryAll((x) => x.props.testID === `mf.${c.name}.${part}`)[0];
      if (!e) continue;
      const { width, height, contentHeight } = size;
      if (!reports) await fireEvent(e, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height } } });
      await fireEvent(e, 'contentSizeChange', width, contentHeight + reports);
    }
    reports++;
  };
  await settle();
  await act(driveImages);
  await driveScroll();

  // A part is found by its testID, or by mfPart when the element carries an item's own identity (inspect tag).
  const byPart = (id: string) => r.container.queryAll((e) => e.props.mfPart === id);
  // A fixture part the component renders itself (a calendar day, a date segment) is the element named by fixture.names.
  // A screen reader names an element by its own label or, for an accessible element, by its content; a container that is
  // not an accessibility element (a list item, a collapsible's group around its trigger) only appears named by the text
  // inside it. So among the matches an accessibility element (accessible, not a Text) wins, then an element with its own
  // label (a labelled list), then the first match in tree order.
  const byName = (part: string): TestInstance | null => {
    const named = c.fixture?.names?.[part];
    if (!named) return null;
    if (typeof named !== 'string' && 'part' in named) {
      const ids = ([] as string[]).concat(named.part).map((x) => `mf.${x}`);
      return r.container.queryAll((e) => ids.includes(e.props.testID))[0] ?? null;
    }
    const { name, within } = typeof named === 'string' ? { name: named, within: null } : named;
    const scope = within ? screen.queryAllByTestId(`mf.${c.name}.${within}`, ALL)[0] : r.container;
    if (!scope) return null;
    const norm = (s?: string) => (s ?? '').replace(/\s+/g, ' ').trim();
    const matches = scope.queryAll((e) => typeof e.type === 'string' && (e.props.role || e.props.accessibilityRole || e.props.accessible) && norm(computeAccessibleName(e)) === name);
    const labelled = (e: TestInstance) =>
      e.props['aria-label'] || e.props.accessibilityLabel || e.props['aria-labelledby'] || e.props.accessibilityLabelledBy;
    const rank = (e: TestInstance) => (e.props.accessible === true && e.type !== 'Text' ? 0 : labelled(e) ? 1 : 2);
    return matches.reduce<TestInstance | null>((best, e) => (best === null || rank(e) < rank(best) ? e : best), null);
  };
  // A repeated part means its first item in tree order, whether or not that item carries an identity of its own.
  const find = (t: Target): TestInstance | null => {
    const id = idOf(c, t);
    if (t && 'fixture' in t) return screen.queryAllByTestId(id, ALL)[0] ?? byName(t.fixture);
    return r.container.queryAll((e) => e.props.testID === id || e.props.mfPart === id)[0] ?? null;
  };
  const el = (t: Target) => {
    const e = find(t);
    if (!e) throw new Error(`Target ${JSON.stringify(t ?? 'root')} (${idOf(c, t)}) is not in the tree.`);
    return e;
  };
  // The pointer type travels as a W3C pointer event (onPointerDown) before the press, as on a device with Fabric.
  const announcePointer = async (e: TestInstance, pointer: Pointer) => {
    const h = withHandler(e, 'onPointerDown');
    if (h) await fireEvent(h, 'pointerDown', pointerEvent(pointer));
  };
  // An open Modal covers the screen: a touch outside its content lands on its backdrop (the element marked mfBackdrop),
  // or nowhere when it has none. Returns the element that actually receives the touch, or null.
  const touchTarget = (e: TestInstance): TestInstance | null => {
    const modals = r.container.queryAll((x) => x.type === 'Modal' && x.props.visible !== false);
    const top = modals[modals.length - 1];
    if (!top) return e;
    for (let x: TestInstance | null = e; x; x = x.parent) if (x === top) return e;
    return top.queryAll((x) => x.props.mfBackdrop === true)[0] ?? null;
  };
  let responder: TestInstance | null = null;
  let pressedId = '';

  return {
    async press(t: Target, pointer: Pointer = 'touch') {
      const e = touchTarget(el(t));
      if (!e) return settle();
      await announcePointer(e, pointer);
      await user.press(e);
      await settle();
    },
    // A press on the page beside the component. The touch starts on the element around the component and bubbles up the
    // host tree to whoever watches touches there (OverlayProvider); an open Modal gets it on its backdrop instead.
    async pressOutside(pointer: Pointer = 'touch') {
      const outside = el(undefined).parent;
      if (!outside) throw new Error('There is nothing around the component to press.');
      const e = touchTarget(outside);
      if (!e) return settle();
      await announcePointer(e, pointer);
      await fireEvent(e, 'touchStart', { nativeEvent: touch(0, 0) });
      await user.press(e);
      await settle();
    },
    // Replaces the whole text (the user event of the testing library), which is a paste into an empty or fully selected field.
    async paste(t: Target, text: string) {
      await user.paste(el(t), text);
      await settle();
    },
    // The picker the target opens returns the named test files (the test picker plugged in at mount).
    async chooseFiles(t: Target, files: string[]) {
      if (!options.filePicker) throw new Error('chooseFiles needs the test picker (mount option filePicker).');
      picked = files.map((f) => {
        const file = TEST_FILES[f];
        if (!file) throw new Error(`Unknown test file ${f}.`);
        return file;
      });
      await this.press(t, 'touch');
      picked = [];
    },
    async longPress(t: Target, pointer: Pointer = 'touch') {
      const e = touchTarget(el(t));
      if (!e) return settle();
      await announcePointer(e, pointer);
      await user.longPress(e);
      await settle();
    },
    async hover(t: Target, pointer: Pointer = 'mouse') {
      const e = el(t);
      const h = withHandler(e, 'onPointerEnter');
      if (h) await fireEvent(h, 'pointerEnter', pointerEvent(pointer));
      else await fireEvent(e, 'hoverIn', pointerEvent(pointer));
      await settle();
    },
    async unhover(t: Target) {
      const e = el(t);
      const h = withHandler(e, 'onPointerLeave');
      if (h) await fireEvent(h, 'pointerLeave', pointerEvent('mouse'));
      else await fireEvent(e, 'hoverOut', pointerEvent('mouse'));
      await settle();
    },
    // Press phases through the responder system (Pressability): down inside, leave = move outside the press area,
    // up = release on the element that holds the responder (wherever the finger is), cancel = the system takes the gesture.
    async pointer(kind: 'down' | 'up' | 'leave' | 'cancel', t: Target, pointer: Pointer = 'mouse') {
      if (kind === 'down') {
        const e = el(t);
        await announcePointer(e, pointer);
        pressedId = idOf(c, t);
        responder = withHandler(e, 'onResponderGrant');
        if (!responder) throw new Error(`${idOf(c, t)} does not respond to touches.`);
        if (responder.props.onStartShouldSetResponder?.() === false) { responder = null; await settle(); return; }
        await fireEvent(responder, 'responderGrant', responderEvent(10, 10));
      } else if (responder) {
        if (kind === 'leave') await fireEvent(responder, 'responderMove', responderEvent(REGION.width + 200, REGION.height + 200));
        if (kind === 'up') await fireEvent(responder, 'responderRelease', responderEvent(idOf(c, t) === pressedId ? 10 : REGION.width + 200, 10));
        if (kind === 'cancel') await fireEvent(responder, 'responderTerminate', responderEvent(10, 10));
        if (kind !== 'leave') responder = null;
      }
      // Pressability holds pressed for at least 130 ms after release.
      await sleep(150);
    },
    async setProps(next: Record<string, unknown>) {
      props = { ...props, ...Object.fromEntries(Object.entries(next).map(([k, v]) => [k, fromFixture(v)])) };
      await r.rerender(ui());
      await settle();
      await act(driveImages);
      await driveScroll();
    },
    async unmountComponent() {
      mounted = false;
      await r.rerender(ui());
      await settle();
    },
    async wait(ms: number) {
      await sleep(ms);
    },

    async expectEvent(name: string, times?: number, payload?: Record<string, unknown>) {
      const fn = events[name];
      if (!fn) throw new Error(`Event ${name} is not in the spec.`);
      await settle();
      if (times !== undefined) await waitFor(() => expect(fn).toHaveBeenCalledTimes(times));
      else await waitFor(() => expect(fn).toHaveBeenCalled());
      if (payload) expect(fn.mock.lastCall?.[0]).toMatchObject(payload);
    },
    // Role: role or accessibilityRole, Text = text, TextInput = TextInput (a text field has no role in React Native) unless
    // it carries an explicit role (a number field is adjustable).
    async expectRole(t: Target, accepted: string[]) {
      const roleOf = (e: TestInstance) =>
        e.type === 'TextInput' && !e.props.role && !e.props.accessibilityRole ? 'TextInput' : String(getRole(e));
      await waitFor(() => expect(accepted).toContain(roleOf(el(t))));
    },
    async expectName(t: Target, name: string) {
      const norm = (s?: string) => (s ?? '').replace(/\s+/g, ' ').trim();
      await waitFor(() => expect(norm(computeAccessibleName(el(t)))).toBe(name));
    },
    async expectSemantic(t: Target, key: string, value: unknown) {
      const read = (e: TestInstance): unknown => {
        switch (key) {
          case 'disabled': return computeAriaDisabled(e);
          // RNTL reads a missing selected as false; null asks whether the element says anything about it.
          case 'selected': return value === null ? e.props['aria-selected'] ?? e.props.accessibilityState?.selected : computeAriaSelected(e);
          // RNTL reads checked only for checkbox, radio and switch; a toggle button (pressed → checked in the profile)
          // carries it in aria-checked / accessibilityState.checked as a device reads it.
          case 'checked': return computeAriaChecked(e) ?? e.props['aria-checked'] ?? e.props.accessibilityState?.checked;
          case 'expanded': return computeAriaExpanded(e);
          case 'busy': return computeAriaBusy(e);
          case 'valueNow': return computeAriaValue(e).now ?? null;
          case 'hidden': return isHiddenFromAccessibility(e);
          case 'live': {
            const v = e.props['aria-live'] ?? e.props.accessibilityLiveRegion;
            return v === 'none' ? 'off' : v ?? null;
          }
          case 'modal': {
            if (computeAriaModal(e)) return true;
            for (let x: TestInstance | null = e; x; x = x.parent) if (x.type === 'Modal' || x.props?.accessibilityViewIsModal || x.props?.['aria-modal']) return true;
            return false;
          }
          case 'readOnly': return e.props.readOnly === true || e.props.editable === false;
          default: throw new Error(`Semantic state ${key} has no reading in the harness.`);
        }
      };
      // Absence counts as false, except for states that have three values (checked, expanded): there false must be explicit.
      const loose = !['checked', 'expanded'].includes(key);
      const ok = (v: unknown) => (value === false && loose ? v === false || v == null : value === null ? v == null : String(v) === String(value));
      await waitFor(() => {
        const v = read(el(t));
        if (!ok(v)) throw new Error(`${idOf(c, t)}: ${key} = ${JSON.stringify(v)}, expected ${JSON.stringify(value)}`);
      });
    },
    async expectPresent(t: Target, value: boolean) {
      await waitFor(() => expect(find(t) !== null).toBe(value));
    },
    // Visible without layout: present, and neither the element nor an ancestor is display none, opacity 0, a closed Modal
    // or clipped to at most 1 × 1 point (visually hidden content stays in the accessibility tree).
    async expectVisible(t: Target, value: boolean) {
      const visible = () => {
        const e = find(t);
        if (!e) return false;
        for (let x: TestInstance | null = e; x; x = x.parent) {
          if (x.type === 'Modal' && x.props.visible === false) return false;
          const s = StyleSheet.flatten(x.props?.style) ?? {};
          if (s.display === 'none' || s.opacity === 0) return false;
          if (s.overflow === 'hidden' && typeof s.width === 'number' && typeof s.height === 'number' && s.width <= 1 && s.height <= 1) return false;
        }
        return true;
      };
      await waitFor(() => expect(visible()).toBe(value));
    },
    async expectState(t: Target, name: string, active: boolean) {
      const states = () => String(el(t).props.mfStates ?? '').split(/\s+/).filter(Boolean);
      await waitFor(() => {
        if (states().includes(name) !== active) throw new Error(`${idOf(c, t)}: states [${states().join(' ')}], ${name} expected ${active}`);
      });
    },
    // Style: the token (or literal value) the part reports for the property (runtime PartStyle.tokens). A component never
    // reads density.* itself (a DensityProvider puts the value in place of size.control and space.control), so for these
    // the rendered number is compared with the token's value.
    async expectStyle(t: Target, property: string, value: string) {
      if (value.startsWith('density.')) {
        const prop = ({ height: 'height', paddingX: 'paddingHorizontal' } as Record<string, string>)[property];
        const expected = (MORPHICAL_TOKENS.light as unknown as Record<string, unknown>)[value];
        if (!prop || expected === undefined) throw new Error(`${property} cannot be compared with ${value}`);
        await waitFor(() => {
          const v = (StyleSheet.flatten(el(t).props.style) as Record<string, unknown> | undefined)?.[prop];
          if (v !== expected) throw new Error(`${idOf(c, t)}: ${property} = ${String(v)}, expected ${String(expected)} (${value})`);
        });
        return;
      }
      const tokens = () => (el(t).props.mfTokens ?? {}) as Record<string, string>;
      await waitFor(() => {
        const v = tokens()[property] ?? 'none';
        if (v !== value) throw new Error(`${idOf(c, t)}: ${property} = ${v}, expected ${value}`);
      });
    },
    // Announcement: a live region with the given politeness that contains the text, or an AccessibilityInfo announcement.
    async expectAnnounced(text: string, politeness: string, expected = true) {
      const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
      const textOf = (e: TestInstance): string => e.children.map((x) => (typeof x === 'string' ? x : textOf(x))).join('');
      const live = () =>
        r.container.queryAll((e) => {
          const p = e.props['aria-live'] ?? e.props.accessibilityLiveRegion ?? (e.props.role === 'alert' ? 'assertive' : e.props.role === 'status' ? 'polite' : null);
          return p === politeness && norm(textOf(e)).includes(norm(text));
        }).length > 0;
      const found = () => live() || announced.some((a) => a.politeness === politeness && norm(a.text).includes(norm(text)));
      if (!expected) {
        // Not announced: it must stay silent for a while, not only at this moment.
        for (const end = Date.now() + 300; Date.now() < end; ) { await act(async () => { await new Promise<void>((r) => setTimeout(r, 25)); }); if (found()) throw new Error(`unexpected announcement "${text}" (${politeness})`); }
        return;
      }
      await waitFor(() => {
        if (!found()) throw new Error(`announcement "${text}" (${politeness}) not found`);
      });
    },
    // Part tree (anatomy.parent): each rendered part lies inside its parent. none = outside root, not checked.
    structure() {
      const bad: string[] = [];
      for (const [part, parent] of Object.entries(c.parents ?? {})) {
        if (parent === 'none') continue;
        const want = parent === 'root' ? `mf.${c.name}` : `mf.${c.name}.${parent}`;
        const id = `mf.${c.name}.${part}`;
        for (const e of [...screen.queryAllByTestId(id, ALL), ...byPart(id)]) {
          let ok = false;
          for (let x = e.parent; x && !ok; x = x.parent) ok = x.props?.testID === want || x.props?.mfPart === want;
          if (!ok) bad.push(`${part} is not inside ${parent}`);
        }
      }
      expect(bad).toEqual([]);
    },
    async unmount() {
      a1.mockRestore();
      a2.mockRestore();
      await r.unmount();
    },
  };
}
