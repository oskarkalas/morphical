// @morphical-generated ACT-04 ToggleButton 0.1.0 inputs:a87c7bc5411c79f0 output:3a5ed473cdd8b5b0
import { ChangeDetectionStrategy, Component, ViewEncapsulation, effect, signal } from '@angular/core';
import { ToggleButtonContract, toggleButtonSelector, type ToggleButtonProps } from '../generated/ToggleButton.contract';
import { MfInteractions, type MfInteractionState } from '../behaviors/interactions';
import { controllableState } from '../behaviors/controllableState';
import { MfIconGlyph } from './Icon';
import { MfAttrs } from '../runtime';

/**
 * ToggleButton (ACT-04): a button carrying aria-pressed at all times (true on, false off); the name is the label in both
 * states. Press, Enter and Space toggle (Interactions); the value is controllable (BHV-02). selected is an interaction
 * state next to hover, pressed (pointer down) and focusVisible. A disabled button is a disabled native button.
 */
@Component({
  selector: toggleButtonSelector,
  imports: [MfAttrs, MfInteractions, MfIconGlyph],
  template: `
    @let p = contract().props;
    <button
      type="button"
      [class]="contract().rootClass"
      [mfAttrs]="contract().rootAttributes"
      [disabled]="p.disabled"
      [attr.aria-pressed]="selectedState.value() ? 'true' : 'false'"
      mfInteractions
      [mfDisabled]="p.disabled"
      (mfPress)="toggle()"
      (mfInteraction)="pointerStates.set($event)"
    >
      @if (p.leadingIcon) {
        <svg [mfIconGlyph]="p.leadingIcon" [class]="'mf-Icon ' + classes.leadingIcon" [attr.data-size]="p.size" aria-hidden="true"></svg>
      }
      <span [class]="classes.label">{{ p.label }}</span>
    </button>
  `,
  styleUrls: ['../generated/ToggleButton.css', '../generated/Icon.css', './Icon.css'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class ToggleButton extends ToggleButtonContract {
  protected readonly selectedState = controllableState(this.selectedControl, () => this.defaultSelected());
  protected readonly pointerStates = signal<Partial<MfInteractionState>>({});

  constructor() {
    super();
    effect(() => this.interaction.set({ ...this.pointerStates(), selected: this.selectedState.value() }));
  }

  protected override ownValues(): Partial<ToggleButtonProps> {
    return { selected: this.selectedState.value() };
  }

  protected toggle() {
    this.selectedState.set(!this.selectedState.value());
  }
}
