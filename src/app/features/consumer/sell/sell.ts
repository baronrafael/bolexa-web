import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { appLabels } from '../../../core/content/app-labels';

@Component({
  selector: 'app-sell',
  imports: [RouterLink],
  templateUrl: './sell.html',
  styleUrl: './sell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sell {
  private readonly auth = inject(MockAuth);
  private readonly router = inject(Router);

  protected readonly labels = appLabels;
  protected readonly isOrganizer = computed(() => this.auth.currentRole() === 'organizer');

  protected async openOrganizerFlow(): Promise<void> {
    if (!this.isOrganizer()) {
      this.auth.switchRole('organizer');
    }

    await this.router.navigateByUrl('/organizer/events/new');
  }
}
