import { profileLabels } from '../../../core/content/profile-labels';
import { AccountLink } from '../account-link';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  PendingTasks,
  DestroyRef,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { appLabels } from '../../../core/content/app-labels';
import { injectFocusAfterRender } from '../../../shared/ui/focus-after-render';
import { profileValues } from '../buyer-details';
import { ChangeNotice } from '../../../shared/ui/change-notice';
import { ProfileNotice } from './profile-notice';

@Component({
  selector: 'app-profile',
  imports: [AccountLink, RouterLink, ChangeNotice],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Profile {
  private readonly auth = inject(MockAuth);
  private readonly tasks = inject(PendingTasks);
  private readonly destroyRef = inject(DestroyRef);
  private readonly focusAfterRender = injectFocusAfterRender();
  protected readonly labels = appLabels;
  protected readonly profileLabels = profileLabels;
  protected readonly user = this.auth.currentUser;
  protected readonly initials = this.auth.initials;
  protected readonly area = computed(() => this.auth.defaultRouteForRole(this.user().role));
  protected readonly profile = computed(() => profileValues(this.user()));
  protected readonly notice = linkedSignal({
    source: this.profile,
    computation: (): ProfileNotice | null => null,
  });
  protected readonly editorNotice: ProfileNotice | undefined;

  constructor() {
    const info = inject(Router).currentNavigation()?.extras.info;
    if (info instanceof ProfileNotice) {
      this.editorNotice = info;
      this.notice.set(info);
    }
  }

  protected togglePrefill(enabled: boolean) {
    const before = this.profile().prefillContact;
    this.persist(
      { prefillContact: enabled },
      enabled ? 'Autocompletado activado.' : 'Autocompletado desactivado.',
      { prefillContact: before },
    );
  }

  protected undo() {
    const change = this.notice()?.undo;
    if (!change) return;
    this.persist(change, 'Cambio deshecho.');
    this.focusAfterRender(
      'paymentMethod' in change ? 'a[href="/profile/payment"]' : '[name=prefill]',
    );
  }

  private persist(
    change: NonNullable<ProfileNotice['undo']>,
    message: string,
    undo?: ProfileNotice['undo'],
  ) {
    const { prefillContact, paymentMethod } = this.profile();
    const id = this.user().id;
    this.tasks.run(async () => {
      const persisted = await this.auth.saveBuyerProfile(this.user(), {
        prefillContact,
        paymentMethod,
        ...change,
      });
      if (!this.destroyRef.destroyed && this.user().id === id)
        this.notice.set(new ProfileNotice(persisted, message, undo));
    });
  }
}
