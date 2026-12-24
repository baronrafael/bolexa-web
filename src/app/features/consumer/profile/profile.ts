import { injectFocusAfterRender } from '../../../shared/ui/focus-after-render';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { appLabels } from '../../../core/content/app-labels';
import { UserRole } from '../../../data-access/models';
import { BuyerContactFields } from '../buyer-contact-fields/buyer-contact-fields';
import { contactErrors, paymentOptions, profileValues } from '../buyer-details';

type BuyerProfile = ReturnType<typeof profileValues>;
function sameProfile(a: BuyerProfile, b: BuyerProfile) {
  return (Object.keys(a) as (keyof BuyerProfile)[]).every((key) => a[key] === b[key]);
}
@Component({
  selector: 'app-profile',
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
  imports: [RouterLink, BuyerContactFields],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Profile {
  private readonly auth = inject(MockAuth);
  private readonly focusAfterRender = injectFocusAfterRender();
  protected readonly labels = appLabels;
  protected readonly user = this.auth.currentUser;
  protected readonly area = computed(() => this.auth.defaultRouteForRole(this.user().role));
  protected readonly methods = paymentOptions;
  protected readonly roleLabels: Record<UserRole, string> = {
    consumer: 'Comprador',
    organizer: 'Organizador',
    scanner: 'Escáner',
    admin: 'Administrador',
  };
  protected readonly initials = computed(() =>
    this.user()
      .name.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join('')
      .toUpperCase(),
  );
  private readonly original = computed(() => profileValues(this.user()), { equal: sameProfile });
  protected readonly draft = linkedSignal(() => ({ ...this.original() }));
  protected readonly dirty = computed(() => !sameProfile(this.original(), this.draft()));
  protected readonly submitted = linkedSignal({ source: this.original, computation: () => false });
  protected readonly notice = linkedSignal({
    source: this.original,
    computation: (): string => '',
  });
  protected readonly errors = computed(() => {
    const draft = this.draft();
    const errors = contactErrors(draft);
    return !errors.email && this.auth.isEmailTaken(draft.email)
      ? { ...errors, email: this.labels.profile.duplicate }
      : errors;
  });
  protected patch(change: Partial<BuyerProfile>) {
    this.draft.update((values) => ({ ...values, ...change }));
    this.notice.set('');
  }
  protected setMethod(value: string) {
    const method = paymentOptions.find((option) => option === value);
    if (method) this.patch({ paymentMethod: method });
  }
  canLeave(): boolean {
    return !this.dirty() || window.confirm('Tienes cambios sin guardar. ¿Salir y descartarlos?');
  }
  protected beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty()) event.preventDefault();
  }
  protected discard() {
    this.draft.set({ ...this.original() });
    this.submitted.set(false);
    this.notice.set('Cambios descartados.');
  }
  protected save() {
    if (!this.dirty() || this.user().role !== 'consumer') return;
    this.submitted.set(true);
    if (Object.values(this.errors()).some(Boolean)) {
      this.focusAfterRender('input[aria-invalid=true]');
      return;
    }
    const { prefillContact, paymentMethod, ...contact } = this.draft();
    const persisted = this.auth.saveBuyerProfile(contact, { prefillContact, paymentMethod });
    this.draft.set({ ...this.original() });
    this.submitted.set(false);
    this.notice.set(persisted ? this.labels.profile.saved : this.labels.profile.temporary);
  }
}
