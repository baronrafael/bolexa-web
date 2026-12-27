import { appLabels } from '../../../core/content/app-labels';
import type { PaymentMethod } from '../../../data-access/models';

// Only the last preference can be undone. Contact details stay out of navigation data.
export class ProfileNotice {
  constructor(
    readonly persisted: boolean,
    readonly message: string,
    readonly undo?: { paymentMethod: PaymentMethod } | { prefillContact: boolean },
  ) {}

  get text() {
    return this.persisted ? this.message : appLabels.profile.temporary;
  }
}
