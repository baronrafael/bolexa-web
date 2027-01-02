import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-track-lanes',
  styleUrl: './track-lanes.scss',
  templateUrl: './track-lanes.html',
})
export class TrackLanes {}
