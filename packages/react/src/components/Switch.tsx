// @morphical-generated SEL-04 Switch 0.1.0 inputs:23d63710f995a803 output:50860408de59d6c5
import { useRef, type KeyboardEvent } from 'react';
import { mergeProps, useFocusRing, useHover, usePress } from 'react-aria';
import '../generated/Switch.css';
import './Switch.css';
import { switchClasses, useSwitchContract, type SwitchProps } from '../generated/Switch.contract';
import { useControllableState } from '../behaviors/controllableState';
import { cx } from '../runtime';

/**
 * Switch (SEL-04): an on/off setting that applies at once. The root carries the switch role and focus, the label is its
 * content and the whole area toggles. Space toggles, Enter does not. aria-checked is true or false at all times.
 * A composing component (CookieConsent) links its description through describedBy. For forms, a hidden field name=value is submitted when on.
 */
export function Switch(props: SwitchProps & { describedBy?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const disabled = props.disabled ?? false;
  const [checked, setChecked] = useControllableState(props.checked, props.defaultChecked ?? false, (v) => {
    if (!disabled) props.onCheckedChange?.({ checked: v });
  });
  const { pressProps, isPressed } = usePress({ isDisabled: disabled, onPress: () => setChecked(!checked) });
  // Enter does not toggle (it submits the form), but usePress would accept it: its key handlers are filtered.
  const { onKeyDown, onKeyUp, ...pointerPress } = pressProps;
  const keys = {
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'Enter') onKeyDown?.(e);
    },
    onKeyUp: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'Enter') onKeyUp?.(e);
    },
  };
  const { hoverProps, isHovered } = useHover({ isDisabled: disabled });
  const { focusProps, isFocusVisible } = useFocusRing();
  const c = useSwitchContract(props, { hover: isHovered, pressed: isPressed, focusVisible: isFocusVisible, checked });
  const p = c.props;
  return (
    <span
      {...mergeProps(pointerPress, keys, hoverProps, focusProps)}
      ref={ref}
      role="switch"
      tabIndex={disabled ? undefined : 0}
      aria-checked={checked}
      aria-describedby={props.describedBy}
      aria-disabled={disabled || undefined}
      className={cx(switchClasses.root, props.className)}
      {...c.dataAttributes}
    >
      <span className={switchClasses.track}>
        <span className={switchClasses.thumb} aria-hidden="true" />
      </span>
      <span className={switchClasses.label}>{p.label}</span>
      {p.name && checked ? <input type="hidden" name={p.name} value={p.value ?? 'on'} /> : null}
    </span>
  );
}
