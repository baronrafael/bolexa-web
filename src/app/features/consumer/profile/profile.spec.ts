import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MockAuth } from '../../../core/auth/mock-auth';
import { MockDatabase } from '../../../data-access/mock/mock-database';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { profileRoutes } from './profile.routes';
import { CheckoutPage } from '../checkout-page/checkout-page';

describe('Buyer profile', () => {
  let harness: RouterTestingHarness;
  let auth: MockAuth;
  const page = () => harness.routeNativeElement!;
  const field = (name: string) => page().querySelector<HTMLInputElement>('[name="' + name + '"]')!;
  const save = () => page().querySelector<HTMLButtonElement>('button[type=submit]')!;
  const settle = async () => {
    await harness.fixture.whenStable();
    harness.detectChanges();
  };
  async function set(name: string, value: string) {
    const control = field(name);
    control.value = value;
    control.dispatchEvent(new Event('input'));
    await settle();
  }
  async function openScreen(path: 'edit' | 'payment') {
    await harness.navigateByUrl('/profile/' + path);
    await settle();
  }
  async function choose(method: string) {
    await openScreen('payment');
    expect(save()).toBeNull();
    page()
      .querySelector<HTMLInputElement>('input[value="' + method + '"]')!
      .click();
    await settle();
    save().click();
    await settle();
  }
  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([...profileRoutes, { path: 'checkout/:eventId', component: CheckoutPage }]),
        {
          provide: EventsRepository,
          useValue: {
            getEventById: async () => {
              const state = TestBed.inject(MockDatabase).snapshot();
              const event = state.events[0];
              return {
                event,
                venue: state.venues[0],
                organizer: state.organizers[0],
                ticketTypes: state.ticketTypes.filter((t) => t.eventId === event.id),
              };
            },
          },
        },
      ],
    });
    auth = TestBed.inject(MockAuth);
    auth.switchRole('consumer');
    harness = await RouterTestingHarness.create('/profile');
    await settle();
  });
  afterEach(() => vi.restoreAllMocks());
  it('validates, focuses and discards without mutating saved data', async () => {
    const before = auth.currentUser();
    await openScreen('edit');
    expect(save()).toBeNull();
    await set('buyer-name', '   ');
    await set('buyer-email', 'SCANNER@BOLEXA.EXAMPLE.COM');
    await set('buyer-phone', 'abc');
    save().click();
    await settle();
    expect(page().querySelectorAll('[aria-invalid=true]')).toHaveLength(3);
    expect(document.activeElement).toBe(field('buyer-name'));
    expect(page().textContent).toContain('otra cuenta demo');
    expect(auth.currentUser()).toEqual(before);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    page().querySelector<HTMLButtonElement>('button[type=button]')!.click();
    await settle();
    expect(field('buyer-name')).toBeNull();
    await openScreen('edit');
    expect(field('buyer-name').value).toBe(before.name);
    expect(save()).toBeNull();
  });
  it('saves trimmed contact data for future purchases only', async () => {
    const issued = TestBed.inject(MockDatabase).snapshot().tickets;
    await choose('zelle');
    await openScreen('edit');
    await set('buyer-name', '  Ana Demo  ');
    await set('buyer-email', 'ana@example.com');
    await set('buyer-phone', '');
    save().click();
    await settle();
    expect(page().textContent).toContain('solo se aplicaron a esta sesión');
    expect(save()).toBeNull();
    const current = TestBed.inject(MockDatabase).snapshot();
    expect(current.users.find((u) => u.id === auth.currentUser().id)?.name).toBe('Ana Demo');
    expect(current.tickets).toEqual(issued);
    await harness.navigateByUrl('/checkout/event-caracas-music-fest');
    await settle();
    expect(field('buyer-name').value).toBe('Ana Demo');
    expect(field('buyer-phone').value).toBe('');
    expect(field('buyer-email').value).toBe('ana@example.com');
    expect(page().querySelector<HTMLInputElement>('input[name=payment]:checked')!.value).toBe(
      'zelle',
    );
  });
  it('keeps pending contact fields when another tab changes the payment preferences', async () => {
    await openScreen('edit');
    await set('buyer-name', 'Julieta Prueba');
    await set('buyer-email', 'julieta@example.com');
    await auth.saveBuyerProfile(() => ({
      ...auth.currentUser(),
      prefillContact: false,
      paymentMethod: 'card',
    }));
    await settle();
    expect(field('buyer-name').value).toBe('Julieta Prueba');
    expect(field('buyer-email').value).toBe('julieta@example.com');
    save().click();
    await settle();
    expect(auth.currentUser().purchasePreferences).toMatchObject({
      prefillContact: false,
      paymentMethod: 'card',
    });
    expect(auth.currentUser().name).toBe('Julieta Prueba');
  });

  it('keeps a local choice and compares each new edit with the latest saved value', async () => {
    await openScreen('edit');
    await set('buyer-name', 'Julieta Prueba');
    const preferences = { prefillContact: false, paymentMethod: 'card' } as const;
    await auth.saveBuyerProfile(() => ({
      ...auth.currentUser(),
      name: 'Otra Persona',
      ...preferences,
    }));
    await settle();
    expect(save().disabled).toBe(true);
    page().querySelector<HTMLButtonElement>('[role=alert] button')!.click();
    await settle();
    await auth.saveBuyerProfile(() => ({
      ...auth.currentUser(),
      email: 'cambio@example.com',
      ...preferences,
    }));
    await settle();
    expect(field('buyer-email').value).toBe('cambio@example.com');
    await set('buyer-email', 'julieta@example.com');
    expect(save().disabled).toBe(false);
    save().click();
    await settle();
    expect(auth.currentUser()).toMatchObject({
      name: 'Julieta Prueba',
      email: 'julieta@example.com',
      purchasePreferences: preferences,
    });
  });

  it('lets the buyer skip prefill and keep the preferred payment method', async () => {
    field('prefill').click();
    await settle();
    await choose('card');
    await harness.navigateByUrl('/checkout/event-caracas-music-fest');
    await settle();
    for (const name of ['buyer-name', 'buyer-email', 'buyer-phone'])
      expect(field(name).value).toBe('');
    expect(page().querySelector<HTMLInputElement>('input[name=payment]:checked')!.value).toBe(
      'card',
    );
    expect(field('reference')).toBeNull();
  });
  it('reports session-only changes if storage is unavailable', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    await openScreen('edit');
    await set('buyer-name', 'Otra Persona');
    save().click();
    await settle();
    expect(page().textContent).toContain('solo se aplicaron a esta sesión');
  });
  it('preserves the draft when leaving is cancelled', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await openScreen('edit');
    await set('buyer-name', 'Edición en curso');
    await harness.navigateByUrl('/checkout/event-caracas-music-fest');
    expect(confirm).toHaveBeenCalledOnce();
    expect(field('buyer-name').value).toBe('Edición en curso');
    confirm.mockReturnValue(true);
    await harness.navigateByUrl('/checkout/event-caracas-music-fest');
    await settle();
    expect(field('buyer-name').value).toBe(auth.currentUser().name);
  });
  it('opens with a summary and leaves tickets and favorites to the main navigation', () => {
    expect(page().querySelector('form, a[href="/my-tickets"], a[href="/favorites"]')).toBeNull();
    for (const target of [
      '/profile/edit',
      '/profile/payment',
      '/my-tickets?vista=compras',
      '/security',
      '/sell',
    ]) {
      expect(page().querySelector('a[href="' + target + '"]')).toBeTruthy();
    }
  });
  it('undoes one preference without changing the other or previous tickets', async () => {
    const issued = TestBed.inject(MockDatabase).snapshot().tickets;
    const undo = () => page().querySelector<HTMLButtonElement>('[role=status] button');
    field('prefill').click();
    await settle();
    expect(field('prefill').checked).toBe(false);
    undo()!.click();
    await settle();
    expect(field('prefill').checked).toBe(true);
    expect(undo()).toBeNull();
    field('prefill').click();
    await settle();
    await choose('zelle');
    expect(page().textContent).toContain('Zelle');
    undo()!.click();
    await settle();
    expect(page().textContent).toContain('Pago móvil');
    expect(field('prefill').checked).toBe(false);
    expect(TestBed.inject(MockDatabase).snapshot().tickets).toEqual(issued);
  });
  it('does not carry an undo action to another demo account', async () => {
    field('prefill').click();
    await settle();
    auth.switchUser('user-lucia');
    await settle();
    expect(page().querySelector('[role=status] button')).toBeNull();
    expect(field('prefill').checked).toBe(true);
  });
  it('keeps buyer actions off other profiles', async () => {
    auth.switchRole('organizer');
    await settle();
    expect(page().querySelector('form,a[href^="/my-tickets"]')).toBeNull();
    expect(page().querySelector('a[href="/organizer/dashboard"]')).toBeTruthy();
  });
});
