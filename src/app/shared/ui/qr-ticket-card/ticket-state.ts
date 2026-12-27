import { toSignal } from '@angular/core/rxjs-interop';
import { map, timer } from 'rxjs';
export * from '../../../data-access/ticket-state';

// Re-evaluate admission on an open page even if the buyer never navigates.
export function ticketClock() {
  return toSignal(timer(30000, 30000).pipe(map(() => Date.now())), { initialValue: Date.now() });
}
