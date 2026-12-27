import { effect, inject, Signal, untracked } from '@angular/core';
import { ScannerRepository } from '../../data-access/repositories/scanner-repository';

// Only a new event or a change to the underlying data should trigger a refresh.
// Reading local UI state while refreshing must not reset a search or a scan.
export function watchScanEvent(eventId: Signal<string | null>, refresh: (id: string) => void) {
  const repository = inject(ScannerRepository);
  effect(() => {
    const id = eventId();
    repository.changes();
    if (id) untracked(() => refresh(id));
  });
}
