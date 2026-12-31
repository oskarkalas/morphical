// @morphical-generated ACT-04 ToggleButton 0.1.0 inputs:a87c7bc5411c79f0 output:f5df865f25b45ead
import { useRef, type HTMLAttributes, type Ref } from 'react';
import { mergeProps, useFocusRing, useHover, usePress } from 'react-aria';
import '../generated/ToggleButton.css';
import { toggleButtonClasses, useToggleButtonContract, type ToggleButtonProps } from '../generated/ToggleButton.contract';
import { useControllableState } from '../behaviors/controllableState';
import { cx } from '../runtime';
import { Icon } from './Icon';

/**
 * Button that stays on or off (ACT-04). A native button with aria-pressed true or false at all times; the name is the
 * label and never changes. Press, Enter and Space toggle; a controlled button only reports onSelectedChange.
 */
export function ToggleButton(
  props: ToggleButtonProps & {
    ref?: Ref<HTMLButtonElement>;
    /** Key of the button in a ToggleGroup (ACT-05). */
    value?: string;
    'data-fixture'?: string;
    /** A composing component (ToggleGroup) adds its roving focus handlers and tab index here; merged with the button's own. */
    buttonProps?: HTMLAttributes<HTMLButtonElement> & Record<`data-${string}`, string | undefined>;
  },
) {
  const ref = useRef<HTMLButtonElement>(null);
  const disabled = props.disabled ?? false;
  const [selected, setSelected] = useControllableState(props.selected, props.defaultSelected ?? false, (v) => {
    if (!disabled) props.onSelectedChange?.({ selected: v });
  });
  const { pressProps, isPressed } = usePress({ isDisabled: disabled, ref, onPress: () => setSelected(!selected) });
  const { hoverProps, isHovered } = useHover({ isDisabled: disabled });
  const { focusProps, isFocusVisible } = useFocusRing();
  const c = useToggleButtonContract(props, { hover: isHovered, pressed: isPressed, focusVisible: isFocusVisible, selected });
  const p = c.props;
  return (
    <button
      {...mergeProps(pressProps, hoverProps, focusProps, props.buttonProps)}
      ref={(el) => {
        ref.current = el;
        if (typeof props.ref === 'function') props.ref(el);
        else if (props.ref) props.ref.current = el;
      }}
      type="button"
      disabled={disabled}
      aria-pressed={selected}
      aria-disabled={disabled || undefined}
      className={cx(toggleButtonClasses.root, props.className)}
      data-fixture={props['data-fixture']}
      {...c.dataAttributes}
    >
      {p.leadingIcon ? <Icon name={p.leadingIcon} size={p.size} className={toggleButtonClasses.leadingIcon} /> : null}
      <span className={toggleButtonClasses.label}>{p.label}</span>
    </button>
  );
}
