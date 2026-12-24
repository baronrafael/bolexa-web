import { appLabels } from '../../core/content/app-labels';
import { PaymentMethod, User } from '../../data-access/models';

export const paymentOptions: PaymentMethod[] = [
  'pago_movil',
  'zelle',
  'binance',
  'bank_transfer',
  'manual',
  'card',
];

export function profileValues(user: User) {
  const preferred = user.purchasePreferences?.paymentMethod;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone ?? '',
    prefillContact: user.purchasePreferences?.prefillContact ?? true,
    paymentMethod: preferred && paymentOptions.includes(preferred) ? preferred : paymentOptions[0],
  };
}

export function checkoutDefaults(user: User) {
  const profile = profileValues(user);
  return profile.prefillContact ? profile : { ...profile, name: '', email: '', phone: '' };
}

export interface BuyerContact {
  name: string;
  email: string;
  phone: string;
}

export type BuyerContactErrors = Record<keyof BuyerContact, string | null>;

export function contactErrors({ name, email, phone }: BuyerContact): BuyerContactErrors {
  const messages = appLabels.checkout.validation;
  const address = email.trim();
  const tel = phone.trim();
  return {
    name: name.trim() ? null : messages.nameRequired,
    email: !address
      ? messages.emailRequired
      : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)
        ? null
        : messages.emailInvalid,
    phone:
      !tel || /^\+?\d{7,15}$/.test(tel.replace(/[\s().-]/g, ''))
        ? null
        : 'Ingresa un teléfono de 7 a 15 dígitos.',
  };
}
