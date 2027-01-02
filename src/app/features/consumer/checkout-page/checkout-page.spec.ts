import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { MockAuth } from '../../../core/auth/mock-auth';
import { Currency, EventDetail, Order } from '../../../data-access/models';
import { CheckoutRepository } from '../../../data-access/repositories/checkout-repository';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { CheckoutPage } from './checkout-page';

describe('CheckoutPage validation', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [CheckoutPage],
      providers: [
        provideRouter([]),
        {
          provide: EventsRepository,
          useValue: {
            getEventById: vi.fn().mockResolvedValue(eventDetail()),
          },
        },
        {
          provide: CheckoutRepository,
          useValue: {
            previous: vi.fn(),
            persisted: () => true,
            placeOrder: vi.fn().mockResolvedValue({ ...order('order-paid'), status: 'paid' }),
          },
        },
        {
          provide: ActivatedRouteStub,
          useFactory: () => activatedRouteStub(),
        },
        {
          provide: ActivatedRoute,
          useExisting: ActivatedRouteStub,
        },
      ],
    }).compileComponents();

    TestBed.inject(MockAuth).switchRole('consumer');
  });

  it('loads the editor on demand and updates the shared total and service fee', async () => {
    const { fixture } = await setupCheckout();
    const page: HTMLElement = fixture.nativeElement;
    const preview = () => page.querySelector('app-order-summary')!.textContent;
    expect(preview()).toContain('10,80');
    expect(preview()).toContain('0,80');
    expect(page.querySelector('app-ticket-options')).toBeNull();
    page.querySelector<HTMLElement>('.booking summary')!.click();
    await vi.waitFor(
      () => {
        fixture.detectChanges();
        expect(page.querySelector('button[aria-label="Agregar entrada General"]')).toBeTruthy();
      },
      { timeout: 3000 },
    );
    page.querySelector<HTMLButtonElement>('button[aria-label="Agregar entrada General"]')!.click();
    await fixture.whenStable();
    expect(preview()).toContain('21,60');
    expect(preview()).toContain('1,60');
    expect(page.querySelector('button[type=submit]')!.textContent).toContain('21,60');
  });
  it('retries a failed read without creating an order or initiating payment', async () => {
    const read = vi.mocked(TestBed.inject(EventsRepository).getEventById);
    read.mockRejectedValueOnce(new Error('offline'));
    const { fixture, checkoutRepository } = await setupCheckout();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('[role="alert"] h1')?.textContent).toContain('cargar la compra');
    page.querySelector<HTMLButtonElement>('app-error-state button')!.click();
    await fixture.whenStable();
    expect(read).toHaveBeenCalledTimes(2);
    expect(page.querySelector('app-error-state')).toBeNull();
    expect(page.querySelector('form')).toBeTruthy();
    expect(page.querySelector('app-order-summary')).toBeTruthy();
    expect(checkoutRepository.placeOrder).not.toHaveBeenCalled();
  });

  it('blocks submission when buyer email is invalid', async () => {
    const { fixture, checkoutRepository } = await setupCheckout();
    const emailInput = fixture.nativeElement.querySelector(
      'input[type="email"]',
    ) as HTMLInputElement;

    emailInput.value = 'invalid-email';
    emailInput.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    clickButton(fixture, 'Completar mis datos');
    await fixture.whenStable();

    expect(checkoutRepository.placeOrder).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Ingresa un correo válido.');
  });

  it('focuses the first invalid input and clears errors after correction', async () => {
    const { fixture, checkoutRepository } = await setupCheckout();
    const phone = fixture.nativeElement.querySelector('input[type=tel]') as HTMLInputElement;
    phone.value = 'abc';
    phone.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    clickButton(fixture, 'Completar mis datos');
    await fixture.whenStable();
    expect(document.activeElement).toBe(phone);
    expect(checkoutRepository.placeOrder).not.toHaveBeenCalled();
    phone.value = '';
    phone.dispatchEvent(new Event('input'));
    clickButton(fixture, 'Usar referencia');
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[aria-invalid=true], [role=alert]')).toBeNull();
  });
  it('resets references between methods and prevents duplicate requests', async () => {
    const { fixture, checkoutRepository } = await setupCheckout();
    clickButton(fixture, 'Usar referencia');
    await fixture.whenStable();
    fixture.nativeElement.querySelector('input[value=zelle]').click();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('input[name=reference]').value).toBe('');
    clickButton(fixture, 'Usar referencia');
    await fixture.whenStable();
    clickButton(fixture, 'Enviar a revisión');
    clickButton(fixture, 'Enviar a revisión');
    await fixture.whenStable();
    expect(checkoutRepository.placeOrder).toHaveBeenCalledTimes(1);
    expect(checkoutRepository.placeOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentMethod: 'zelle',
        paymentReference: expect.stringMatching(/^DEMO-[A-F0-9]{8}$/),
        result: 'manual_review',
      }),
    );
  });
  it.each(['manual', 'card'])('does not submit an earlier reference for %s', async (method) => {
    const { fixture, checkoutRepository } = await setupCheckout();
    clickButton(fixture, 'Usar referencia');
    await fixture.whenStable();
    fixture.nativeElement.querySelector('input[value=' + method + ']').click();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('input[name=reference]')).toBeNull();
    clickButton(fixture, 'Simular pago aprobado');
    await fixture.whenStable();
    expect(checkoutRepository.placeOrder).toHaveBeenCalledTimes(1);
    expect(checkoutRepository.placeOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentMethod: method,
        paymentReference: undefined,
        quote: expect.objectContaining({ total: 10.8, currency: 'USD' }),
      }),
    );
  });

  it('keeps the receipt available when the router cannot load it, without exposing the exception', async () => {
    const { fixture, checkoutRepository, router } = await setupCheckout();
    vi.mocked(router.navigate).mockRejectedValueOnce(
      new Error('Failed to fetch dynamically imported module'),
    );
    clickButton(fixture, 'Usar referencia');
    await fixture.whenStable();
    clickButton(fixture, 'Simular pago aprobado');
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('form')).toBeNull();
    expect(page.textContent).toContain('Compra confirmada');
    expect(page.textContent).not.toContain('Failed to fetch');
    expect(
      page.querySelector('a[href="/checkout/event-test/confirmation/order-paid"]'),
    ).toBeTruthy();
    expect(checkoutRepository.placeOrder).toHaveBeenCalledTimes(1);
  });
  it.each(['Pago manual', 'Tarjeta'])(
    'does not require payment reference for %s',
    async (paymentLabel) => {
      const { fixture, checkoutRepository, router } = await setupCheckout();

      const option = Array.from(
        fixture.nativeElement.querySelectorAll('label') as NodeListOf<HTMLLabelElement>,
      ).find((label) => label.textContent.trim() === paymentLabel);
      option!.click();
      await fixture.whenStable();
      clickButton(fixture, 'Simular pago aprobado');
      await fixture.whenStable();

      expect(checkoutRepository.placeOrder).toHaveBeenCalledTimes(1);
      expect(checkoutRepository.placeOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          paymentMethod: paymentLabel === 'Pago manual' ? 'manual' : 'card',
          paymentReference: undefined,
        }),
      );
      expect(router.navigate).toHaveBeenCalledWith([
        '/checkout',
        'event-test',
        'confirmation',
        'order-paid',
      ]);
    },
  );
});

