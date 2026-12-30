// ============================================
// The small traveller pages: My trips, the traveller's own link, Stop
// ============================================
// Server only: a page passes what a form inside it needs, so no visitor
// downloads a language they do not read. English and Spanish; any other
// language reads the whole page in English. TO CHECK: es (drafted 2026-12-30,
// the owner reads it).

import type { ContractLanguage } from './contract-words'

const EN = {
  // The traveller's own link (/portal)
  portalName: 'Traveller portal',
  yourTrip: 'Your trip',
  confirmTitle: 'Confirm it’s you',
  confirmTraveller: 'Enter your family name and date of birth to open your details.',
  confirmBooking: 'Enter the booking number or the lead traveller’s family name.',
  travellerOne: '{n} traveller',
  travellerMany: '{n} travellers',

  // Stop writing to me (/stop)
  stopPage: 'Stop these emails',
  stopDone: 'Done',
  stopDoneText: '{company} will not write to you again about new trips.',
  stopAsk: 'Stop emails about new trips?',
  stopAskName: '{name}, stop emails about new trips?',
  stopText: '{company} will not write to you again with ideas for a new trip. Anything about a trip you book stays as it is.',
  stopButton: 'Yes, stop these emails',
  us: 'us',

  // My trips
  myTrips: 'My trips',
  title: 'Your trips with {company}',
  intro: 'See your coming trip, your quotes and your past journeys in one place.',
  datesToSet: 'Dates to be set',
  booking: 'Booking',
  bookingNumber: 'Booking {number}',
  youTravel: ' · you are travelling on this trip',
  stillToPay: 'Still to pay: {amount}',
  yourProposal: 'Your proposal',
  proposal: 'Proposal',
  proposalNumber: 'Proposal {number}',
  validUntil: ' · valid until {date}',
  signedInAs: 'Signed in as {who}',
  none: 'We have no trips under this address yet. If you booked with another email or number, sign out and use that one, or contact us.',
  now: 'On your trip now',
  upcoming: 'Coming up',
  proposals: 'Proposals for you',
  past: 'Past trips',
  questionsTitle: 'Questions about your trip?',
  questionsText: 'Write to us any time. The people who planned this trip will answer.',
}

const SIGN_IN_EN = {
  emailOrWhatsApp: 'Your email address or WhatsApp number',
  email: 'Your email address',
  placeholderBoth: 'you@example.com or +44 7700 900123',
  placeholderEmail: 'you@example.com',
  useTheOne: 'Use the one you gave us when you booked. We send you a 6-digit code, no password needed.',
  sending: 'Sending…',
  sendCode: 'Send me a code',
  theCode: 'The 6-digit code',
  signingIn: 'Signing in…',
  seeTrips: 'See my trips',
  another: 'Use another address',
  wrong: 'Something went wrong — please try again',
  signOut: 'Sign out',
}
export type TravellerPageWords = typeof EN
export type SignInWords = typeof SIGN_IN_EN

const ES: TravellerPageWords = {
  portalName: 'Portal del viajero',
  yourTrip: 'Su viaje',
  confirmTitle: 'Confirme que es usted',
  confirmTraveller: 'Introduzca su apellido y su fecha de nacimiento para abrir sus datos.',
  confirmBooking: 'Introduzca el número de reserva o el apellido del viajero principal.',
  travellerOne: '{n} viajero',
  travellerMany: '{n} viajeros',

  stopPage: 'Dejar de recibir estos correos',
  stopDone: 'Hecho',
  stopDoneText: '{company} no volverá a escribirle sobre nuevos viajes.',
  stopAsk: '¿Dejar de recibir correos sobre nuevos viajes?',
  stopAskName: '{name}, ¿desea dejar de recibir correos sobre nuevos viajes?',
  stopText: '{company} no volverá a escribirle con ideas para un nuevo viaje. Todo lo relativo a los viajes que reserve sigue igual.',
  stopButton: 'Sí, dejar de recibirlos',
  us: 'Nuestro equipo',

  myTrips: 'Mis viajes',
  title: 'Sus viajes con {company}',
  intro: 'Consulte su próximo viaje, sus presupuestos y sus viajes anteriores en un solo lugar.',
  datesToSet: 'Fechas por confirmar',
  booking: 'Reserva',
  bookingNumber: 'Reserva {number}',
  youTravel: ' · usted participa en este viaje',
  stillToPay: 'Pendiente de pago: {amount}',
  yourProposal: 'Su propuesta',
  proposal: 'Propuesta',
  proposalNumber: 'Propuesta {number}',
  validUntil: ' · válida hasta el {date}',
  signedInAs: 'Sesión iniciada como {who}',
  none: 'Todavía no tenemos viajes con esta dirección. Si reservó con otro correo o número, cierre la sesión y utilice ese, o contacte con nosotros.',
  now: 'Su viaje en curso',
  upcoming: 'Próximos viajes',
  proposals: 'Propuestas para usted',
  past: 'Viajes anteriores',
  questionsTitle: '¿Preguntas sobre su viaje?',
  questionsText: 'Escríbanos cuando quiera. Le responderán las personas que han planificado este viaje.',
}

