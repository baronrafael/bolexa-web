import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OrganizerRepository } from '../../../data-access/repositories/organizer-repository';
import { MockAuth } from '../../../core/auth/mock-auth';
@Component({
  selector: 'app-organizer-notices',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="page-title">Notificaciones</h1>
    <h2 class="section-title mt-6">Pagos por revisar</h2>
    @for (event of pending(); track event.id) {
      <a
        class="flex items-center justify-between gap-4 py-4 border-b border-line"
        [routerLink]="['/organizer/events', event.id, 'orders']"
        [queryParams]="{ status: 'manual_review' }"
      >
        <strong>{{ event.title }}</strong
        ><span class="text-link"
          >{{ event.count }} {{ event.count === 1 ? 'pendiente' : 'pendientes' }} →</span
        >
      </a>
    } @empty {
      <p class="text-muted mt-3">No hay pagos pendientes de revisión.</p>
    }
  `,
})
export class OrganizerNotices {
  private readonly repo = inject(OrganizerRepository);
  private readonly auth = inject(MockAuth);
  protected readonly pending = computed(() =>
    this.repo.pendingPayments(this.auth.currentOrganizerId() ?? ''),
  );
}
