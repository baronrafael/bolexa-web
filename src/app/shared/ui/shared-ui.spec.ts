import { FavoriteButton } from './favorite-button/favorite-button';
import { StatusBadge } from './status-badge/status-badge';
import { EmptyState } from './empty-state/empty-state';
import { ErrorState } from './error-state/error-state';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { createInitialMockDatabase } from '../../data-access/mock/mock-data';
import { SearchInput } from './search-input/search-input';
import { EventCard } from './event-card/event-card';
import { ActionFeedback } from './action-feedback/action-feedback';
import { LoadingState } from './loading-state/loading-state';
import { TextField } from '../form-fields/text-field';

describe('Shared UI', () => {
  it('leaves favorite state to the parent and hides the control when unavailable', async () => {
    const fixture = TestBed.createComponent(FavoriteButton);
    const toggle = vi.fn();
    fixture.componentInstance.toggleRequested.subscribe(toggle);
    fixture.componentRef.setInput('title', 'Caracas Music Fest');
    fixture.componentRef.setInput('saved', false);
    await fixture.whenStable();
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    button.click();
    await fixture.whenStable();
    expect(toggle).toHaveBeenCalledOnce();
    expect(button.getAttribute('aria-pressed')).toBe('false');
    fixture.componentRef.setInput('saved', true);
    await fixture.whenStable();
    expect(button.getAttribute('aria-pressed')).toBe('true');
    fixture.componentRef.setInput('saved', null);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });
  it('distinguishes pending and paid orders with text and decorative icons', () => {
    const fixture = TestBed.createComponent(StatusBadge);
    const page: HTMLElement = fixture.nativeElement;
    fixture.componentRef.setInput('status', 'pending');
    fixture.detectChanges();
    const icon = () =>
      page.querySelector('app-state-icon[aria-hidden="true"] path')!.getAttribute('d');
    const clock = icon();
    const pending = page.textContent;
    fixture.componentRef.setInput('status', 'paid');
    fixture.detectChanges();
    expect(icon()).not.toBe(clock);
    expect(page.textContent).not.toEqual(pending);
  });
  it('keeps a contextual empty state free of unrelated search text', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(EmptyState);
    fixture.componentRef.setInput('title', 'Sin entradas activas');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Sin resultados');
    fixture.componentRef.setInput('eyebrow', 'Mis entradas');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Mis entradas');
    expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain(
      'Sin entradas activas',
    );
    fixture.componentRef.setInput('page', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain(
      'Sin entradas activas',
    );
    expect(fixture.nativeElement.querySelector('h2')).toBeNull();
  });
  it('offers an accessible retry from the error message', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(ErrorState);
    fixture.componentRef.setInput('page', true);
    fixture.componentRef.setInput('actionLabel', 'Mis entradas');
    fixture.componentRef.setInput('actionLink', '/my-tickets');
    fixture.componentRef.setInput('title', 'No se pudo cargar');
    fixture.componentRef.setInput('description', 'Comprueba la conexión');
    const retry = vi.fn();
    fixture.componentInstance.retry.subscribe(retry);
    fixture.detectChanges();
    const alert = fixture.nativeElement.querySelector('[role=alert]');
    expect(alert.querySelector('h1')?.textContent).toContain('No se pudo cargar');
    expect(alert.querySelector('a')?.getAttribute('href')).toBe('/my-tickets');
    alert.querySelector('button.btn-primary').click();
    expect(retry).toHaveBeenCalledOnce();
  });
  it('returns focus to search after clearing its value', () => {
    const fixture = TestBed.createComponent(SearchInput);
    fixture.componentRef.setInput('value', 'Caracas');
    const change = vi.fn();
    fixture.componentInstance.queryChange.subscribe(change);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button').click();
    expect(change).toHaveBeenCalledWith('');
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('input'));
  });
  it('announces errors immediately and success politely', () => {
    const fixture = TestBed.createComponent(ActionFeedback);
    fixture.componentRef.setInput('title', 'Resultado');
    fixture.componentRef.setInput('message', 'Estado actualizado');
    for (const [tone, role] of [
      ['error', 'alert'],
      ['success', 'status'],
    ]) {
      fixture.componentRef.setInput('tone', tone);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('section').getAttribute('role')).toBe(role);
    }
  });
  it('hides loading placeholders from screen readers', () => {
    const fixture = TestBed.createComponent(LoadingState);
    fixture.componentRef.setInput('cards', true);
    fixture.componentRef.setInput('rows', 2);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelectorAll('[role="status"] [aria-hidden="true"] .panel'),
    ).toHaveLength(2);
  });
  it('associates invalid fields with the error description', () => {
    const fixture = TestBed.createComponent(TextField);
    for (const [key, value] of Object.entries({
      label: 'Correo',
      value: '',
      invalid: true,
      describedBy: 'correo-error',
    }))
      fixture.componentRef.setInput(key, value);
    fixture.detectChanges();
    const field = fixture.nativeElement.querySelector('input');
    expect(field.getAttribute('aria-describedby')).toBe('correo-error');
    expect(field.getAttribute('aria-invalid')).toBe('true');
  });
  it('shows the lowest available price including cents and skips exhausted types', async () => {
    await TestBed.configureTestingModule({
      imports: [EventCard],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(EventCard);
    const { events, venues, organizers, ticketTypes } = createInitialMockDatabase();
    const [first, second] = ticketTypes;
    fixture.componentRef.setInput('eventDetail', {
      event: events[0],
      venue: venues[0],
      organizer: organizers[0],
      ticketTypes: [
        { ...first, quantitySold: first.quantityTotal },
        { ...second, price: 79.25 },
      ],
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('strong').textContent).toContain('85,59');
  });
});