const SIGN_IN_ES: SignInWords = {
  emailOrWhatsApp: 'Su correo electrónico o número de WhatsApp',
  email: 'Su correo electrónico',
  placeholderBoth: 'nombre@ejemplo.com o +34 600 000 000',
  placeholderEmail: 'nombre@ejemplo.com',
  useTheOne: 'Utilice el que nos dio al reservar. Le enviaremos un código de 6 cifras; no necesita contraseña.',
  sending: 'Enviando…',
  sendCode: 'Enviarme un código',
  theCode: 'El código de 6 cifras',
  signingIn: 'Entrando…',
  seeTrips: 'Ver mis viajes',
  another: 'Usar otra dirección',
  wrong: 'Algo ha fallado; inténtelo de nuevo',
  signOut: 'Cerrar sesión',
}

export const travellerPageWords = (language: ContractLanguage): TravellerPageWords => (language === 'es' ? ES : EN)
export const signInWords = (language: ContractLanguage): SignInWords => (language === 'es' ? SIGN_IN_ES : SIGN_IN_EN)

/** Nobody is known before they sign in, so My trips follows the browser: its first language we have. */
export function browserLanguage(acceptLanguage: string | null | undefined): ContractLanguage {
  const wanted = (acceptLanguage ?? '').split(',').map((part, i) => {
    const [tag, ...rest] = part.trim().toLowerCase().split(';')
    const q = rest.map(r => /^\s*q=([\d.]+)/.exec(r)?.[1]).find(Boolean)
    return { code: tag.split('-')[0], q: q === undefined ? 1 : Number(q), i }
  }).filter(x => x.q > 0).sort((a, b) => b.q - a.q || a.i - b.i)
  return wanted.find(x => x.code === 'es' || x.code === 'en')?.code === 'es' ? 'es' : 'en'
}

/** What the sign-in routes answer, by its English sentence. */
export const SIGN_IN_ANSWERS_ES: Record<string, string> = {
  'This page is not available': 'Esta página no está disponible',
  'Type your email address or WhatsApp number': 'Escriba su correo electrónico o número de WhatsApp',
  'That email address does not look right': 'Ese correo electrónico no parece correcto',
  'Type your number with the country code, for example +44 7700 900123': 'Escriba su número con el prefijo del país, por ejemplo +34 600 000 000',
  'Sign in with your email address for now.': 'Por ahora, entre con su correo electrónico.',
  'If we have your trips under this address, a code is on its way. It works for 10 minutes. No email? Check your spam folder.':
    'Si tenemos viajes con esta dirección, le hemos enviado un código. Es válido durante 10 minutos. ¿No le llega? Mire en la carpeta de correo no deseado.',
  'Could not send a code — please try again': 'No se ha podido enviar el código; inténtelo de nuevo',
  'Ask for a new code': 'Pida un código nuevo',
  'That code has expired — ask for a new one': 'Ese código ha caducado; pida uno nuevo',
  'Too many tries — ask for a new code': 'Demasiados intentos; pida un código nuevo',
  'Type the 6-digit code': 'Escriba el código de 6 cifras',
  'That code is not right': 'Ese código no es correcto',
  'Too many tries at once — wait a moment and try again': 'Demasiados intentos seguidos; espere un momento e inténtelo de nuevo',
  'Too many tries — please wait 15 minutes and try again': 'Demasiados intentos; espere 15 minutos e inténtelo de nuevo',
  'Could not sign you in — please try again': 'No se ha podido iniciar la sesión; inténtelo de nuevo',
}
export const signInAnswer = (text: string, language: ContractLanguage) => (language === 'es' ? SIGN_IN_ANSWERS_ES[text] ?? text : text)

/** The email with the code; the company's name and the code come in already escaped for the html. */
export function codeEmail(language: ContractLanguage, company: string, companyHtml: string, code: string) {
  const say = language === 'es'
    ? { subject: `Su código de acceso de ${company}: ${code}`, intro: `Su código para ver sus viajes con ${companyHtml} es`, note: 'Es válido durante 10 minutos. Si no lo ha pedido, puede ignorar este correo.' }
    : { subject: `Your ${company} sign-in code: ${code}`, intro: `Your code to see your trips with ${companyHtml} is`, note: 'It works for 10 minutes. If you did not ask for it, you can ignore this email.' }
  return {
    subject: say.subject,
    html: `<div style="font-family: -apple-system, Segoe UI, Roboto, sans-serif; font-size: 15px; color: #111827;">
<p>${say.intro}</p>
<p style="font-size: 28px; font-weight: 700; letter-spacing: 6px;">${code}</p>
<p>${say.note}</p></div>`,
  }
}
