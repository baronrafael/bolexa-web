import { TestBed } from '@angular/core/testing';
import { calculateOrderTotals } from '../../../data-access/pricing/checkout-pricing';
import { OrderSummary, type OrderSummaryItem } from './order-summary';

describe('OrderSummary', () => {
  const general: OrderSummaryItem = {
    label: 'General',
    quantity: 2,
    unitPrice: 20,
    currency: 'USD',
  };

  function render(items: OrderSummaryItem[], totals = calculateOrderTotals(items)) {
    const fixture = TestBed.createComponent(OrderSummary);
    fixture.componentRef.setInput('items', items);
    fixture.componentRef.setInput('totals', totals);
    fixture.detectChanges();
    const summary: HTMLElement = fixture.nativeElement;
    const text = (selector: string) =>
      summary.querySelector(selector)!.textContent.replace(/\s+/g, ' ').trim();
    return { row: text('ul'), total: text('.grand-total'), summary: text('section') };
  }

  it('quotes the event price for every tier and includes the fee once', () => {
    const result = render([
      general,
      { ...general, quantity: 1, unitPrice: 35, label: 'Platea · E2' },
    ]);
    expect(result.row).toContain('USD 21,60 por entrada');
    expect(result.row).toContain('USD 43,20');
    expect(result.row).toContain('Platea · E2');
    expect(result.row).toContain('USD 37,80');
    expect(result.summary).toContain('Servicio incluido');
    expect(result.summary).toContain('USD 6,00');
    expect(result.total).toContain('USD 81,00');
  });

  it('avoids showing three rounded prices when service rounds once per order', () => {
    const result = render([{ ...general, currency: 'VES', unitPrice: 11.07, quantity: 3 }]);
    expect(result.row).toContain('11,07 por entrada');
    expect(result.summary).toContain('Precios sin servicio');
    expect(result.summary).not.toContain('11,96');
    expect(result.total).toContain('35,87');
  });

  it('does not recalculate an older receipt using the current fee', () => {
    const result = render([general], { subtotal: 40, fees: 2, total: 42, currency: 'USD' });
    expect(result.row).toContain('USD 20,00 por entrada');
    expect(result.summary).not.toContain('8 %');
    expect(result.summary).not.toContain('21,60');
    expect(result.total).toContain('USD 42,00');
  });
});
