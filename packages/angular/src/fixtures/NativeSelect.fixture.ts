// @morphical-generated SEL-06 NativeSelect 0.1.0 inputs:2def1e98aca86efa output:863f848583654f5a
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MfPart } from '../runtime';

/** Options Apple, Banana (disabled), Lemon, Date and a button after the field. */
@Component({
  selector: 'mf-native-select-fixture',
  imports: [MfPart],
  template: `
    <ng-template mfPart="items">
      <option value="apple">Apple</option>
      <option value="banana" disabled>Banana</option>
      <option value="lemon">Lemon</option>
      <option value="date">Date</option>
    </ng-template>
    <div style="display: flex; flex-direction: column; gap: 16px; inline-size: 320px">
      <ng-content />
      <button type="button" data-fixture="after">After the field</button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export default class NativeSelectFixture {}
