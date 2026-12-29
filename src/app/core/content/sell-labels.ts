export const sellLabels = {
  title: 'Vende entradas para tu próximo evento',
  description:
    'Publica tu evento, organiza la venta por zonas y controla el acceso con códigos QR.',
  actions: {
    createEvent: 'Crear evento',
    dashboard: 'Ver panel de ventas',
    exploreEvents: 'Explorar eventos',
  },
  demo: 'Vas a usar el perfil de organizador de la demo. Los cambios se guardan en este navegador y los pagos son simulados.',
  paymentsTitle: 'Métodos de pago de la demo',
  stepsTitle: 'Del anuncio al día del evento',
  steps: [
    {
      title: 'Publica en la cartelera',
      description:
        'Añade una portada, indica el lugar y la fecha, y revisa la vista previa antes de publicar.',
    },
    {
      title: 'Configura tus entradas',
      description:
        'Define zonas, precios y cupos. Consulta las ventas y revisa los pagos pendientes desde el panel.',
    },
    {
      title: 'Recibe a tus asistentes',
      description:
        'Escanea el QR o busca al titular por nombre. Confirma cada ingreso y consulta cuántas personas faltan.',
    },
  ],
} as const;
