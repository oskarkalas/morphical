// @morphical-generated FRM-05 Fieldset 0.1.0 inputs:b419c4291799f61f output:04f2e43a76cc62ad
import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, input } from '@angular/core';
import { FieldsetContract, fieldsetClasses, fieldsetSelector, type FieldsetProps } from '../generated/Fieldset.contract';
import { MfIconGlyph } from './Icon';
import { MfAttrs } from '../runtime';
import { fieldIds } from './FormField';

/** Props of the fieldset part with their defaults filled in. */
export type FieldsetPartProps = Required<Omit<FieldsetProps, 'children'>>;

/**
 * The fieldset markup as an internal building block with a fixed selector, so Fieldset and the components composed from it
 * (DateRangePicker, DateTimePicker) draw the same part whatever the selector idiom; the content is projected.
 */
@Component({
  selector: 'mf-fieldset-part',
  imports: [MfAttrs, MfIconGlyph],
  template: `
    @let p = props();
    <fieldset [class]="partClass()" [mfAttrs]="partAttributes()" [attr.aria-describedby]="describedBy()">
      <legend [class]="'mf-Label ' + classes.legend" data-size="md" [attr.data-required]="p.required">{{ p.legend }}@if (p.required) {<span class="mf-Label__requiredIndicator" aria-hidden="true">*</span>}</legend>
      <div [class]="classes.content"><ng-content /></div>
      @if (showError()) {
        <div [id]="ids.error" [class]="'mf-ErrorMessage ' + classes.error" data-size="sm">
          <svg mfIconGlyph="alertCircle" class="mf-Icon mf-ErrorMessage__icon" data-size="sm" aria-hidden="true"></svg>
          <span class="mf-ErrorMessage__message">{{ p.errorMessage }}</span>
        </div>
      }
      @if (p.description) {
        <div [id]="ids.description" [class]="'mf-HelperText ' + classes.description" data-size="sm">{{ p.description }}</div>
      }
    </fieldset>
  `,
  styleUrls: [
    '../generated/Fieldset.css',
    './Fieldset.css',
    '../generated/Label.css',
    '../generated/ErrorMessage.css',
    '../generated/HelperText.css',
    '../generated/Icon.css',
    './Icon.css',
  ],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class MfFieldsetPart {
  readonly partClass = input.required<string>();
  readonly partAttributes = input<Record<string, string | null | undefined>>({});
  readonly props = input.required<FieldsetPartProps>();
  protected readonly classes = fieldsetClasses;
  protected readonly ids = fieldIds('mf-fieldset');
  protected readonly showError = computed(() => this.props().invalid && !!this.props().errorMessage);
  protected readonly describedBy = computed(() =>
    [this.showError() && this.ids.error, this.props().description && this.ids.description].filter(Boolean).join(' ') || null,
  );
}

/**
 * Group of fields (FRM-05): a native fieldset named by its legend (group role). Its description is the group error, then
 * the helper text (aria-describedby in this order). The group carries no invalid or required state; the legend shows the
 * required indicator. The error is shown only with invalid and a message. The legend, error and helper text parts are the
 * markup of Label, ErrorMessage and HelperText (their selectors depend on the idiom). Never a focus stop. The markup is
 * `MfFieldsetPart`.
 */
@Component({
  selector: fieldsetSelector,
  imports: [MfFieldsetPart],
  template: `<mf-fieldset-part [partClass]="contract().rootClass" [partAttributes]="contract().rootAttributes" [props]="contract().props"><ng-content /></mf-fieldset-part>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class Fieldset extends FieldsetContract {}
