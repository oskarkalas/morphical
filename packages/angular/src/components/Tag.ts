// @morphical-generated DAT-04 Tag 0.1.0 inputs:a8e8157c0e287a98 output:79f2fba84341949c
import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
import { TagContract, tagSelector } from '../generated/Tag.contract';
import { MfIconGlyph } from './Icon';
import { MfAttrs } from '../runtime';

/**
 * Static label in a rounded box (DAT-04), colored by intent and emphasis from the generated CSS. Read as its text; the icon
 * is aria-hidden. Not interactive, never a focus stop.
 */
@Component({
  selector: tagSelector,
  imports: [MfAttrs, MfIconGlyph],
  template: `
    @let p = contract().props;
    <span [class]="contract().rootClass" [mfAttrs]="contract().rootAttributes">
      @if (p.icon) {
        <svg [mfIconGlyph]="p.icon" [class]="'mf-Icon ' + classes.icon" data-size="sm" aria-hidden="true"></svg>
      }
      <span [class]="classes.label">{{ p.label }}</span>
    </span>
  `,
  styleUrls: ['../generated/Tag.css', './Tag.css', '../generated/Icon.css', './Icon.css'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class Tag extends TagContract {}
