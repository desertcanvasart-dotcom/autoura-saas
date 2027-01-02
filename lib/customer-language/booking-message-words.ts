// ============================================
// The messages a booked traveller receives: reminders, confirmation,
// pickup, the day's details and status updates
// ============================================
// English is written where each message is built; this holds the other
// languages' wording: Spanish ("usted") and French ("vous").
// A language not here gets the whole message in English.
// TO CHECK: es (drafted 2026-12-30) and fr (2027-01-02); the owner reads them.

import type { ContractLanguage } from './contract-words'

export type ReminderKind = 'upcoming' | 'due' | 'overdue' | 'second' | 'final' | 'generic'

const ES_REMINDER = {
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

const ES_BOOKING = {
  dear: (name: string | null) => (name ? `Estimado/a ${name}:` : 'Estimado/a viajero/a:'),
  confirmed: 'Gracias: su reserva está confirmada.',
  requests: 'Sus peticiones:',
  welcome: 'Estamos deseando recibirle.',
  team: (company: string) => (company ? `El equipo de ${company}` : 'Su equipo de viajes'),
  heading: 'Confirmación de reserva',
  subject: (number: string, trip: string) => `Reserva confirmada: ${number}${trip ? ` · ${trip}` : ''}`,
}

const ES_DAY = {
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

const ES_STATUS = {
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

const many = (n: number, one: string, other: string) => `${n} ${n < 2 ? one : other}`

const FR_REMINDER: typeof ES_REMINDER = {
  subject: (kind, invoice, days) => ({
    upcoming: `Échéance prochaine : facture ${invoice}`,
    due: `Paiement à effectuer : facture ${invoice}`,
    overdue: `Paiement en retard : facture ${invoice}`,
    second: `Deuxième rappel : la facture ${invoice} est en retard`,
    final: `Rappel urgent : facture ${invoice}, en retard de ${many(days, 'jour', 'jours')}`,
    generic: `Rappel de paiement : facture ${invoice}`,
  })[kind],
  banner: (kind, days) => {
    const late = many(days, 'jour', 'jours')
    const ahead = many(Math.abs(days), 'jour', 'jours')
    return {
      upcoming: `Votre facture arrive à échéance dans ${ahead}.`,
      due: days === 0 ? 'Votre facture arrive à échéance aujourd’hui.' : `Votre facture arrive à échéance dans ${ahead}.`,
      overdue: `Votre paiement a ${late} de retard. Merci de l’effectuer dès que possible.`,
      second: `Votre paiement a ${late} de retard. Ceci est notre deuxième rappel.`,
      final: `Votre paiement a ${late} de retard. Merci de l’effectuer sans attendre.`,
      generic: 'Nous vous rappelons qu’une facture reste à régler.',
    }[kind]
  },
  dear: name => `Bonjour ${name},`,
  regarding: 'Nous vous écrivons au sujet de la facture suivante :',
  invoice: 'Facture :',
  invoiceNumber: 'N° de facture :',
  invoiceDate: 'Date de la facture :',
  dueDate: 'Échéance :',
  onReceipt: 'à réception',
  totalAmount: 'Montant total :',
  balanceDue: 'Solde à régler :',
  pleaseArrange: 'Merci d’effectuer le paiement dès que possible. Si vous l’avez déjà fait, ne tenez pas compte de ce rappel.',
  pleaseArrangeShort: 'Merci d’effectuer le paiement dès que possible.',
  paymentInstructions: 'Instructions de paiement',
  questions: 'Pour toute question sur cette facture, n’hésitez pas à nous écrire.',
  note: 'Ceci est un rappel de paiement.',
  automatedNote: 'Ceci est un rappel de paiement automatique.',
}

const FR_BOOKING: typeof ES_BOOKING = {
  dear: name => (name ? `Bonjour ${name},` : 'Bonjour,'),
  confirmed: 'Merci : votre réservation est confirmée.',
  requests: 'Vos demandes :',
  welcome: 'Nous avons hâte de vous accueillir.',
  team: company => (company ? `L’équipe ${company}` : 'Votre équipe de voyage'),
  heading: 'Confirmation de réservation',
  subject: (number, trip) => `Réservation confirmée : ${number}${trip ? ` · ${trip}` : ''}`,
}

const FR_DAY: typeof ES_DAY = {
  hello: first => (first ? `Bonjour ${first},` : 'Bonjour,'),
  pickupIntro: (date, day, trip) =>
    `Voici les informations de votre prise en charge du ${date}${day ? ` (jour ${day}${trip ? `, ${trip}` : ''})` : trip ? ` — ${trip}` : ''} :`,
  pickupTime: 'Heure de prise en charge',
  pickupPoint: 'Lieu de prise en charge',
  toConfirm: 'à confirmer',
  atAirport: 'Vous accueille à l’aéroport',
  yourGuide: 'Votre guide',
  yourDriver: 'Votre chauffeur',
  yourVehicle: 'Votre véhicule',
  beReady: 'Merci d’être prêts quelques minutes en avance. En cas de changement, répondez à ce message.',
  team: company => (company ? `L’équipe ${company}` : 'Votre équipe de voyage'),
  detailsTomorrow: date => `Voici les informations pour demain, ${date} :`,
  detailsFor: date => `Voici les informations pour le ${date} :`,
  pickup: 'Prise en charge',
  dropoff: 'Destination',
  car: 'Voiture',
  driver: 'Chauffeur',
  guide: 'Guide',
  goodDay: 'Très belle journée !',
  subject: date => `Vos informations pour le ${date}`,
  kinds: {
    transport: 'Transfert', guide: 'Guide', restaurant: 'Repas', hotel: 'Hôtel', cruise: 'Croisière',
    activity_provider: 'Activité', airport_staff: 'Assistance à l’aéroport', hotel_staff: 'Assistance à l’hôtel',
  },
}

const FR_STATUS: typeof ES_STATUS = {
  dear: name => `Bonjour ${name},`,
  valuedClient: 'cher client',
  yourTrip: 'votre voyage',
  note: 'Remarque',
  body: {
    confirmed: trip => `Bonne nouvelle ! Votre réservation pour *${trip}* est confirmée. 🎉\n\nNous avons hâte de vous accueillir ! Votre guide vous contactera 24 heures avant le voyage avec les informations de prise en charge.\n\nPour toute question, écrivez-nous quand vous voulez.`,
    cancelled: trip => `Votre réservation pour *${trip}* a été annulée, comme vous l’avez demandé.`,
    rebook: 'Si vous souhaitez changer les dates ou réserver un autre voyage, nous sommes à votre disposition.',
    pending_payment: trip => `Votre réservation pour *${trip}* est confirmée. Il ne manque que le paiement pour tout finaliser.\n\n💳 Nous vous enverrons les informations de paiement ; si vous en avez de nouveau besoin, répondez à ce message.\n\nDès réception du paiement, tout sera prêt ! 🎯`,
    paid: trip => `Merci ! Nous avons bien reçu votre paiement pour *${trip}*. ✅\n\nTout est confirmé. Votre guide vous contactera 24 heures avant le voyage.\n\nPréparez-vous à une belle aventure ! ✨`,
    completed: (trip, company) => `Merci d’avoir choisi ${company || 'nos services'} pour votre voyage *${trip}* ! 🎉\n\nNous espérons que vous avez vécu une expérience inoubliable.\n\nVotre avis nous intéresse. Si le voyage vous a plu, pourriez-vous nous laisser un commentaire ?\n\nAu plaisir de vous revoir bientôt ! 🌟`,
  },
  bestRegards: 'Bien cordialement',
  team: company => (company ? `L’équipe ${company}` : 'Votre équipe de voyage'),
}

const WORDS = {
  es: { reminder: ES_REMINDER, booking: ES_BOOKING, day: ES_DAY, status: ES_STATUS },
  fr: { reminder: FR_REMINDER, booking: FR_BOOKING, day: FR_DAY, status: FR_STATUS },
}

/** The messages' wording in the traveller's language; null for English, which is written where each message is built. */
export const bookingMessageWords = (language: ContractLanguage | undefined) => (!language || language === 'en' ? null : WORDS[language])

/** What stands between a label and its value: French leaves a space before the colon. */
export const labelColon = (language: ContractLanguage | undefined) => (language === 'fr' ? ' : ' : ': ')
