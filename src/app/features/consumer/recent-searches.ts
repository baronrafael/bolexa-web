import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { DiscoveryPreferences } from './discovery-preferences';
@Component({
  selector: 'app-recent-searches',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (preferences.recent().length) {
      <div
        role="group"
        aria-label="Búsquedas recientes"
        class="flex flex-wrap gap-2 items-center text-sm my-3"
      >
        <span class="text-muted mr-1">Recientes</span>
        @for (term of preferences.recent(); track term) {
          <button
            type="button"
            class="btn btn-outline rounded-full min-h-11 max-w-full"
            (click)="choose.emit(term)"
          >
            <span class="truncate">{{ term }}</span>
          </button>
        }
        <button
          class="min-h-11 text-link font-semibold px-2 hover:underline"
          type="button"
          (click)="preferences.clear()"
        >
          Borrar historial
        </button>
      </div>
    }
  `,
})
export class RecentSearches {
  protected readonly preferences = inject(DiscoveryPreferences);
  readonly choose = output<string>();
}