class ActivatedRouteStub {
  readonly paramMap = of(convertToParamMap({ eventId: 'event-test' }));
  readonly queryParamMap = of(convertToParamMap({}));
}

function activatedRouteStub(): ActivatedRouteStub {
  return new ActivatedRouteStub();
}

async function setupCheckout(): Promise<{
  fixture: ComponentFixture<CheckoutPage>;
  checkoutRepository: CheckoutRepositorySpy;
  router: Router;
}> {
  const fixture = TestBed.createComponent(CheckoutPage);
  const router = TestBed.inject(Router);
  const checkoutRepository = TestBed.inject(CheckoutRepository) as unknown as CheckoutRepositorySpy;

  vi.spyOn(router, 'navigate').mockResolvedValue(true);
  await fixture.whenStable();

  return { fixture, checkoutRepository, router };
}

interface CheckoutRepositorySpy {
  placeOrder: ReturnType<typeof vi.fn>;
}

function clickButton(fixture: ComponentFixture<CheckoutPage>, text: string): void {
  const buttons = Array.from(
    fixture.nativeElement.querySelectorAll('button'),
  ) as HTMLButtonElement[];
  const button = buttons.find((candidate) => candidate.textContent?.includes(text));

  expect(button).toBeTruthy();
  button!.click();
}

function eventDetail(): EventDetail {
  return {
    event: {
      id: 'event-test',
      organizerId: 'organizer-test',
      venueId: 'venue-test',
      title: 'Test Event',
      slug: 'test-event',
      description: 'Demo event',
      category: 'concert',
      startsAt: new Date(Date.now() + 86400000).toISOString(),
      status: 'published',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    organizer: {
      id: 'organizer-test',
      name: 'Organizer',
      slug: 'organizer',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    venue: {
      id: 'venue-test',
      name: 'Venue',
      address: 'Main St',
      city: 'Caracas',
      country: 'VE',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    ticketTypes: [
      {
        id: 'ticket-general',
        eventId: 'event-test',
        name: 'General',
        price: 10,
        currency: 'USD',
        quantityTotal: 20,
        quantitySold: 0,
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
  };
}

function order(id = 'order-test', currency: Currency = 'USD'): Order {
  return {
    id,
    userId: 'user-andrea',
    eventId: 'event-test',
    status: 'pending',
    subtotal: 10,
    fees: 0.8,
    total: 10.8,
    currency,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
