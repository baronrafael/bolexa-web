import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'a[appBackLink]',
  templateUrl: './back-link.html',
  styleUrl: './back-link.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BackLink {}
