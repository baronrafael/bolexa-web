import { availableQuantity } from '../../../data-access/event-availability';
import { TicketType } from '../../../data-access/models';

export function ticketAvailability(
  type: Pick<TicketType, 'quantityTotal' | 'quantitySold' | 'status'>,
  held = 0,
) {
  const available = availableQuantity(type);
  if (type.status === 'paused') return { limit: 0, label: 'Venta pausada' };
  if (!available) return { limit: 0, label: 'Agotadas' };
  const remaining = available - held;
  if (remaining <= 0) return { limit: 0, label: 'Todas las butacas están reservadas' };
  return {
    limit: remaining,
    label: remaining === 1 ? 'Última entrada' : remaining + ' disponibles',
  };
}
