// @morphical-generated DAT-04 Tag 0.1.0 inputs:a8e8157c0e287a98 output:381d44abdd623e7d
import '../generated/Tag.css';
import './Tag.css';
import { tagClasses, useTagContract, type TagProps } from '../generated/Tag.contract';
import { cx } from '../runtime';
import { Icon } from './Icon';

/** Short non-interactive label with an optional leading icon (DAT-04). Read as its text, the icon is hidden, never a focus stop. */
export function Tag(props: TagProps) {
  const c = useTagContract(props);
  const p = c.props;
  return (
    <span className={cx(tagClasses.root, props.className)} {...c.dataAttributes}>
      {p.icon ? <Icon name={p.icon} size="sm" className={tagClasses.icon} /> : null}
      <span className={tagClasses.label}>{p.label}</span>
    </span>
  );
}
