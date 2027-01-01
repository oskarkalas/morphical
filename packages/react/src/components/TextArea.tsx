// @morphical-generated FRM-08 TextArea 0.1.0 inputs:4537eff6fb4290c2 output:c50fed8e4c7c797c
import { useId, useLayoutEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { mergeProps, useHover } from 'react-aria';
import '../generated/TextArea.css';
import './TextArea.css';
import { textAreaClasses, useTextAreaContract, type TextAreaProps } from '../generated/TextArea.contract';
import { useControllableState } from '../behaviors/controllableState';
import { cx } from '../runtime';
import { FormField, type FieldProps } from './FormField';
import { rootData } from './TextField';

/** For a composing component (MentionInput). */
export interface TextAreaInternalProps {
  /** Around the textarea in a box of its size: a layer behind the text, a panel. */
  layer?: ReactNode;
  inputRef?: { current: HTMLTextAreaElement | null };
  inputClassName?: string;
  /** Extra textarea attributes (aria-*, onKeyDown), merged with the field's own. */
  inputProps?: Record<string, unknown>;
  /** Data attributes of the composing component on the root; its data-state is joined with the field's own states. */
  rootData?: Record<string, string>;
  /** Inside a Form: returns the initial value on a form reset. */
  onFormReset?: () => void;
}

/**
 * Multi-line text field (FRM-08) in a FormField, same frame, states and field contract as TextField. Enter inserts a line
 * break (a textarea never submits). autoResize sets the height from the content, capped at maxRows lines. The counter joins
 * aria-describedby after the error and helper text and is not a live region.
 */
export function TextArea(props: TextAreaProps & TextAreaInternalProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [focused, setFocused] = useState(false);
  const { hoverProps, isHovered } = useHover({ isDisabled: props.disabled });
  const c = useTextAreaContract(props, { hover: isHovered, focused });
  const p = c.props;
  const counterId = `${useId()}-counter`;
  const [value, setValue] = useControllableState(props.value, p.defaultValue, (v) => {
    if (!p.disabled && !p.readOnly) props.onChange?.({ value: v });
  });

  // Grows with the content from rows up to maxRows lines (heights measured from the line height, no literal sizes).
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el || !p.autoResize) return;
    el.style.height = 'auto';
    let height = el.scrollHeight;
    if (p.maxRows) {
      const lineHeight = parseFloat(getComputedStyle(el).lineHeight);
      if (lineHeight > 0) height = Math.min(height, lineHeight * p.maxRows);
    }
    el.style.height = `${height}px`;
  }, [value, p.autoResize, p.maxRows, p.rows, p.size]);

  const textarea = (field: FieldProps) => (
    <textarea
      {...mergeProps(field, props.inputProps ?? {}, {
        onFocus: () => setFocused(true),
        onBlur: () => setFocused(false),
      })}
      aria-describedby={[field['aria-describedby'], p.showCount && counterId].filter(Boolean).join(' ') || undefined}
      ref={(el) => {
        inputRef.current = el;
        if (props.inputRef) props.inputRef.current = el;
      }}
      className={cx(textAreaClasses.input, props.inputClassName)}
      data-autoresize={p.autoResize ? '' : undefined}
      rows={p.rows}
      value={value}
      onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setValue(e.target.value)}
      placeholder={props.placeholder}
      maxLength={props.maxLength}
      readOnly={p.readOnly}
      aria-readonly={p.readOnly || undefined}
    />
  );

  return (
    <FormField
      label={p.label}
      description={p.description}
      errorMessage={p.errorMessage}
      invalid={p.invalid}
      required={p.required}
      disabled={p.disabled}
      onFormReset={props.onFormReset}
      rootProps={{ className: cx(textAreaClasses.root, props.className), ...rootData(c.dataAttributes, props.rootData) }}
      renderControl={(field) => (
        <div
          {...hoverProps}
          className={textAreaClasses.inputWrapper}
          // A press on the frame (outside the textarea) moves focus into it.
          onMouseDown={(e) => {
            // Events of a list opened from the field (MentionInput) bubble here through the portal.
            if (!e.currentTarget.contains(e.target as Node)) return;
            if (e.target !== inputRef.current && !p.disabled) {
              e.preventDefault();
              inputRef.current?.focus();
            }
          }}
        >
          {props.layer ? (
            <div className="mf-TextArea-stack">
              {textarea(field)}
              {props.layer}
            </div>
          ) : (
            textarea(field)
          )}
          {p.showCount ? (
            <span id={counterId} className={textAreaClasses.counter}>
              {props.maxLength != null ? `${value.length}/${props.maxLength}` : `${value.length}`}
            </span>
          ) : null}
        </div>
      )}
    />
  );
}
