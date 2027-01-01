// @morphical-generated DAT-01 Avatar 0.1.0 inputs:6e52437eb682a15d output:29f3765d2bce3078
import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, effect, input, signal } from '@angular/core';
import { AvatarContract, avatarSelector } from '../generated/Avatar.contract';
import { MfAttrs } from '../runtime';

/**
 * Avatar (DAT-01): one image named by name (", statusLabel" with a status); the picture, the initials and the status dot
 * are hidden inside it. The initials show without src, while the picture loads and after it fails; a loaded picture
 * replaces them. A decorative avatar is aria-hidden. The imageSource adapter is not implemented in core: src is unchanged.
 */
@Component({
  selector: avatarSelector,
  imports: [MfAttrs],
  template: `
    @let p = contract().props;
    <span
      [class]="contract().rootClass"
      [mfAttrs]="attributes()"
      role="img"
      [attr.aria-label]="label()"
      [attr.aria-hidden]="p.decorative ? 'true' : null"
    >
      <span [class]="classes.image + ' ' + pictureClass()" [attr.data-state]="personState()" aria-hidden="true">
        @if (pictureState() !== 'failed') {
          <img class="mf-Avatar__picture" alt="" [attr.src]="p.src" [hidden]="pictureState() !== 'loaded'" (load)="done(p.src, 'loaded')" (error)="done(p.src, 'failed')" />
        }
        @if (pictureState() !== 'loaded') {
          <span [class]="classes.initials" aria-hidden="true">{{ initials() }}</span>
        }
      </span>
      @if (p.status) {
        <span [class]="classes.status" [attr.data-status]="p.status" aria-hidden="true"></span>
      }
    </span>
  `,
  styleUrls: ['../generated/Avatar.css', './Avatar.css'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class Avatar extends AvatarContract {
  /** @internal Class of a composing component on the picture (PresenceAvatars). */
  readonly pictureClass = input('');
  /** @internal State of the person in a composing component (idle), added to the states of the root and of the picture. */
  readonly personState = input<string | null>(null);
  protected readonly attributes = computed(() => {
    const own = this.contract().rootAttributes as Record<string, string>;
    const state = this.personState();
    return state ? { ...own, 'data-state': [own['data-state'], state].filter(Boolean).join(' ') } : own;
  });
  private readonly result = signal<{ src: string; kind: 'loaded' | 'failed' } | null>(null);

  protected readonly pictureState = computed<'loading' | 'loaded' | 'failed'>(() => {
    const src = this.src();
    if (!src) return 'failed';
    const r = this.result();
    return r && r.src === src ? r.kind : 'loading';
  });

  /** First letter of the first and of the last word of name, upper-cased (one letter for a one-word name). */
  protected readonly initials = computed(() => {
    const words = this.name().trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '';
    const first = [...words[0]][0];
    const last = words.length > 1 ? [...words[words.length - 1]][0] : '';
    return (first + last).toLocaleUpperCase();
  });

  protected readonly label = computed(() => {
    const { name, statusLabel, status } = this.contract().props;
    return status && statusLabel ? `${name}, ${statusLabel}` : name;
  });

  constructor() {
    super();
    effect(() => {
      const s = this.pictureState();
      this.interaction.set({ imageLoading: s === 'loading', imageLoaded: s === 'loaded', imageFailed: s === 'failed' });
    });
  }

  protected done(src: string | null | undefined, kind: 'loaded' | 'failed') {
    if (src) this.result.set({ src, kind });
  }
}
