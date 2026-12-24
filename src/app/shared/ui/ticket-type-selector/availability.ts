import { availableQuantity } from '../../../data-access/event-availability';
import { TicketType } from '../../../data-access/models';

export function ticketAvailability(
  type: Pick<TicketType, 'quantityTotal' | 'quantitySold' | 'status'>,
) {
  const remaining = availableQuantity(type);
  if (type.status === 'paused') return { limit: 0, label: 'Venta pausada' };
  if (!remaining) return { limit: 0, label: 'Agotadas' };
  return {
    limit: remaining,
    label: remaining === 1 ? 'Última entrada' : remaining + ' disponibles',
  };
}
