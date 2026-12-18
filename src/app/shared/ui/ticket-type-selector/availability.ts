import { TicketType } from '../../../data-access/models';

export function ticketAvailability(
  type: Pick<TicketType, 'quantityTotal' | 'quantitySold' | 'status'>,
) {
  const remaining = Math.max(type.quantityTotal - type.quantitySold, 0);
  if (type.status === 'paused') return { limit: 0, label: 'Venta pausada' };
  if (type.status !== 'active' || !remaining) return { limit: 0, label: 'Agotadas' };
  return {
    limit: remaining,
    label: remaining === 1 ? 'Última entrada' : remaining + ' disponibles',
  };
}
