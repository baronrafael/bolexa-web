import { Directive } from '@angular/core';
import { preparePage } from './purchase-pages';

@Directive({
  selector: 'a[appPrepareEvent]',
  host: {
    '(focus)': 'prepare()',
    '(pointerenter)': 'prepare()',
  },
})
export class PrepareEvent {
  protected prepare() {
    preparePage('event');
  }
}
