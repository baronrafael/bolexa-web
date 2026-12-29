export const actionFeedback = {
  eventCreated: {
    title: 'Evento creado',
    message: 'Ya puedes configurar las entradas del evento.',
  },
  eventUpdated: {
    title: 'Evento actualizado',
    message: 'Guardamos los cambios del evento.',
  },
  ticketTypeCreated: {
    title: 'Tipo de entrada creado',
    message: 'El inventario del evento fue actualizado correctamente.',
  },
  ticketTypeUpdated: {
    title: 'Tipo de entrada actualizado',
    message: 'Guardamos los cambios de la entrada.',
  },
  csvExported: {
    title: 'CSV exportado',
    message: 'La lista filtrada de asistentes fue descargada como archivo CSV.',
  },
  checkInCompleted: {
    title: 'Ingreso confirmado',
    message: 'Registramos el ingreso y actualizamos la asistencia.',
  },
  saveFailed: {
    title: 'No pudimos guardar',
    message: 'Revisa los datos y vuelve a intentarlo.',
  },
  exportFailed: {
    title: 'No pudimos exportar',
    message: 'Reintenta la descarga o reduce los filtros antes de exportar.',
  },
  operationFailed: {
    title: 'No se completó la operación',
  },
  openTicketTypes: 'Configurar entradas',
} as const;
