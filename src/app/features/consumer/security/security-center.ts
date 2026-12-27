import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Security } from '../../../data-access/repositories/security';
import { caseLabels, caseStates } from '../../../data-access/incident-rules';
import { appLabels } from '../../../core/content/app-labels';
import { formatDateEsVe } from '../../../shared/formatting/formatters';
import { AccountLink } from '../account-link';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';

@Component({
  selector: 'app-security-center',
  imports: [RouterLink, StatusBadge, AccountLink],
  templateUrl: './security-center.html',
  styleUrl: './security-center.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SecurityCenter {
  protected readonly service = inject(Security);
  protected readonly labels = caseLabels;
  protected readonly states = caseStates;
  protected readonly domain = appLabels.brand.demoDomain;
  protected readonly date = formatDateEsVe;
  protected readonly pending = computed(
    () => this.service.cases().filter((i) => i.status !== 'resolved').length,
  );
}
