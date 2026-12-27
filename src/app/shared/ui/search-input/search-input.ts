import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { EventCover } from '../event-cover';
import { appLabels } from '../../../core/content/app-labels';

export interface SearchSuggestion {
  key: string;
  cover?: string;
  label: string;
  description: string;
}

@Component({
  selector: 'app-search-input',
  imports: [EventCover],
  templateUrl: './search-input.html',
  styleUrl: './search-input.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchInput {
  private readonly injector = inject(Injector);
  readonly id = input<string>('bolexa-search');
  readonly label = input<string>(appLabels.shared.searchInput.label);
  readonly placeholder = input<string>(appLabels.shared.searchInput.placeholder);
  readonly value = input<string>('');
  readonly queryChange = output<string>();
  readonly suggestions = input<readonly SearchSuggestion[]>();
  readonly submitted = output<void>();
  readonly picked = output<string>();
  protected readonly expanded = signal(false);
  protected readonly open = computed(() => this.expanded() && !!this.suggestions()?.length);
  protected readonly active = linkedSignal({ source: this.suggestions, computation: () => -1 });
  protected readonly listId = computed(() => this.id() + '-options');

  protected readonly labels = appLabels.shared.searchInput;

  protected handleInput(event: Event): void {
    this.expanded.set(true);
    this.queryChange.emit((event.target as HTMLInputElement).value);
  }

  protected dismiss() {
    this.expanded.set(false);
    this.active.set(-1);
  }

  protected choose(key: string) {
    this.dismiss();
    this.picked.emit(key);
  }

  protected navigate(event: KeyboardEvent, field: HTMLInputElement) {
    const options = this.suggestions();
    if (!options || event.isComposing) return;
    if (event.key === 'Enter' && (!this.open() || this.active() < 0)) {
      event.preventDefault();
      this.dismiss();
      this.submitted.emit();
      return;
    }
    if (!options.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.expanded.set(true);
      const last = options.length - 1;
      this.active.update((i) =>
        event.key === 'ArrowDown' ? (i + 1) % options.length : i <= 0 ? last : i - 1,
      );
      afterNextRender(
        () => {
          if (this.open()) {
            field.ownerDocument
              .getElementById(this.listId() + '-' + this.active())
              ?.scrollIntoView?.({ block: 'nearest' });
          }
        },
        { injector: this.injector },
      );
    } else if (event.key === 'Escape' && this.open()) {
      event.preventDefault();
      this.dismiss();
    } else if (event.key === 'Enter' && this.open() && this.active() >= 0) {
      event.preventDefault();
      event.stopPropagation();
      this.choose(options[this.active()].key);
    }
  }

  protected clear(): void {
    this.queryChange.emit('');
  }
}
