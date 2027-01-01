// @morphical-generated FRM-08 TextArea 0.1.0 inputs:4537eff6fb4290c2 output:76cbe1b7452034b7
import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, afterRenderEffect, computed, input, output, signal, viewChild } from '@angular/core';
import {
  TextAreaContract,
  textAreaClasses,
  textAreaDataProps,
  textAreaDefaults,
  textAreaSelector,
  textAreaStates,
  type TextAreaProps,
} from '../generated/TextArea.contract';
import { formFieldClasses } from '../generated/FormField.contract';
import { MfHover } from '../behaviors/interactions';
import { controllableState, restoreInput, type ControllableState } from '../behaviors/controllableState';
import { formField, nativeCheck } from '../behaviors/formValidation';
import { fieldAttributes, fieldIds } from './FormField';
import { MfIconGlyph } from './Icon';
import { MfAttrs, resolveContract } from '../runtime';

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
 * An internal building block with a fixed selector, so a composing component (MentionInput) has the same field whatever the
 * selector idiom; what it puts into `[mfTextAreaLayer]` lies behind the text in a box of the size of the input.
 */
@Component({
  selector: 'mf-text-area-part',
  imports: [MfAttrs, MfHover, MfIconGlyph],
  template: `
    @let p = contract().props;
    @let f = field();
    <div [class]="ff.root + ' ' + partClass()" [mfAttrs]="rootAttrs()">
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
        <div class="mf-TextArea-stack">
          <textarea
            #input
            [class]="classes.input + (inputClass() ? ' ' + inputClass() : '')"
            [mfAttrs]="attrs()"
            [attr.rows]="p.rows"
            [value]="state().value()"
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
          <ng-content select="[mfTextAreaLayer]" />
        </div>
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
  host: { style: 'display: contents', '(input)': 'validation.changed()', '(focusout)': 'validation.left()' },
})
export class MfTextAreaPart {
  readonly props = input.required<TextAreaProps>();
  /** The displayed value and its setter (ControllableState of the composing component). */
  readonly state = input.required<ControllableState<string>>();
  readonly partClass = input('mf-TextArea');
  /** Attributes of the root besides its own (forwarded host attributes); states in data-state are joined with the field's. */
  readonly partAttributes = input<Record<string, string>>({});
  readonly inputClass = input('');
  /** Extra attributes of the textarea. */
  readonly extraInputAttrs = input<Record<string, string | null>>({});
  /** A reset of the form: the composing component returns the value to its initial one. */
  readonly formReset = output<void>();
  protected readonly classes = textAreaClasses;
  protected readonly ff = formFieldClasses;
  protected readonly ids = (() => {
    const base = fieldIds('mf-text-area');
    return { ...base, counter: base.field.replace(/-field$/, '-counter') };
  })();
  protected readonly hovered = signal(false);
  protected readonly focused = signal(false);
  private readonly restore = restoreInput();
  private readonly input = viewChild.required<ElementRef<HTMLTextAreaElement>>('input');
  protected readonly validation = formField({
    element: () => this.element,
    check: () => nativeCheck(this.element, !!this.props().required),
    disabled: () => !!this.props().disabled,
    appError: () => !!this.props().invalid && !!this.props().errorMessage,
    reset: () => {
      this.formReset.emit();
      // The native reset empties the field after this event, also when the value does not change.
      setTimeout(() => (this.element.value = this.state().value()));
    },
  });
  protected readonly contract = computed(() => {
    const props = { ...this.props(), value: this.state().value() };
    const formError = this.validation.error();
    const shown = formError && !(props.invalid && props.errorMessage) ? { ...props, invalid: true, errorMessage: formError } : props;
    return resolveContract(shown, textAreaDefaults, textAreaStates, textAreaDataProps, { hover: this.hovered(), focused: this.focused() });
  });
  protected readonly field = computed(() => fieldAttributes(this.contract().props, this.ids));
  /** Field attributes with the counter id after the error and the helper text in aria-describedby. */
  protected readonly attrs = computed(() => {
    const a = { ...this.field().attrs };
    if (this.contract().props.showCount) a['aria-describedby'] = [a['aria-describedby'], this.ids.counter].filter(Boolean).join(' ');
    return { ...a, ...(this.validation.inForm() && !this.contract().props.invalid ? { 'aria-invalid': 'false' } : {}), ...this.extraInputAttrs() };
  });
  /** The number of characters, with "/" and maxLength when it is set. */
  protected readonly counterText = computed(() => {
    const { maxLength } = this.contract().props;
    const n = [...this.state().value()].length;
    return maxLength != null ? n + '/' + maxLength : String(n);
  });
  /** FormField's data attribute (invalid) under TextArea's own (size, data-state), as on React. */
  protected readonly rootAttrs = computed(() => {
    const own = this.contract().dataAttributes as Record<string, string>;
    const outer = this.partAttributes();
    const states = [...new Set(`${outer['data-state'] ?? ''} ${own['data-state'] ?? ''}`.split(' '))].filter(Boolean).join(' ');
    return { 'data-invalid': String(this.contract().props.invalid), ...outer, ...own, 'data-state': states || null };
  });

  constructor() {
    // Content or props changed: measure again (autoResize).
    afterRenderEffect(() => {
      this.contract();
      this.resize();
    });
  }

  /** The textarea, for the composing component. */
  get element(): HTMLTextAreaElement {
    return this.input().nativeElement;
  }

  /** The frame, for a panel placed by the field. */
  get frame(): HTMLElement {
    return this.element.closest<HTMLElement>('.' + textAreaClasses.inputWrapper)!;
  }

  protected onInput() {
    const el = this.element;
    const p = this.contract().props;
    if (!p.disabled && !p.readOnly) this.state().set(el.value);
    // Controlled: the input shows only the value from outside.
    this.restore(() => el, () => this.state().value());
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

/** TextArea (FRM-08): the value is here (BHV-02), the markup and behavior are `mf-text-area-part`. */
@Component({
  selector: textAreaSelector,
  imports: [MfTextAreaPart],
  template: `<mf-text-area-part
    [props]="contract().props"
    [state]="valueState"
    [partClass]="contract().rootClass"
    [partAttributes]="contract().rootAttributes"
    (formReset)="valueState.set(defaultValue())"
  />`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class TextArea extends TextAreaContract {
  protected readonly valueState = controllableState<string>(this.valueControl, () => this.defaultValue());

  protected override ownValues(): Partial<TextAreaProps> {
    return { value: this.valueState.value() };
  }
}
