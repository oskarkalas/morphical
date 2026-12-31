// @morphical-generated PRI-16 Image 0.1.0 inputs:4a6e3e1d577cca29 output:37611f57677937b9
import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, effect, input, signal, untracked, type Signal } from '@angular/core';
import { ImageContract, imageSelector, injectImageAdapters } from '../generated/Image.contract';
import { MfAttrs, MfOutlet } from '../runtime';

/**
 * The load of one picture (called in an injection context), shared by Image and Lightbox: the address through the
 * project's imageSource adapter and the state from the load and error events of the img. The outcome belongs to its src;
 * a new src starts loading again, without one the picture is failed.
 */
export function imageLoad(src: () => string | null | undefined) {
  const adapters = injectImageAdapters();
  const result = signal<{ src: string; kind: 'loaded' | 'failed' } | null>(null);
  const resolve = (s: string | null | undefined) => (s && adapters.imageSource ? adapters.imageSource({ src: s }) : s);
  return {
    /** The address of any src (preloading). */
    resolve,
    /** The address the img loads. */
    source: computed(() => resolve(src())),
    state: computed<'loading' | 'loaded' | 'failed'>(() => {
      const s = src();
      if (!s) return 'failed';
      const r = result();
      return r && r.src === s ? r.kind : 'loading';
    }),
    /** An event of the img; false when it changes nothing. */
    settle(s: string | null | undefined, kind: 'loaded' | 'failed'): boolean {
      if (!s || untracked(result)?.src === s) return false;
      result.set({ src: s, kind });
      return true;
    },
  };
}

const TEMPLATE = `
    @let p = contract().props;
    <span
      [class]="contract().rootClass + (partClass() ? ' ' + partClass() : '')"
      [mfAttrs]="contract().rootAttributes"
      role="img"
      [attr.aria-label]="p.alt === '' ? null : p.alt"
      [attr.aria-hidden]="p.alt === '' ? 'true' : null"
      [style.--mf-image-ratio]="p.ratio"
      [style.--mf-image-fit]="p.fit"
    >
      @if (pictureState() !== 'failed') {
        <img
          [class]="classes.picture"
          alt=""
          [attr.loading]="p.lazy ? 'lazy' : 'eager'"
          [attr.src]="source()"
          (load)="onLoaded(p.src)"
          (error)="onFailed(p.src)"
        />
      } @else {
        <span [class]="classes.fallback"><ng-container [mfOutlet]="fallbackContent()" /><ng-content select="[mfFallback]" /></span>
      }
    </span>
`;

/**
 * Image (PRI-16): one image named by alt in every state (aria-hidden with an empty alt). The state (loading, loaded,
 * failed) is measured from the load and error events of the inner img; without src the image is failed at once, shows the
 * fallback and fires no error. The project's imageSource adapter (D13) turns src into the loaded address; without it src is
 * used unchanged. Never a focus stop.
 */
@Component({
  selector: imageSelector,
  imports: [MfAttrs, MfOutlet],
  template: TEMPLATE,
  styleUrls: ['../generated/Image.css', './Image.css'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class Image extends ImageContract {
  /** Class of the root as a part of another component. */
  protected readonly partClass: Signal<string> = signal('');
  private readonly picture = imageLoad(() => this.src());
  protected readonly source = this.picture.source;
  protected readonly pictureState = this.picture.state;

  constructor() {
    super();
    effect(() => this.interaction.set({ [this.pictureState()]: true }));
  }

  protected onLoaded(src: string | null | undefined) {
    if (this.picture.settle(src, 'loaded')) this.load.emit();
  }

  protected onFailed(src: string | null | undefined) {
    if (this.picture.settle(src, 'failed')) this.error.emit();
  }
}

/** The image with a fixed selector for a component that composes it with a fallback of its own (`[mfFallback]`), whatever the selector idiom. */
@Component({
  selector: 'mf-image-part',
  imports: [MfAttrs, MfOutlet],
  template: TEMPLATE,
  styleUrls: ['../generated/Image.css', './Image.css'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class MfImagePart extends Image {
  override readonly partClass = input('');
}
