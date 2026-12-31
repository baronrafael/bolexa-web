import type { EventCategory, UserRole } from '../../data-access/models';

export const appLabels = {
  brand: {
    name: 'Bolexa',
    demoDomain: 'bolexa.netlify.app',
    homeAriaLabel: 'Inicio de Bolexa',
  },
  navigation: {
    primaryAriaLabel: 'Principal',
    actions: {
      sellEvent: 'Vende tu evento',
      createEvent: 'Crear evento',
      viewMarketplace: 'Explorar eventos',
    },
  },
  auth: {
    areaSwitcherPrefix: 'Área',
    roleLabels: {
      consumer: 'Comprador',
      organizer: 'Organizador',
      scanner: 'Escáner',
      admin: 'Admin',
    } satisfies Record<UserRole, string>,
  },
  checkout: {
    backToEvent: 'Volver al evento',
    title: 'Completa tu compra',
    description: 'Compra de prueba sin cargos reales. Usa datos ficticios.',
    temporary:
      'Este navegador no permite guardar la compra. Si recargas o cierras la página, perderás la orden y las entradas de la demo.',
    buyerInfo: 'Tus datos',
    payment: 'Método de pago',
    fields: {
      name: 'Nombre completo',
      email: 'Correo electrónico',
      phone: 'Teléfono',
      reference: 'Referencia de pago',
    },
    placeholders: {
      name: 'Andrea Pérez',
      email: 'andrea@example.com',
      phone: '+58 414-000-0000',
    },
    validation: {
      nameRequired: 'Ingresa el nombre del titular.',
      emailRequired: 'Ingresa el correo del titular.',
      emailInvalid: 'Ingresa un correo válido.',
      referenceRequired: 'Ingresa una referencia de prueba.',
      fixFields: 'Revisa los campos marcados antes de continuar.',
    },
    paymentMethods: {
      pago_movil: 'Pago móvil',
      zelle: 'Zelle',
      binance: 'Binance/USDT',
      bank_transfer: 'Transferencia bancaria',
      manual: 'Pago manual',
      card: 'Tarjeta',
    },
    methodDescriptions: {
      pago_movil: 'Usa una referencia ficticia de pago móvil.',
      zelle: 'Escribe un identificador ficticio de Zelle.',
      binance: 'Usa un identificador de transacción ficticio.',
      bank_transfer: 'Usa una referencia bancaria ficticia.',
      manual: 'Puedes simular la aprobación o enviar la orden a revisión sin referencia.',
      card: 'La tarjeta es simulada. No necesitas ingresar datos bancarios.',
    },
    steps: {
      contact: 'Completar mis datos',
      payment: 'Continuar al pago',
      reference: 'Ingresar referencia',
      approve: 'Simular pago aprobado',
      selection: 'Listo',
    },
    manualReviewCta: 'Enviar a revisión manual',
    processing: 'Procesando orden...',
    noTicketsSelected: 'Elige al menos una entrada para continuar.',
    unavailable: 'No quedan entradas disponibles.',
    notFoundTitle: 'Compra no disponible',
    notFoundDescription: 'No encontramos el evento para esta compra.',
    errorTitle: 'No pudimos procesar la orden',
    loadingTitle: 'Preparando tu compra',
  },
  myTickets: {
    title: 'Mis entradas',
    eventFallback: 'Evento no disponible',
    errorTitle: 'No pudimos cargar tus entradas',
    errorDescription: 'Vuelve a intentarlo para consultar tus entradas y compras.',
    loadingTitle: 'Cargando tus entradas',
  },
  notFound: {
    title: 'Página no encontrada',
    description: 'Revisa el enlace o vuelve al inicio para explorar los eventos.',
    cta: 'Volver al inicio',
  },
  shared: {
    emptyState: {
      eyebrow: 'Sin resultados',
      title: 'No hay información para mostrar',
      description: 'Los datos aparecerán aquí cuando estén disponibles.',
      actionLabel: 'Volver al inicio',
    },
    loadingState: {
      title: 'Cargando información',
    },
    searchInput: {
      label: 'Buscar',
      placeholder: 'Buscar eventos, asistentes u órdenes',
      clear: 'Limpiar',
    },
    eventCard: {
      from: 'Desde',
      available: 'disponibles',
      soldOut: 'Agotado',
      categories: {
        concert: 'Concierto',
        sports: 'Deportes',
        running: 'Running',
        theater: 'Teatro',
        conference: 'Conferencia',
        party: 'Fiesta',
        festival: 'Festival',
        other: 'Otro',
      } satisfies Record<EventCategory, string>,
    },
    ticketTypeSelector: {
      quantity: 'Cantidad',
      decrement: 'Quitar entrada',
      increment: 'Agregar entrada',
    },
    orderSummary: {
      title: 'Resumen de compra',
      empty: 'Aún no has elegido entradas.',
      subtotal: 'Subtotal',
      fees: 'Servicio Bolexa',
      total: 'Total',
    },
  },
} as const;
