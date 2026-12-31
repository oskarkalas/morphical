// @morphical-generated SEL-04 Switch 0.1.0 inputs:23d63710f995a803 output:3dca5639eaba3f61
import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, effect, input, output, signal, type Signal } from '@angular/core';
import { SwitchContract, switchSelector, type SwitchProps } from '../generated/Switch.contract';
import { MfInteractions, type MfInteractionState } from '../behaviors/interactions';
import { controllableState } from '../behaviors/controllableState';
import { MfAttrs, type MfControl } from '../runtime';

const TEMPLATE = `
    @let p = contract().props;
    @let on = checkedState.value();
    <span
      role="switch"
      [attr.tabindex]="p.disabled ? null : 0"
      [attr.aria-checked]="on ? 'true' : 'false'"
      [attr.aria-disabled]="p.disabled ? 'true' : null"
      [class]="contract().rootClass + (partClass() ? ' ' + partClass() : '')"
      [mfAttrs]="rootAttrs()"
      mfInteractions
      mfKeys="space"
      [mfDisabled]="p.disabled"
      (mfPress)="toggle()"
      (mfInteraction)="pointerStates.set($event)"
    >
      <span [class]="classes.track"><span [class]="classes.thumb"></span></span>
      <span [class]="classes.label">{{ p.label }}</span>
      @if (p.name && on) {
        <input type="hidden" [name]="p.name" [value]="p.value ?? 'on'" />
      }
    </span>
`;

/**
 * Switch (SEL-04): role switch on the root with aria-checked always set, named by the label; the whole area (track, thumb,
 * label) toggles. Space toggles, Enter does not. The thumb sits at the start of the track when off and at the end when on
 * (generated CSS from the checked state). For forms a hidden field name=value is submitted when on.
 */
@Component({
  selector: switchSelector,
  imports: [MfAttrs, MfInteractions],
  template: TEMPLATE,
  styleUrls: ['../generated/Switch.css', './Switch.css'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class Switch extends SwitchContract {
  /** Class and attributes of the root as a part of another component. */
  protected readonly partClass: Signal<string> = signal('');
  protected readonly partAttributes: Signal<Record<string, string | null | undefined>> = signal({});
  protected readonly rootAttrs = computed(() => ({ ...this.partAttributes(), ...this.contract().rootAttributes }));
  // Read lazily: the part below replaces the control.
  protected readonly checkedState = controllableState<boolean>(
    { value: computed(() => this.checkedControl.value()), emit: (checked) => this.checkedControl.emit(checked) },
    () => this.defaultChecked(),
  );
  protected readonly pointerStates = signal<Partial<MfInteractionState>>({});

  constructor() {
    super();
    effect(() => this.interaction.set({ ...this.pointerStates(), checked: this.checkedState.value() }));
  }

  protected override ownValues(): Partial<SwitchProps> {
    return { checked: this.checkedState.value() };
  }

  protected toggle() {
    this.checkedState.set(!this.checkedState.value());
  }
}

/** The switch with a fixed selector for a component that composes it (CookieConsent): [on] is the value shown, a press only reports (turn), whatever the selector and controllableValues idioms. */
@Component({
  selector: 'mf-switch-part',
  imports: [MfAttrs, MfInteractions],
  template: TEMPLATE,
  styleUrls: ['../generated/Switch.css', './Switch.css'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class MfSwitchPart extends Switch {
  override readonly partClass = input('');
  override readonly partAttributes = input<Record<string, string | null | undefined>>({});
  readonly on = input.required<boolean>();
  readonly turn = output<boolean>();
  protected override readonly checkedControl: MfControl<boolean> = {
    value: computed(() => this.on()),
    emit: (checked) => this.turn.emit(checked),
  };
}
