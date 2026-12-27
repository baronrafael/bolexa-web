import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { appLabels } from '../../../core/content/app-labels';
import { injectFocusAfterRender } from '../../../shared/ui/focus-after-render';
import { BuyerContactFields } from '../buyer-contact-fields/buyer-contact-fields';
import { PaymentChoices } from '../payment-choices/payment-choices';
import { contactErrors, profileValues } from '../buyer-details';
import { ProfileNotice } from './profile-notice';

type BuyerProfile = ReturnType<typeof profileValues>;
function sameProfile(a: BuyerProfile, b: BuyerProfile) {
  return (Object.keys(a) as (keyof BuyerProfile)[]).every((key) => a[key] === b[key]);
}

@Component({
  selector: 'app-profile-editor',
  imports: [RouterLink, BuyerContactFields, PaymentChoices],
  host: { '(window:beforeunload)': 'beforeUnload($event)', '(keydown.escape)': 'back()' },
  templateUrl: './profile-editor.html',
  styleUrl: './profile-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileEditor {
  private readonly auth = inject(MockAuth);
  private readonly router = inject(Router);
  private readonly focusAfterRender = injectFocusAfterRender();
  protected readonly payment = inject(ActivatedRoute).snapshot.data['payment'] === true;
  protected readonly labels = appLabels;
  private readonly original = computed(() => profileValues(this.auth.currentUser()), {
    equal: sameProfile,
  });
  protected readonly draft = linkedSignal(() => ({ ...this.original() }));
  protected readonly dirty = computed(() => !sameProfile(this.original(), this.draft()));
  protected readonly submitted = linkedSignal({ source: this.original, computation: () => false });

  protected readonly errors = computed(() => {
    const draft = this.draft();
    const errors = contactErrors(draft);
    return !errors.email && this.auth.isEmailTaken(draft.email)
      ? { ...errors, email: this.labels.profile.duplicate }
      : errors;
  });
  protected patch(change: Partial<BuyerProfile>) {
    this.draft.update((values) => ({ ...values, ...change }));
  }

  canLeave(): boolean {
    return !this.dirty() || window.confirm('Tienes cambios sin guardar. ¿Salir y descartarlos?');
  }
  protected beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty()) event.preventDefault();
  }

  protected back(info?: ProfileNotice) {
    void this.router.navigateByUrl('/profile', { replaceUrl: true, info });
  }
  protected save() {
    if (!this.dirty() || !this.auth.hasRole('consumer')) return;
    this.submitted.set(true);
    if (!this.payment && Object.values(this.errors()).some(Boolean)) {
      this.focusAfterRender('input[aria-invalid=true]');
      return;
    }
    const previous = this.original();
    const { prefillContact, paymentMethod, ...contact } = this.draft();
    const persisted = this.auth.saveBuyerProfile(contact, { prefillContact, paymentMethod });
    this.draft.set(this.original());
    this.back(
      this.payment
        ? new ProfileNotice(persisted, 'Pago preferido actualizado.', {
            paymentMethod: previous.paymentMethod,
          })
        : new ProfileNotice(persisted, this.labels.profile.saved),
    );
  }
}
