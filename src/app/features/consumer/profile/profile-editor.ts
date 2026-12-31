import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  PendingTasks,
  DestroyRef,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { profileLabels } from '../../../core/content/profile-labels';
import { injectFocusAfterRender } from '../../../shared/ui/focus-after-render';
import { BuyerContactFields } from '../buyer-contact-fields/buyer-contact-fields';
import { PaymentChoices } from '../payment-choices/payment-choices';
import { contactErrors, profileValues } from '../buyer-details';
import { ProfileNotice } from './profile-notice';

type BuyerProfile = ReturnType<typeof profileValues>;
type Field = keyof BuyerProfile;
interface LocalEdits {
  before: Partial<BuyerProfile>;
  values: Partial<BuyerProfile>;
}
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
  private readonly tasks = inject(PendingTasks);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly focusAfterRender = injectFocusAfterRender();
  protected readonly payment = inject(ActivatedRoute).snapshot.data['payment'] === true;
  protected readonly labels = profileLabels;
  private readonly original = computed(() => profileValues(this.auth.currentUser()), {
    equal: sameProfile,
  });
  private readonly accountId = computed(() => this.original().id);
  private readonly edits = linkedSignal<string, LocalEdits>({
    source: this.accountId,
    computation: () => ({ before: {}, values: {} }),
  });
  protected readonly draft = computed(() => ({ ...this.original(), ...this.edits().values }));
  protected readonly conflict = computed(() => {
    const { before, values } = this.edits(),
      saved = this.original();
    return (Object.keys(values) as Field[]).some(
      (key) => saved[key] !== before[key] && saved[key] !== values[key],
    );
  });
  protected readonly dirty = computed(() => !sameProfile(this.original(), this.draft()));
  protected readonly submitted = linkedSignal({ source: this.accountId, computation: () => false });

  protected readonly errors = computed(() => {
    const draft = this.draft();
    const errors = contactErrors(draft);
    return !errors.email && this.auth.isEmailTaken(draft.email)
      ? { ...errors, email: this.labels.duplicate }
      : errors;
  });
  protected patch(change: Partial<BuyerProfile>) {
    const saved = this.original();
    const { before, values } = this.edits();
    const next = { before: { ...before }, values: { ...values, ...change } };
    for (const key of Object.keys(change) as Field[]) {
      if (change[key] === saved[key]) {
        delete next.before[key];
        delete next.values[key];
      } else if (!Object.hasOwn(values, key)) {
        Object.assign(next.before, { [key]: saved[key] });
      }
    }
    this.edits.set(next);
  }

  protected resolve(keep: boolean) {
    const { before, values } = this.edits();
    const saved = this.original();
    const next = { ...values };
    if (!keep)
      for (const key of Object.keys(values) as Field[]) {
        if (saved[key] !== before[key]) delete next[key];
      }
    this.edits.set({ before: saved, values: next });
    this.focusAfterRender('button[type=submit], button.text-link');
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
    if (!this.dirty() || this.conflict() || !this.auth.hasRole('consumer')) return;
    this.submitted.set(true);
    if (!this.payment && Object.values(this.errors()).some(Boolean)) {
      this.focusAfterRender('input[aria-invalid=true]');
      return;
    }
    const previous = this.original();
    this.tasks.run(async () => {
      const persisted = await this.auth.saveBuyerProfile(() =>
        this.destroyRef.destroyed || this.conflict() ? null : this.draft(),
      );
      if (persisted === null || this.destroyRef.destroyed || previous.id !== this.accountId())
        return;
      this.edits.set({ before: {}, values: {} });
      this.back(
        this.payment
          ? new ProfileNotice(persisted, 'Pago preferido actualizado.', {
              paymentMethod: previous.paymentMethod,
            })
          : new ProfileNotice(persisted, this.labels.saved),
      );
    });
  }
}
