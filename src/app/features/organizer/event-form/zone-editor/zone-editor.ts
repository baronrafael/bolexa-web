import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { TicketDraft } from '../../../../data-access/event-rules';
import { ZoneMap } from '../../../../shared/ui/zone-map/zone-map';

@Component({
  selector: 'app-zone-editor',
  imports: [ZoneMap],
  templateUrl: './zone-editor.html',
  styleUrl: './zone-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZoneEditor {
  readonly types = input.required<TicketDraft[]>();
  readonly enabled = input.required<boolean>();
  readonly inventoryError = input.required<string>();
  readonly enabledChange = output<boolean>();
  readonly move = output<{ index: number; step: -1 | 1 }>();

  protected readonly previewZones = computed(() =>
    this.types().map((t, i) => ({ ...t, id: t.id ?? 'draft-' + i, name: t.name.trim() })),
  );
}
