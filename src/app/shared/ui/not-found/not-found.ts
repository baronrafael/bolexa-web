import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyState } from '../page-states';
import { appLabels } from '../../../core/content/app-labels';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, EmptyState],
  templateUrl: './not-found.html',
  styleUrl: './not-found.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFound {
  protected readonly labels = appLabels;
}
