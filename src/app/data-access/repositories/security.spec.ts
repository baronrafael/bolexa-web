import { TestBed } from '@angular/core/testing';
import { MockAuth } from '../../core/auth/mock-auth';
import { MockDatabase } from '../mock/mock-database';
import { reportedDomain, noteError } from '../incident-rules';
import { Notifications } from './notifications';
import { ResaleRepository } from './resale';
import { ScannerRepository } from './scanner-repository';
import { Security } from './security';
import { Transfers } from './transfers';

describe('Local security center', () => {
  const id = 'ticket-1001',
    owner = 'user-andrea',
    buyer = 'user-lucia';
  const report = {
    kind: 'site',
    domain: 'https://BOLEXA.netlify.app.ejemplo.test/venta?private=SECRET#hash',
    source: 'message',
    exposure: 'money',
  } as const;
  let db: MockDatabase,
    auth: MockAuth,
    security: Security,
    transfers: Transfers,
    market: ResaleRepository;
  const ticket = () => db.state().tickets.find((t) => t.id === id)!;
  const history = () => security.history().find((row) => row.id === id);
  const reviewTicket = async () => {
    const caseId = await security.open({
      kind: 'ticket',
      ticketId: id,
      description: 'Compartí una captura del QR',
    });
    await security.update(caseId, 1, { kind: 'review' });
    return caseId;
  };
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    db = TestBed.inject(MockDatabase);
    auth = TestBed.inject(MockAuth);
    auth.switchUser(owner);
    security = TestBed.inject(Security);
    transfers = TestBed.inject(Transfers);
    market = TestBed.inject(ResaleRepository);
  });

  it('normalizes only hostnames and rejects pasted credentials and unsupported addresses', () => {
    expect(reportedDomain(' Ejemplo.COM./x?query=1 ')).toBe('ejemplo.com');
    expect(reportedDomain('https://niño.example')).toBe('xn--nio-8ma.example');
    for (const value of [
      'file:///ejemplo.test',
      'javascript:alert(1)',
      'https://u:p@ejemplo.test',
      'ftp://example.test',
      'ejemplo',
      'ejemplo..test',
      '-ejemplo.test',
      'bad host.test',
      'https://',
      'https:///example.test',
    ]) {
      expect(reportedDomain(value), value).toBe('');
    }
    for (const value of [
      '1234',
      'BLX-xxxxxxxx',
      'Mi pin: 1234',
      '4111 1111 1111 1111',
      'https://ejemplo.test',
      'ejemplo.test/ruta?codigo=algo',
      'nombre@correo.test',
      'x'.repeat(501),
    ]) {
      expect(noteError(value), value).toBeTruthy();
    }
  });

  it('saves only the reported domain, prevents duplicate open cases and isolates notices by profile', async () => {
    const notices = TestBed.inject(Notifications);
    const caseId = await security.open(report);
    expect(security.cases()[0].subject).toEqual({
      ...report,
      domain: 'bolexa.netlify.app.ejemplo.test',
    });
    expect(JSON.stringify(db.state().incidents)).not.toMatch(/SECRET|venta\?|#hash/);
    expect(notices.items().some((n) => n.link.includes(caseId))).toBe(true);
    await expect(
      security.open({ ...report, domain: 'bolexa.netlify.app.ejemplo.test/otra' }),
    ).rejects.toThrow(/denuncia abierta/);
    auth.switchUser(buyer);
    expect(security.cases()).toEqual([]);
    expect(notices.items().some((n) => n.link.includes(caseId))).toBe(false);
    await expect(security.update(caseId, 1, { kind: 'review' })).rejects.toThrow();
    await security.open(report);
    auth.switchUser('user-carlos-entrada');
    await expect(security.open(report)).rejects.toThrow();
    expect(security.cases()).toEqual([]);
    expect(security.history()).toEqual([]);
  });

  it('enforces transitions, revision checks and the original timeline on reopening', async () => {
    const caseId = await security.open(report);
    await expect(
      security.update(caseId, 1, { kind: 'resolved', outcome: 'secured' }),
    ).rejects.toThrow();
    await security.update(caseId, 1, { kind: 'review' });
    await expect(
      security.update(caseId, 1, { kind: 'note', text: 'Llegó otro mensaje' }),
    ).rejects.toThrow(/cambió/);
    await expect(security.update(caseId, 2, { kind: 'note', text: 'BLX-1234' })).rejects.toThrow();
    await security.update(caseId, 2, { kind: 'note', text: ' Hablé con mi banco ' });
    await security.update(caseId, 3, { kind: 'resolved', outcome: 'reported' });
    await expect(
      security.update(caseId, 4, { kind: 'note', text: 'No estaba resuelto' }),
    ).rejects.toThrow();
    await security.update(caseId, 4, { kind: 'reopened' });
    const issue = security.cases()[0];
    expect(issue.status).toBe('open');
    expect(issue.steps.map((s) => s.kind)).toEqual([
      'opened',
      'review',
      'note',
      'resolved',
      'reopened',
    ]);
    expect(issue.steps[2]).toMatchObject({ text: 'Hablé con mi banco' });
    await security.update(caseId, 5, { kind: 'review' });
    await security.update(caseId, 6, { kind: 'resolved', outcome: 'reported' });
    await security.open(report);
    await expect(security.update(caseId, 7, { kind: 'reopened' })).rejects.toThrow(
      /denuncia abierta/,
    );
  });

  it('validates order and ticket references against the active profile', async () => {
    const claim = {
      kind: 'payment',
      orderId: ticket().orderId,
      description: 'Mi compra no aparece',
    } as const;
    await security.open(claim);
    auth.switchUser(buyer);
    await expect(security.open(claim)).rejects.toThrow(/compra/);
    await expect(reviewTicket()).rejects.toThrow(/entrada/);
    expect(history()).toBeUndefined();
    expect(security.cases()).toEqual([]);
  });

  it('changes the QR in the same update as the recovery step, without a change of owner', async () => {
    const scanner = TestBed.inject(ScannerRepository);
    const { qrCode, eventId } = ticket();
    const caseId = await reviewTicket();
    await security.update(caseId, 2, { kind: 'renewed' });
    const current = ticket().qrCode;
    expect(security.cases()[0].steps.at(-1)?.kind).toBe('renewed');
    expect((await scanner.validateTicket(eventId, qrCode)).status).toBe('invalid_ticket');
    expect((await scanner.validateTicket(eventId, current)).status).toBe('accepted');
    expect(history()?.movements).toHaveLength(1);
    await expect(security.update(caseId, 2, { kind: 'renewed' })).rejects.toThrow();
    expect(ticket().qrCode).toBe(current);
    auth.switchUser('user-carlos-entrada');
    await scanner.checkIn(eventId, current, 'user-carlos-entrada');
    auth.switchUser(owner);
    await expect(security.update(caseId, 3, { kind: 'renewed' })).rejects.toThrow();
  });

  it('blocks renewal during invitations and after handover, without revealing the new code or contacts', async () => {
    const caseId = await reviewTicket();
    await transfers.invite(id, buyer);
    await expect(security.update(caseId, 2, { kind: 'renewed' })).rejects.toThrow();
    expect(history()?.movements).toHaveLength(1);
    auth.switchUser(buyer);
    await transfers.respond(id, ticket().invitation!.id, 'accept');
    expect(history()?.movements.at(-1)?.label).toBe('Aceptaste una invitación');
    const { qrCode, holderEmail } = ticket();
    auth.switchUser(owner);
    expect(security.renewable(id)).toBe(false);
    await expect(security.update(caseId, 2, { kind: 'renewed' })).rejects.toThrow();
    expect(ticket().qrCode).toBe(qrCode);
    expect(history()?.current).toBe(false);
    expect(history()?.movements.at(-1)?.label).toBe('Transferiste la entrada');
    expect(JSON.stringify(history())).not.toContain(qrCode);
    expect(JSON.stringify(history())).not.toContain(holderEmail);
    expect(security.cases()[0].steps).toHaveLength(2);
  });

  it('records only completed sales, with the amount paid and the role of each participant', async () => {
    const caseId = await reviewTicket();
    const offer = await market.publish(id);
    await expect(security.update(caseId, 2, { kind: 'renewed' })).rejects.toThrow();
    auth.switchUser(buyer);
    await expect(market.simulatePurchase(offer, 'declined')).rejects.toThrow();
    expect(history()).toBeUndefined();
    await market.simulatePurchase(offer, 'approved');
    expect(history()?.movements.at(-1)).toMatchObject({
      label: 'Compraste en reventa',
      sale: { amount: 35, currency: 'USD' },
    });
    auth.switchUser(owner);
    expect(history()?.movements.at(-1)).toMatchObject({
      label: 'Vendiste la entrada',
      sale: { amount: 35, currency: 'USD' },
    });
    expect(history()?.movements).toHaveLength(2);
    await expect(security.update(caseId, 2, { kind: 'renewed' })).rejects.toThrow();
  });

  it('hides prior sale details from a later recipient and subsequent transfers from the seller', async () => {
    const guest = 'user-guest';
    db.update((state) => {
      state.users.push({
        ...state.users.find((user) => user.id === buyer)!,
        id: guest,
        name: 'Invitado',
        email: 'guest@example.test',
      });
    });
    const offer = await market.publish(id);
    auth.switchUser(buyer);
    await market.simulatePurchase(offer, 'approved');
    await transfers.invite(id, guest);
    auth.switchUser(guest);
    await transfers.respond(id, ticket().invitation!.id, 'accept');
    const movements = history()!.movements;
    expect(movements.map((movement) => movement.label)).toEqual([
      'Entrada emitida',
      'Cambio de titular anterior',
      'Aceptaste una invitación',
    ]);
    expect(movements.some((movement) => movement.sale)).toBe(false);
    auth.switchUser(owner);
    expect(history()?.movements.map((movement) => movement.label)).toEqual([
      'Recibiste la entrada original',
      'Vendiste la entrada',
    ]);
    auth.switchUser(buyer);
    expect(history()?.movements.at(-1)?.label).toBe('Transferiste la entrada');
  });

  it('flags older handovers as incomplete instead of inventing a transfer or a resale', () => {
    db.update((state) => {
      state.tickets.find((t) => t.id === id)!.userId = buyer;
    });
    auth.switchUser(buyer);
    expect(history()?.partial).toBe(true);
    expect(history()?.movements.map((m) => m.label)).toEqual(['Entrada emitida']);
  });
});
