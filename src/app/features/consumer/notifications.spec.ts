import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MockDatabase } from '../../data-access/mock/mock-database';
import { MockAuth } from '../../core/auth/mock-auth';
import { Notifications } from '../../data-access/repositories/notifications';
import { Transfers } from '../../data-access/repositories/transfers';
import { NotificationCenter } from './notifications';
import { notifyEventChanges } from '../../data-access/event-updates';

describe('Buyer notices', () => {
  let inbox: Notifications, db: MockDatabase, auth: MockAuth;
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    db = TestBed.inject(MockDatabase);
    inbox = TestBed.inject(Notifications);
    auth = TestBed.inject(MockAuth);
  });
  it('filters the list and persists individual and bulk reads', async () => {
    const fixture = TestBed.createComponent(NotificationCenter);
    const page: HTMLElement = fixture.nativeElement;
    const click = async (label: string) => {
      Array.from(page.querySelectorAll('button'))
        .find((b) => b.textContent?.includes(label))!
        .click();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    fixture.detectChanges();
    await click('Sin leer');
    await click('Marcar como leída');
    expect(page.querySelectorAll('article')).toHaveLength(1);
    await click('Marcar todas');
    expect(page.textContent).toContain('Estás al día');
    expect(TestBed.inject(MockDatabase).state().readNotices?.['user-andrea']).toHaveLength(2);
    await click('Ver todas');
    expect(page.querySelectorAll('article')).toHaveLength(2);
  });
  it('keeps payment changes private and makes a new status unread', async () => {
    await inbox.markRead();
    db.update((s) => {
      s.orders[0].status = 'refunded';
    });
    expect(inbox.unread()).toBe(1);
    expect(inbox.items().find((i) => !i.read)?.title).toBe('Pago reembolsado');
    auth.switchUser('user-lucia');
    expect(inbox.items()).toEqual([]);
    auth.switchUser('user-andrea');
    expect(inbox.unread()).toBe(1);
  });
  it('replaces pending invitations with a response only for the sender', async () => {
    const transfers = TestBed.inject(Transfers);
    await inbox.markRead();
    await transfers.invite('ticket-1001', 'user-lucia');
    auth.switchUser('user-lucia');
    expect(inbox.items().map((n) => n.action)).toEqual(['Responder']);
    await inbox.markRead();
    await transfers.respond('ticket-1001', transfers.incoming()[0].invite, 'accept');
    expect(inbox.items()).toEqual([]);
    auth.switchUser('user-andrea');
    expect(
      inbox
        .items()
        .filter((n) => !n.read)
        .map((n) => n.title),
    ).toEqual(['Invitación aceptada']);
  });
  it('sends one change per holder, ignoring unrelated edits', async () => {
    await inbox.markRead();
    db.update((state) => {
      const event = state.events.find((e) => e.id === 'event-caracas-music-fest')!;
      notifyEventChanges(state, event, {
        ...event,
        description: 'Nueva descripción',
        endsAt: event.endsAt?.replace('.000Z', 'Z'),
      });
      notifyEventChanges(state, event, { ...event, startsAt: '2099-01-03T23:00:00Z' });
    });
    expect(inbox.unread()).toBe(1);
    expect(inbox.items().find((n) => !n.read)?.message).toContain('Nuevo inicio');
    auth.switchUser('user-lucia');
    expect(inbox.unread()).toBe(0);
  });
});
