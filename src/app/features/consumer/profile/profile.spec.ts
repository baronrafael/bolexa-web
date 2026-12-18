import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MockAuth } from '../../../core/auth/mock-auth';
import { MockDatabase } from '../../../data-access/mock/mock-database';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { Profile } from './profile';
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
    control.dispatchEvent(new Event(name === 'payment' ? 'change' : 'input'));
    await settle();
  }
  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'profile',
            component: Profile,
            canDeactivate: [(profile: Profile) => profile.canLeave()],
          },
          { path: 'checkout/:eventId', component: CheckoutPage },
        ]),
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
    expect(save().disabled).toBe(true);
    await set('buyer-name', '   ');
    await set('buyer-email', 'SCANNER@BOLEXA.EXAMPLE.COM');
    await set('buyer-phone', 'abc');
    await set('payment', 'zelle');
    save().click();
    await settle();
    expect(page().querySelectorAll('[aria-invalid=true]')).toHaveLength(3);
    expect(document.activeElement).toBe(field('buyer-name'));
    expect(page().textContent).toContain('otra cuenta demo');
    expect(auth.currentUser()).toEqual(before);
    page().querySelector<HTMLButtonElement>('button[type=button]')!.click();
    await settle();
    expect(field('buyer-name').value).toBe(before.name);
    expect(field('payment').value).toBe('pago_movil');
    expect(save().disabled).toBe(true);
  });
  it('saves trimmed contact data for future purchases only', async () => {
    const issued = TestBed.inject(MockDatabase).snapshot().tickets;
    await set('buyer-name', '  Ana Demo  ');
    await set('buyer-email', 'ana@example.com');
    await set('buyer-phone', '');
    await set('payment', 'zelle');
    save().click();
    await settle();
    expect(page().textContent).toContain('Cambios guardados');
    expect(save().disabled).toBe(true);
    const reloaded = new MockDatabase().snapshot();
    expect(reloaded.users.find((u) => u.id === auth.currentUser().id)?.name).toBe('Ana Demo');
    expect(reloaded.tickets).toEqual(issued);
    await harness.navigateByUrl('/checkout/event-caracas-music-fest');
    await settle();
    expect(field('buyer-name').value).toBe('Ana Demo');
    expect(field('buyer-phone').value).toBe('');
    expect(field('buyer-email').value).toBe('ana@example.com');
    expect(page().querySelector<HTMLInputElement>('input[name=payment]:checked')!.value).toBe(
      'zelle',
    );
  });
  it('lets the buyer skip prefill and keep the preferred payment method', async () => {
    field('prefill').click();
    await set('payment', 'card');
    save().click();
    await settle();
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
    await set('buyer-name', 'Otra Persona');
    save().click();
    await settle();
    expect(page().textContent).toContain('solo se aplicaron a esta sesión');
  });
  it('preserves the draft when leaving is cancelled', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await set('buyer-name', 'Edición en curso');
    await harness.navigateByUrl('/checkout/event-caracas-music-fest');
    expect(confirm).toHaveBeenCalledOnce();
    expect(field('buyer-name').value).toBe('Edición en curso');
    confirm.mockReturnValue(true);
    await harness.navigateByUrl('/checkout/event-caracas-music-fest');
    await settle();
    expect(field('buyer-name').value).toBe(auth.currentUser().name);
  });
  it('keeps buyer actions off other profiles', async () => {
    auth.switchRole('organizer');
    await settle();
    expect(page().querySelector('form,a[href^="/my-tickets"]')).toBeNull();
    expect(page().querySelector('a[href="/organizer/dashboard"]')).toBeTruthy();
  });
});
