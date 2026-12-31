// @morphical-generated SEL-11 FilterChip 0.1.0 inputs:f766b31c19481e7a output:068221dcb5846847
import { useRef, type Ref } from 'react';
import { mergeProps, useFocusRing, useHover, usePress } from 'react-aria';
import '../generated/FilterChip.css';
import './FilterChip.css';
import { filterChipClasses, useFilterChipContract, type FilterChipProps } from '../generated/FilterChip.contract';
import { useControllableState } from '../behaviors/controllableState';
import { cx } from '../runtime';
import { Icon } from './Icon';

/**
 * Compact filter chip, an on/off toggle (SEL-11). A native button with aria-pressed true or false at all times; the name is the
 * label and never changes. Press, Enter and Space toggle; a controlled button only reports onSelectedChange.
 */
export function FilterChip(props: FilterChipProps & { ref?: Ref<HTMLButtonElement>; 'data-fixture'?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const disabled = props.disabled ?? false;
  const [selected, setSelected] = useControllableState(props.selected, props.defaultSelected ?? false, (v) => {
    if (!disabled) props.onSelectedChange?.({ selected: v });
  });
  const { pressProps, isPressed } = usePress({ isDisabled: disabled, ref, onPress: () => setSelected(!selected) });
  const { hoverProps, isHovered } = useHover({ isDisabled: disabled });
  const { focusProps, isFocusVisible } = useFocusRing();
  const c = useFilterChipContract(props, { hover: isHovered, pressed: isPressed, focusVisible: isFocusVisible, selected });
  const p = c.props;
  const showCheck = c.has('selected');
  return (
    <button
      {...mergeProps(pressProps, hoverProps, focusProps)}
      ref={(el) => {
        ref.current = el;
        if (typeof props.ref === 'function') props.ref(el);
        else if (props.ref) props.ref.current = el;
      }}
      type="button"
      data-fixture={props['data-fixture']}
      disabled={disabled}
      aria-pressed={selected}
      className={cx(filterChipClasses.root, props.className)}
      {...c.dataAttributes}
    >
      {showCheck ? <Icon name="check" size="sm" className={filterChipClasses.check} /> : null}
      <span className={filterChipClasses.label}>{p.label}</span>
    </button>
  );
}
