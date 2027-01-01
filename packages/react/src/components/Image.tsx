// @morphical-generated PRI-16 Image 0.1.0 inputs:4a6e3e1d577cca29 output:b25a5083bb440169
import { useEffect, useState, type CSSProperties, type Ref } from 'react';
import '../generated/Image.css';
import './Image.css';
import { imageClasses, useImageAdapters, useImageContract, type ImageProps } from '../generated/Image.contract';
import { cx } from '../runtime';

export type Phase = 'loading' | 'loaded' | 'failed';

/**
 * Image with a required text alternative (PRI-16). The root is one image named by alt in every state; the picture is an
 * img hidden from assistive technologies and drawn only once it has loaded. Without src the state is failed at once.
 * The project's imageSource adapter (D13) turns src into the loaded address; without it src is used unchanged.
 */
export function Image(
  props: ImageProps & {
    ref?: Ref<HTMLSpanElement>;
    onPhaseChange?: (phase: Phase) => void;
    fallbackWhileLoading?: boolean;
    /** States of a composing component (PresenceAvatars: idle) beside the image's own. */
    extraStates?: readonly string[];
  },
) {
  const { imageSource } = useImageAdapters();
  const src = props.src == null || props.src === '' || !imageSource ? props.src ?? null : imageSource({ src: props.src });
  const [result, setResult] = useState<{ src: string | null; phase: Phase }>({ src, phase: 'loading' });
  // A changed src starts over; without src the image is failed at once.
  const phase: Phase = src === null || src === '' ? 'failed' : result.src === src ? result.phase : 'loading';
  const onPhaseChange = props.onPhaseChange;
  useEffect(() => onPhaseChange?.(phase), [phase, onPhaseChange]);
  const c = useImageContract(props, { loading: phase === 'loading', loaded: phase === 'loaded', failed: phase === 'failed' });
  const decorative = props.alt === '';
  const style = {
    '--mf-image-fit': c.props.fit,
    ...(props.ratio && props.ratio > 0 ? { '--mf-image-ratio': props.ratio } : {}),
  } as CSSProperties;
  const ratioAttr = props.ratio && props.ratio > 0 ? { 'data-ratio': props.ratio } : {};
  return (
    <span
      ref={props.ref}
      className={cx(imageClasses.root, props.className)}
      {...c.dataAttributes}
      {...ratioAttr}
      data-state={cx(c.dataAttributes['data-state'], ...(props.extraStates ?? [])) || undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : props.alt}
      aria-hidden={decorative ? true : undefined}
      hidden={undefined}
      style={style}
    >
      {phase !== 'failed' && src ? (
        <img
          className={imageClasses.picture}
          src={src}
          alt=""
          loading={c.props.lazy ? 'lazy' : 'eager'}
          aria-hidden="true"
          onLoad={() => {
            if (phase === 'loaded') return;
            setResult({ src, phase: 'loaded' });
            props.onLoad?.();
          }}
          onError={() => {
            setResult({ src, phase: 'failed' });
            props.onError?.();
          }}
        />
      ) : null}
      {phase === 'failed' || (props.fallbackWhileLoading && phase === 'loading') ? <span className={imageClasses.fallback}>{props.fallback}</span> : null}
    </span>
  );
}
