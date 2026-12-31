import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { By } from '@angular/platform-browser';
import { MockAuth } from '../../core/auth/mock-auth';
import { OrganizerRepository } from '../../data-access/repositories/organizer-repository';
import { MockDatabase } from '../../data-access/mock/mock-database';
import { CsvExport, encodeCsv } from './components/csv-export';
import { Orders } from './orders/orders';
import { Attendees } from './attendees/attendees';
import { Reports } from './reports/reports';

describe('Organizer operations', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: ':eventId/orders', component: Orders },
          { path: ':eventId/attendees', component: Attendees },
          { path: ':eventId/reports', component: Reports },
        ]),
      ],
    });
    TestBed.inject(MockAuth).switchRole('organizer');
  });
  async function open(path: string) {
    const harness = await RouterTestingHarness.create('/event-caracas-music-fest/' + path);
    const page = harness.routeNativeElement!;
    await vi.waitFor(
      () => {
        harness.detectChanges();
        expect(page.querySelector('app-csv-export')).toBeTruthy();
      },
      { timeout: 3000 },
    );
    const rows = () =>
      (
        harness.routeDebugElement!.query(By.directive(CsvExport)).componentInstance as CsvExport
      ).rows();
    function set(selector: string, value: string) {
      const input = page.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
      harness.detectChanges();
    }
    return { page, rows, set, harness };
  }
  it.each(['orders', 'attendees'])(
    'minimizes personal and ticket data in the %s CSV',
    async (path) => {
      const { rows } = await open(path);
      expect(rows().length).toBeGreaterThan(1);
      const csv = encodeCsv(rows());
      expect(csv).not.toMatch(
        /Andrea|Lucía|@|PM-483920|BLX-|ticket-10|order-10|holder_name|holder_email|Comprador|Correo|Referencia|T\d\d:\d\d/,
      );
      expect(rows()[0]).toContain('Estado');
    },
  );
  it.each(['orders', 'attendees'])(
    'matches linked order IDs exactly in %s, retaining partial text search',
    async (path) => {
      const { rows, set } = await open(path + '?order=order-100');
      expect(rows()).toHaveLength(1);
      set('input[type=search]', 'order-10');
      expect(rows().length).toBeGreaterThan(1);
    },
  );
  it('allows a retry after an unavailable event without showing empty sales', async () => {
    const repository = TestBed.inject(OrganizerRepository);
    const read = vi
      .spyOn(repository, 'listEventOrders')
      .mockRejectedValueOnce(new Error('Offline'));
    const harness = await RouterTestingHarness.create('/event-caracas-music-fest/reports');
    const page = harness.routeNativeElement!;
    await vi.waitFor(
      () => {
        harness.detectChanges();
        expect(page.querySelector('app-error-state button')).toBeTruthy();
      },
      { timeout: 3000 },
    );
    expect(page.querySelector('.totals')).toBeNull();
    page.querySelector<HTMLButtonElement>('app-error-state button')!.click();
    await vi.waitFor(
      () => {
        harness.detectChanges();
        expect(page.querySelector('.totals')).toBeTruthy();
      },
      { timeout: 3000 },
    );
    expect(read).toHaveBeenCalledTimes(2);
  });
  it('escapes quotes, line breaks and spreadsheet formulas', () => {
    expect(encodeCsv([['a"b', 'x\ny', '  =1+1', -2]])).toBe(`\uFEFF"a""b","x\ny","'  =1+1","-2"`);
  });
  it('exports only matching ticket holders and excludes admission codes', async () => {
    const { rows, set, page } = await open('attendees');
    expect(rows()).toHaveLength(4);
    set('select[aria-label="Estado de entrada"]', 'used');
    expect(rows()).toHaveLength(2);
    expect(rows()[1].slice(0, 2)).toEqual(['VIP', 'used']);
    expect(encodeCsv(rows())).not.toContain('BLX-');
    set('select[aria-label="Tipo de entrada"]', 'tt-cmf-general');
    expect(page.querySelector<HTMLButtonElement>('app-csv-export button')!.disabled).toBe(true);
  });
  it('keeps payments pending until the reviewer confirms', async () => {
    const db = TestBed.inject(MockDatabase);
    db.update((state) => {
      state.orders.push({
        ...state.orders[0],
        id: 'pending-test',
        status: 'manual_review',
        paymentReference: 'REF-5522',
      });
    });
    const { page, harness } = await open('orders?status=manual_review');
    const dialog = page.querySelector('dialog')!;
    const show = vi.fn(),
      close = vi.fn();
    dialog.showModal = show;
    dialog.close = close;
    const button = (text: string) =>
      Array.from(page.querySelectorAll('button')).find((btn) => btn.textContent.trim() === text)!;
    button('Aprobar pago').click();
    harness.detectChanges();
    expect(show).toHaveBeenCalledOnce();
    expect(dialog.textContent).toContain('REF-5522');
    button('Volver').click();
    expect(close).toHaveBeenCalledOnce();
    expect(db.state().orders.find((order) => order.id === 'pending-test')?.status).toBe(
      'manual_review',
    );
    button('Rechazar').click();
    harness.detectChanges();
    button('Confirmar rechazo').click();
    await vi.waitFor(
      () =>
        expect(db.state().orders.find((order) => order.id === 'pending-test')?.status).toBe(
          'cancelled',
        ),
      { timeout: 2500 },
    );
  });
  it('combines payment references with method filters', async () => {
    const { rows, set } = await open('orders');
    set('input[type=search]', 'pm-483920');
    expect(rows()).toHaveLength(2);
    expect(rows()[1]).toContain('Pago móvil');
    set('label:last-child select', 'zelle');
    expect(rows()).toHaveLength(1);
  });
  it('limits revenue and attendance to the same Venezuelan calendar day', async () => {
    TestBed.inject(MockDatabase).update((db) => {
      db.orders[0].createdAt = '2026-06-16T03:59:59Z';
      db.orders[1].createdAt = '2026-06-16T04:00:00Z';
    });
    const { rows, set, page } = await open('reports');
    expect(page.querySelectorAll('app-bar-chart')).toHaveLength(4);
    expect(page.querySelector('app-bar-chart dd')?.textContent).toContain('USD');
    set('input[type=date]', '2026-06-15');
    set('label:nth-of-type(2) input', '2026-06-15');
    expect(rows()[1].slice(5)).toEqual([2, '70.00', 0, 2]);
    expect(rows()[2].slice(5)).toEqual([0, '0.00', 0, 0]);
    set('input[type=date]', '2026-06-16');
    expect(page.querySelector('[role=alert]')).toBeTruthy();
    expect(page.querySelector('app-csv-export')).toBeNull();
  });
});
