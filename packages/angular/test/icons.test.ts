// The icon set in components (PRI-15): mirroring in right-to-left text and the iconArtwork adapter, which also applies to
// icons drawn inside other components. Written by hand: scenarios have no assertion for the direction of a drawing.
// Components are created from their classes, so the test does not depend on the selector idiom.
import { ChangeDetectionStrategy, Component, input, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, expect, test } from 'vitest';
import { BackButton } from '../src/components/BackButton';
import { Icon } from '../src/components/Icon';
import { TreeView } from '../src/components/TreeView';
import { provideMorphicalAdapters } from '../src/runtime';

const scale = (el: Element | null | undefined) => getComputedStyle(el!).scale;

@Component({ selector: 'mf-brand-icon', template: `<b>{{ name() }} {{ size() }}</b>`, changeDetection: ChangeDetectionStrategy.OnPush })
class BrandIcon {
  readonly name = input.required<string>();
  readonly size = input.required<string>();
}

async function mount(type: Type<unknown>, inputs: Record<string, unknown> = {}, dir = 'rtl'): Promise<HTMLElement> {
  document.documentElement.dir = dir;
  const f = TestBed.createComponent(type);
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  await f.whenStable();
  return f.nativeElement as HTMLElement;
}
const icon = async (type: Type<unknown>, inputs?: Record<string, unknown>, dir?: string) => (await mount(type, inputs, dir)).querySelector('.mf-Icon')!;

afterEach(() => document.documentElement.removeAttribute('dir'));

test('an icon that points along the text is mirrored in right-to-left text, others are not', async () => {
  expect(scale(await icon(Icon, { name: 'chevronLeft' }))).toBe('-1 1');
  expect(scale(await icon(Icon, { name: 'check' }))).toBe('none');
  expect(scale(await icon(BackButton))).toBe('-1 1');
  expect(scale(await icon(Icon, { name: 'chevronLeft' }, 'ltr'))).toBe('none');
});

test('the chevron of an open branch points down', async () => {
  const items = [{ key: 'src', text: 'src', items: [{ key: 'app', text: 'app.ts' }] }, { key: 'docs', text: 'docs', hasChildren: true }];
  const el = await mount(TreeView, { label: 'Files', items, selectionMode: 'none' });
  el.querySelector<HTMLElement>('.mf-TreeView__item')!.click();
  await expect.poll(() => el.querySelectorAll('.mf-TreeView__item').length).toBe(3);
  const [open, , closed] = [...el.querySelectorAll('.mf-TreeView__chevron')];
  await expect.poll(() => getComputedStyle(open).rotate).toBe('-90deg');
  expect([getComputedStyle(closed).rotate, scale(open.querySelector('.mf-Icon'))]).toEqual(['none', '-1 1']);
});

test('the adapter draws every icon, also one inside another component', async () => {
  TestBed.configureTestingModule({ providers: [provideMorphicalAdapters({ Icon: { iconArtwork: ({ name }: { name: string }) => (name === 'check' ? null : BrandIcon) } })] });
  const own = await icon(Icon, { name: 'chevronLeft' });
  expect([own.textContent, scale(own)]).toEqual(['chevronLeft md', '-1 1']);
  expect((await icon(Icon, { name: 'check' })).tagName).toBe('svg');
  const back = await icon(BackButton);
  expect([back.tagName, back.textContent!.trim(), back.querySelectorAll('path').length, scale(back)]).toEqual(['svg', 'chevronLeft md', 0, '-1 1']);
  const art = back.querySelector('mf-brand-icon')!.getBoundingClientRect(), box = back.getBoundingClientRect();
  expect([Math.round(art.width), Math.round(art.height)]).toEqual([Math.round(box.width), Math.round(box.height)]);
});
