// @morphical-generated FRM-08 TextArea 0.1.0 inputs:4537eff6fb4290c2 output:ec61a50c968446c3
import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, computed, effect, signal, viewChild, afterRenderEffect } from '@angular/core';
import { TextAreaContract, textAreaSelector, type TextAreaProps } from '../generated/TextArea.contract';
import { formFieldClasses } from '../generated/FormField.contract';
import { MfHover } from '../behaviors/interactions';
import { controllableState } from '../behaviors/controllableState';
import { fieldAttributes, fieldIds } from './FormField';
import { MfIconGlyph } from './Icon';
import { MfAttrs } from '../runtime';

/** The height of a textarea follows its content (scrollHeight) up to maxRows lines, then it scrolls. Shared with PromptInput. */
export function fitTextArea(el: HTMLTextAreaElement, o: { autoResize: boolean; maxRows: number | null | undefined }) {
  el.style.blockSize = '';
  el.style.overflowY = '';
  if (!o.autoResize) return;
  el.style.blockSize = 'auto';
  let h = el.scrollHeight;
  if (o.maxRows != null) {
    const cs = getComputedStyle(el);
    const max = parseFloat(cs.lineHeight) * o.maxRows + parseFloat(cs.paddingBlockStart) + parseFloat(cs.paddingBlockEnd);
    if (h > max) {
      h = max;
      el.style.overflowY = 'auto';
    }
  }
  el.style.blockSize = h + 'px';
}

/**
 * Multi-line text field (FRM-08) in a FormField: the root is the FormField root with both classes and the field parts
 * (label, error, helper text) are FormField's markup, the input gets the field attributes directly. It always shows focus
 * (after a mouse click too), because the user types into the field. readOnly stays focusable, disabled drops out of the tab
 * order. A controlled field shows only the value from outside (the input is reset to it after typing); the change event
 * does not fire when disabled or readOnly.
 */
@Component({
  selector: textAreaSelector,
  imports: [MfAttrs, MfHover, MfIconGlyph],
  template: `
    @let p = contract().props;
    @let f = field();
    <div [class]="ff.root + ' ' + contract().rootClass" [mfAttrs]="rootAttrs()">
      <label
        [id]="ids.label"
        [attr.for]="ids.field"
        [class]="'mf-Label ' + ff.label"
        data-size="md"
        [attr.data-required]="p.required"
        [attr.data-state]="p.disabled ? 'disabled' : null"
      >{{ p.label }}@if (p.required) {<span class="mf-Label__requiredIndicator" aria-hidden="true">*</span>}</label>
      <div
        [class]="classes.inputWrapper"
        mfHover
        [mfHoverDisabled]="p.disabled"
        (mfHoverChange)="hovered.set($event)"
        (mousedown)="focusInput($event)"
      >
        <textarea
          #input
          [class]="classes.input"
          [mfAttrs]="attrs()"
          [attr.rows]="p.rows"
          [value]="valueState.value()"
          [disabled]="p.disabled"
          [readOnly]="p.readOnly"
          [attr.placeholder]="p.placeholder ?? null"
          [attr.maxlength]="p.maxLength ?? null"
          [attr.aria-readonly]="p.readOnly ? 'true' : null"
          [style.--mf-textarea-rows]="p.rows"
          [attr.data-auto-resize]="p.autoResize ? '' : null"
          (input)="onInput()"
          (focus)="focused.set(true)"
          (blur)="focused.set(false)"
        ></textarea>
        @if (p.showCount) {
          <span [id]="ids.counter" [class]="classes.counter">{{ counterText() }}</span>
        }
      </div>
      @if (f.showError) {
        <div [id]="ids.error" [class]="'mf-ErrorMessage ' + ff.error" data-size="sm">
          <svg mfIconGlyph="alertCircle" class="mf-Icon mf-ErrorMessage__icon" data-size="sm" aria-hidden="true"></svg>
          <span class="mf-ErrorMessage__message">{{ p.errorMessage }}</span>
        </div>
      }
      @if (p.description) {
        <div [id]="ids.description" [class]="'mf-HelperText ' + ff.description" data-size="sm" [attr.data-state]="p.disabled ? 'disabled' : null">{{ p.description }}</div>
      }
    </div>
  `,
  styleUrls: [
    '../generated/FormField.css',
    '../generated/Label.css',
    '../generated/ErrorMessage.css',
    '../generated/HelperText.css',
    '../generated/Icon.css',
    './Icon.css',
    '../generated/TextArea.css',
    './TextArea.css',
  ],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The host is layout-transparent: the root element is the element of the DOM contract (the same as React).
  host: { style: 'display: contents' },
})
export class TextArea extends TextAreaContract {
  protected readonly ff = formFieldClasses;
  protected readonly ids = (() => {
    const base = fieldIds('mf-text-area');
    return { ...base, counter: base.field.replace(/-field$/, '-counter') };
  })();
  protected readonly valueState = controllableState(this.valueControl, () => this.defaultValue());
  protected readonly hovered = signal(false);
  protected readonly focused = signal(false);
  protected readonly field = computed(() => fieldAttributes(this.contract().props, this.ids));
  /** Field attributes with the counter id after the error and the helper text in aria-describedby. */
  protected readonly attrs = computed(() => {
    const a = { ...this.field().attrs };
    if (this.contract().props.showCount) a['aria-describedby'] = [a['aria-describedby'], this.ids.counter].filter(Boolean).join(' ');
    return a;
  });
  /** The number of characters, with "/" and maxLength when it is set. */
  protected readonly counterText = computed(() => {
    const { maxLength } = this.contract().props;
    const n = [...this.valueState.value()].length;
    return maxLength != null ? n + '/' + maxLength : String(n);
  });
  /** FormField's data attribute (invalid) under TextArea's own (size, data-state), as on React. */
  protected readonly rootAttrs = computed(() => ({ 'data-invalid': String(this.contract().props.invalid), ...this.contract().rootAttributes }));
  private readonly input = viewChild.required<ElementRef<HTMLTextAreaElement>>('input');

  constructor() {
    super();
    effect(() => this.interaction.set({ hover: this.hovered(), focused: this.focused() }));
    // Content or props changed: measure again (autoResize).
    afterRenderEffect(() => {
      this.valueState.value();
      this.contract();
      this.resize();
    });
  }

  protected override ownValues(): Partial<TextAreaProps> {
    return { value: this.valueState.value() };
  }

  protected onInput() {
    const el = this.input().nativeElement;
    const p = this.contract().props;
    if (!p.disabled && !p.readOnly) this.valueState.set(el.value);
    // Controlled: the input shows only the value from outside.
    const shown = this.valueState.value();
    if (el.value !== shown) el.value = shown;
    this.resize();
  }

  /** autoResize: the height follows the content (scrollHeight) up to maxRows lines, then the field scrolls. */
  private resize() {
    const el = this.input().nativeElement;
    const p = this.contract().props;
    fitTextArea(el, { autoResize: p.autoResize, maxRows: p.maxRows });
  }

  /** A press on the frame (outside the input) moves focus into the input. */
  protected focusInput(e: MouseEvent) {
    const el = this.input().nativeElement;
    if (e.target !== el && !this.contract().props.disabled) {
      e.preventDefault();
      el.focus();
    }
  }
}
