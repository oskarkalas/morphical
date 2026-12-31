// @morphical-generated ACT-04 ToggleButton 0.1.0 inputs:a87c7bc5411c79f0 output:14cf3ae914240de8
import { ChangeDetectionStrategy, Component } from '@angular/core';

/** A toggle button and a focusable element after it. */
@Component({
  selector: 'mf-toggle-button-fixture',
  template: `
    <div style="display: flex; gap: 8px; align-items: center">
      <ng-content />
      <button type="button" data-fixture="after">After the button</button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export default class ToggleButtonFixture {}
