// @morphical-generated DAT-01 Avatar 0.1.0 inputs:6e52437eb682a15d output:13455f87a5f95c6d
import { useState, type HTMLAttributes, type Ref } from 'react';
import '../generated/Avatar.css';
import './Avatar.css';
import { avatarClasses, useAvatarContract, type AvatarProps } from '../generated/Avatar.contract';
import { Image, type Phase } from './Image';
import { StatusIndicator } from './StatusIndicator';
import { cx } from '../runtime';

/** First letter of the first and of the last word of name, upper-cased (one letter for a one-word name). */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const first = Array.from(words[0])[0] ?? '';
  const last = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? '') : '';
  return (first + last).toLocaleUpperCase();
}

export interface AvatarInternalProps {
  ref?: Ref<HTMLSpanElement>;
  rootProps?: HTMLAttributes<HTMLSpanElement> & Record<`data-${string}`, unknown>;
  /** Class of a composing component (PresenceAvatars) on the picture. */
  pictureClassName?: string;
  /** State of the person in a composing component (idle), on the root and on the picture. */
  personState?: string;
}

/**
 * Picture with initials as long as it is missing or loading (DAT-01). One image named by name (and the status label);
 * the Image, the initials and the status dot are hidden inside it. A composing component (AvatarGroup, Feed) adds
 * attributes to the root through rootProps.
 */
export function Avatar(props: AvatarProps & AvatarInternalProps) {
  const [phase, setPhase] = useState<Phase>(props.src ? 'loading' : 'failed');
  const imageState = props.src ? phase : 'failed';
  const c = useAvatarContract(props, {
    imageLoading: imageState === 'loading',
    imageLoaded: imageState === 'loaded',
    imageFailed: imageState === 'failed',
  });
  const hasStatus = props.status != null && !!props.statusLabel;
  const name = hasStatus ? `${props.name}, ${props.statusLabel}` : props.name;
  const decorative = c.props.decorative;
  return (
    <span
      {...props.rootProps}
      ref={props.ref}
      className={cx(avatarClasses.root, props.className)}
      {...c.dataAttributes}
      data-state={cx(c.dataAttributes['data-state'], props.personState) || undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative ? true : undefined}
    >
      <Image
        className={cx(avatarClasses.image, props.pictureClassName)}
        extraStates={props.personState ? [props.personState] : undefined}
        src={props.src}
        alt=""
        ratio={1}
        fit="cover"
        lazy={false}
        onPhaseChange={setPhase}
        fallbackWhileLoading
        fallback={
          <span className={avatarClasses.initials} aria-hidden="true">
            {initialsOf(props.name)}
          </span>
        }
      />
      {hasStatus ? (
        <span className={avatarClasses.status} aria-hidden="true">
          <StatusIndicator status={props.status!} label={props.statusLabel!} size="sm" labelVisible={false} />
        </span>
      ) : null}
    </span>
  );
}
