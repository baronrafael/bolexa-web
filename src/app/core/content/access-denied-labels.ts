export const accessDeniedLabels = {
  code: '403',
  title: 'No tienes acceso a esta sección',
  descriptions: {
    public: 'La vista pública solo permite consultar los eventos disponibles.',
    consumer: 'Cambia al rol de comprador para comprar o ver tus entradas.',
    organizer: 'Cambia al rol de organizador para gestionar tus eventos.',
    scanner: 'El escáner es solo para personal de entrada autorizado en el evento.',
    admin: 'Esta sección es solo para administradores de la plataforma.',
    fallback: 'Tu cuenta actual no tiene permiso para ver esta página.',
  },
  actions: {
    home: 'Volver al inicio',
    switchRole: 'Cambiar de rol',
    events: 'Ver eventos',
    myTickets: 'Ir a mis entradas',
    sell: 'Quiero vender eventos',
  },
} as const;
