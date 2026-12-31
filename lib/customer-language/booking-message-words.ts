// ============================================
// The messages a booked traveller receives: reminders, confirmation,
// pickup, the day's details and status updates
// ============================================
// English is written where each message is built; this holds the other
// languages' wording (Spanish so far, addressing the traveller as "usted").
// A language not here gets the whole message in English.
// TO CHECK: es (drafted 2026-12-30; the owner reads it).

export type ReminderKind = 'upcoming' | 'due' | 'overdue' | 'second' | 'final' | 'generic'

export const ES_REMINDER = {
  subject: (kind: ReminderKind, invoice: string, days: number) => ({
    upcoming: `Próximo vencimiento: factura ${invoice}`,
    due: `Pago pendiente: factura ${invoice}`,
    overdue: `Pago vencido: factura ${invoice}`,
    second: `Segundo aviso: la factura ${invoice} está vencida`,
    final: `Aviso urgente: factura ${invoice}, vencida hace ${days} días`,
    generic: `Recordatorio de pago: factura ${invoice}`,
  })[kind],
  banner: (kind: ReminderKind, days: number) => {
    const late = `${days} día${days === 1 ? '' : 's'}`
    const ahead = `${Math.abs(days)} día${Math.abs(days) === 1 ? '' : 's'}`
    return {
      upcoming: `Su factura vence en ${ahead}.`,
      due: days === 0 ? 'El pago de su factura vence hoy.' : `Su factura vence en ${ahead}.`,
      overdue: `Su pago lleva ${late} de retraso. Le rogamos que lo realice lo antes posible.`,
      second: `Su pago lleva ${late} de retraso. Este es el segundo recordatorio.`,
      final: `Su pago lleva ${late} de retraso. Le rogamos que lo realice de inmediato.`,
      generic: 'Le recordamos que tiene una factura pendiente.',
    }[kind]
  },
  dear: (name: string) => `Estimado/a ${name}:`,
  regarding: 'Le escribimos en relación con la siguiente factura:',
  invoice: 'Factura:',
  invoiceNumber: 'N.º de factura:',
  invoiceDate: 'Fecha de la factura:',
  dueDate: 'Vencimiento:',
  onReceipt: 'a la recepción',
  totalAmount: 'Importe total:',
  balanceDue: 'Saldo pendiente:',
  pleaseArrange: 'Le rogamos que realice el pago lo antes posible. Si ya lo ha realizado, no tenga en cuenta este recordatorio.',
  pleaseArrangeShort: 'Le rogamos que realice el pago lo antes posible.',
  paymentInstructions: 'Instrucciones de pago',
  questions: 'Si tiene alguna pregunta sobre esta factura, no dude en escribirnos.',
  note: 'Este es un recordatorio de pago.',
  automatedNote: 'Este es un recordatorio de pago automático.',
}

export const ES_BOOKING = {
  dear: (name: string | null) => (name ? `Estimado/a ${name}:` : 'Estimado/a viajero/a:'),
  confirmed: 'Gracias: su reserva está confirmada.',
  requests: 'Sus peticiones:',
  welcome: 'Estamos deseando recibirle.',
  team: (company: string) => (company ? `El equipo de ${company}` : 'Su equipo de viajes'),
  heading: 'Confirmación de reserva',
  subject: (number: string, trip: string) => `Reserva confirmada: ${number}${trip ? ` · ${trip}` : ''}`,
}

export const ES_DAY = {
  hello: (first: string) => (first ? `Hola, ${first}:` : 'Hola:'),
  pickupIntro: (date: string, day: number | null | undefined, trip: string) =>
    `Estos son los datos de su recogida para el ${date}${day ? ` (día ${day}${trip ? ` de ${trip}` : ''})` : trip ? ` — ${trip}` : ''}:`,
  pickupTime: 'Hora de recogida',
  pickupPoint: 'Punto de recogida',
  toConfirm: 'por confirmar',
  atAirport: 'Le recibirá en el aeropuerto',
  yourGuide: 'Su guía',
  yourDriver: 'Su conductor',
  yourVehicle: 'Su vehículo',
  beReady: 'Le rogamos que esté preparado unos minutos antes. Si hay algún cambio, responda a este mensaje.',
  team: (company: string) => (company ? `El equipo de ${company}` : 'Su equipo de viajes'),
  detailsTomorrow: (date: string) => `Estos son los datos para mañana, ${date}:`,
  detailsFor: (date: string) => `Estos son los datos para el ${date}:`,
  pickup: 'Recogida',
  dropoff: 'Destino',
  car: 'Coche',
  driver: 'Conductor',
  guide: 'Guía',
  goodDay: '¡Que tenga un día estupendo!',
  subject: (date: string) => `Sus datos para el ${date}`,
  /** A line with no description is named by its kind. */
  kinds: {
    transport: 'Traslado', guide: 'Guía', restaurant: 'Comida', hotel: 'Hotel', cruise: 'Crucero',
    activity_provider: 'Actividad', airport_staff: 'Asistencia en el aeropuerto', hotel_staff: 'Asistencia en el hotel',
  } as Record<string, string>,
}

export const ES_STATUS = {
  dear: (name: string) => `Estimado/a ${name}:`,
  valuedClient: 'cliente',
  yourTrip: 'su viaje',
  note: 'Nota',
  body: {
    confirmed: (trip: string) => `¡Buenas noticias! Su reserva de *${trip}* está confirmada. 🎉\n\n¡Tenemos muchas ganas de recibirle! Su guía se pondrá en contacto con usted 24 horas antes del viaje con los datos de recogida.\n\nSi tiene alguna pregunta, escríbanos cuando quiera.`,
    cancelled: (trip: string) => `Su reserva de *${trip}* se ha cancelado según lo solicitado.`,
    rebook: 'Si quiere cambiar las fechas o reservar otro viaje, estamos a su disposición.',
    pending_payment: (trip: string) => `Su reserva de *${trip}* está confirmada. Solo falta el pago para dejarlo todo cerrado.\n\n💳 Le enviaremos los datos de pago; si los necesita de nuevo, responda a este mensaje.\n\nEn cuanto recibamos el pago, ¡todo listo! 🎯`,
    paid: (trip: string) => `¡Gracias! Hemos recibido su pago de *${trip}*. ✅\n\nTodo está confirmado. Su guía se pondrá en contacto con usted 24 horas antes del viaje.\n\n¡Prepárese para una gran aventura! ✨`,
    completed: (trip: string, company: string) => `¡Gracias por elegir ${company || 'nuestros servicios'} para su viaje *${trip}*! 🎉\n\nEsperamos que haya disfrutado de una experiencia increíble.\n\nNos encantaría conocer su opinión. Si le ha gustado el viaje, ¿nos deja una reseña?\n\n¡Esperamos volver a verle pronto! 🌟`,
  },
  bestRegards: 'Un cordial saludo',
  team: (company: string) => (company ? `El equipo de ${company}` : 'Su equipo de viajes'),
}
