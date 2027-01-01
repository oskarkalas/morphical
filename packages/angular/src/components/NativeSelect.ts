// @morphical-generated SEL-06 NativeSelect 0.1.0 inputs:2def1e98aca86efa output:edf9b27fb2c41c63
import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, afterRenderEffect, computed, input, signal, viewChild } from '@angular/core';
import {
  NativeSelectContract,
  nativeSelectClasses,
  nativeSelectDataProps,
  nativeSelectDefaults,
  nativeSelectSelector,
  nativeSelectStates,
  type NativeSelectProps,
} from '../generated/NativeSelect.contract';
import { formFieldClasses } from '../generated/FormField.contract';
import { MfHover } from '../behaviors/interactions';
import { controllableState, type ControllableState } from '../behaviors/controllableState';
import { fieldAttributes, fieldIds } from './FormField';
import { MfIconGlyph } from './Icon';
import { MfAttrs, resolveContract } from '../runtime';

/**
 * Select with the platform's own list (SEL-06) in a FormField: the root is the FormField root with both classes, the label,
 * error and helper text are FormField's markup. The control is a native select (comboBox role) inside the frame, never
 * rebuilt from other elements; the chevron is an aria-hidden icon over its end. The options are projected `option` elements
 * (value = key); the placeholder is a first, empty, disabled and hidden option. Choosing an option reports its key once; a
 * controlled field shows only selectedKey (the select is reset to it after a change).
 * An internal building block with a fixed selector, so a composing component (AddressInput) has the same select whatever the
 * selector idiom.
 */
@Component({
  selector: 'mf-native-select-part',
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
      <div [class]="classes.field" mfHover [mfHoverDisabled]="p.disabled" (mfHoverChange)="hovered.set($event)">
        <select
          #select
          [class]="classes.select"
          [mfAttrs]="selectAttrs()"
          [disabled]="p.disabled"
          [attr.name]="p.name ?? null"
          [attr.autocomplete]="p.autoComplete ?? null"
          (change)="onChange()"
          (focus)="onFocus()"
          (blur)="focusVisible.set(false)"
        >
          <option value="" disabled hidden>{{ p.placeholder ?? '' }}</option>
          <ng-content />
        </select>
        <svg mfIconGlyph="chevronDown" [class]="'mf-Icon ' + classes.chevron" [attr.data-size]="p.size" aria-hidden="true"></svg>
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
    '../generated/NativeSelect.css',
    './NativeSelect.css',
  ],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class MfNativeSelectPart {
  readonly props = input.required<NativeSelectProps>();
  /** The displayed key and its setter (ControllableState of the composing component). */
  readonly state = input.required<ControllableState<string | undefined>>();
  readonly partClass = input('mf-NativeSelect');
  /** Attributes of the root besides its own (forwarded host attributes). */
  readonly partAttributes = input<Record<string, string>>({});
  /** Extra attributes of the select. */
  readonly extraInputAttrs = input<Record<string, string | null>>({});
  protected readonly classes = nativeSelectClasses;
  protected readonly ff = formFieldClasses;
  protected readonly ids = fieldIds('mf-native-select');
  protected readonly hovered = signal(false);
  protected readonly focusVisible = signal(false);
  protected readonly contract = computed(() =>
    resolveContract({ ...this.props(), selectedKey: this.state().value() || undefined }, nativeSelectDefaults, nativeSelectStates, nativeSelectDataProps, {
      hover: this.hovered(),
      focusVisible: this.focusVisible(),
    }),
  );
  protected readonly field = computed(() => fieldAttributes(this.contract().props, this.ids));
  /** FormField's data attribute (invalid) under NativeSelect's own, as on React. */
  protected readonly rootAttrs = computed(() => ({ 'data-invalid': String(this.contract().props.invalid), ...this.partAttributes(), 'data-state': null, ...this.contract().dataAttributes }));
  protected readonly selectAttrs = computed(() => ({ ...this.field().attrs, ...this.extraInputAttrs() }));
  private readonly select = viewChild.required<ElementRef<HTMLSelectElement>>('select');

  constructor() {
    // The projected options exist after render: show the selected key (an empty value selects the placeholder).
    afterRenderEffect(() => {
      this.contract();
      const el = this.select().nativeElement;
      const key = this.state().value() ?? '';
      if (el.value !== key) el.value = key;
    });
  }

  protected onFocus() {
    this.focusVisible.set(this.select().nativeElement.matches(':focus-visible'));
  }

  protected onChange() {
    const el = this.select().nativeElement;
    this.state().set(el.value);
    // Controlled: the select shows only the key from outside.
    const shown = this.state().value() ?? '';
    if (el.value !== shown) el.value = shown;
  }
}

/** NativeSelect (SEL-06): the key is here (BHV-02), the markup and behavior are `mf-native-select-part`. */
@Component({
  selector: nativeSelectSelector,
  imports: [MfNativeSelectPart],
  template: `<mf-native-select-part
    [props]="contract().props"
    [state]="keyState"
    [partClass]="contract().rootClass"
    [partAttributes]="contract().rootAttributes"
  ><ng-content /></mf-native-select-part>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class NativeSelect extends NativeSelectContract {
  protected readonly keyState = controllableState<string | undefined>(this.selectedKeyControl, () => this.defaultSelectedKey());

  protected override ownValues(): Partial<NativeSelectProps> {
    return { selectedKey: this.keyState.value() || undefined };
  }
}
