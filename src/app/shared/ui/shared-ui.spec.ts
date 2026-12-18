import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { createInitialMockDatabase } from '../../data-access/mock/mock-data';
import { SearchInput } from './search-input/search-input';
import { EventCard } from './event-card/event-card';
import { ActionFeedback } from './action-feedback/action-feedback';
import { LoadingState } from './loading-state/loading-state';
import { TextField } from '../form-fields/text-field';

describe('Shared UI', () => {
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
  it('shows the lowest available price including cents and skips exhausted types', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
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
    expect(fixture.nativeElement.querySelector('strong').textContent).toContain('79,25');
  });
});
