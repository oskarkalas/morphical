// Typing into a controlled field. Written by hand: scenarios have no assertion for the caret.
// The change is read from either output, so the test passes with every option of the idiom controllableValues.
import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { Combobox } from '../src/components/Combobox';
import { PromptInput } from '../src/components/PromptInput';
import { SearchInput } from '../src/components/SearchInput';
import { TextArea } from '../src/components/TextArea';
import { TextField } from '../src/components/TextField';

type Out = { subscribe(fn: (v: unknown) => void): unknown };

/** A model emits the text itself, an event an object with the text under its own name or value. */
const text = (v: unknown) => (typeof v === 'string' ? v : (v as { value: string }).value);

let host: HTMLElement | undefined;
afterEach(() => host?.remove());

async function mount(type: Type<unknown>, prop: string, events: string[], accept: (v: string) => string) {
  const f = TestBed.createComponent(type);
  document.body.append((host = f.nativeElement as HTMLElement));
  f.componentRef.setInput('label', 'Text');
  f.componentRef.setInput(prop, 'abcd');
  const own = f.componentInstance as Record<string, Out | undefined>;
  const out = [prop, ...events].map((e) => own[e]).find((o) => o && 'subscribe' in o)!;
  // As an app does: the handler remembers the value and the binding brings it with the next render.
  out.subscribe((v) => queueMicrotask(() => f.componentRef.setInput(prop, accept(text(v)))));
  await f.whenStable();
  const input = host.querySelector<HTMLInputElement>('input, textarea')!;
  input.focus();
  input.setSelectionRange(1, 1);
  return { f, input };
}

test.each([
  ['TextField', TextField, 'value', ['change']],
  ['TextArea', TextArea, 'value', ['change']],
  ['SearchInput', SearchInput, 'value', ['change']],
  ['PromptInput', PromptInput, 'value', ['change']],
  ['Combobox', Combobox, 'inputValue', ['inputChange']],
] as [string, Type<unknown>, string, string[]][])('%s: the caret stays where the person types', async (_name, type, prop, events) => {
  const { f, input } = await mount(type, prop, events, (v) => v);
  await userEvent.keyboard('XY');
  await f.whenStable();
  expect([input.value, input.selectionStart]).toEqual(['aXYbcd', 3]);
});

test('a change the app does not take leaves the field', async () => {
  const { f, input } = await mount(TextField, 'value', ['change'], () => 'abcd');
  await userEvent.keyboard('X');
  await f.whenStable();
  await expect.poll(() => input.value).toBe('abcd');
});
