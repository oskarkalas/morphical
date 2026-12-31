// @morphical-generated SEL-06 NativeSelect 0.1.0 inputs:2def1e98aca86efa output:17b07f671813be5e
import { useRef, type ChangeEvent, type ReactNode } from 'react';
import { mergeProps, useFocusRing, useHover } from 'react-aria';
import '../generated/NativeSelect.css';
import './NativeSelect.css';
import { nativeSelectClasses, useNativeSelectContract, type NativeSelectProps } from '../generated/NativeSelect.contract';
import { collectItems } from '../behaviors/collection';
import { useControllableState } from '../behaviors/controllableState';
import { cx } from '../runtime';
import { FormField } from './FormField';
import { Icon } from './Icon';
import { Option } from './Listbox';

export { Option };

/**
 * Selection of one option with the platform's own select (SEL-06) in a FormField. The closed field is styled like Select;
 * the open list is the browser's. The placeholder is a first option with an empty value, disabled and hidden. A controlled
 * field shows only selectedKey.
 */
export function NativeSelect(props: NativeSelectProps) {
  const selectRef = useRef<HTMLSelectElement>(null);
  const items = collectItems<{ id: string; children: ReactNode; disabled?: boolean; textValue?: string }>(props.children, Option);
  const disabled = props.disabled ?? false;
  const [selected, setSelected] = useControllableState<string | undefined>(props.selectedKey, props.defaultSelectedKey, (k) => {
    if (!disabled && k !== undefined) props.onSelectionChange?.({ key: k });
  });
  const { hoverProps, isHovered } = useHover({ isDisabled: disabled });
  const { focusProps, isFocusVisible } = useFocusRing();
  const c = useNativeSelectContract({ ...props, selectedKey: selected }, { hover: isHovered, focusVisible: isFocusVisible });
  const p = c.props;

  return (
    <FormField
      label={p.label}
      description={p.description}
      errorMessage={p.errorMessage}
      invalid={p.invalid}
      required={p.required}
      disabled={p.disabled}
      rootProps={{ className: cx(nativeSelectClasses.root, props.className), ...c.dataAttributes }}
      renderControl={(field) => (
        <div {...hoverProps} className={nativeSelectClasses.field}>
          <select
            {...mergeProps(field, focusProps)}
            ref={selectRef}
            className={nativeSelectClasses.select}
            name={props.name}
            autoComplete={props.autoComplete}
            value={selected ?? ''}
            onChange={(e: ChangeEvent<HTMLSelectElement>) => setSelected(e.target.value)}
          >
            {props.placeholder ? (
              <option value="" disabled hidden>
                {props.placeholder}
              </option>
            ) : null}
            {items.map((item) => (
              <option key={item.key} value={item.key} disabled={item.disabled}>
                {item.textValue}
              </option>
            ))}
          </select>
          <Icon name="chevronDown" size={p.size} className={nativeSelectClasses.chevron} />
        </div>
      )}
    />
  );
}
