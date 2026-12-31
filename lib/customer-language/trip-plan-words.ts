// ============================================
// The fixed wording of a trip plan: its page, PDF, email and WhatsApp message
// ============================================
// Server only (what a button needs is passed to it), so no visitor downloads a
// language they do not read. The plan's own text (days, sights, its name) is
// translated and approved by the sender (lib/trip-plans/language.ts); this is
// everything around it. English and Spanish; any other language gets the
// whole plan in English. TO CHECK: es (drafted 2026-12-30, the owner reads it).

export type PlanLanguage = 'en' | 'es'
export const PLAN_LANGUAGES: PlanLanguage[] = ['en', 'es']
export const planLanguage = (v: unknown): PlanLanguage => (v === 'es' ? 'es' : 'en')

const s1 = (n: number) => (n === 1 ? '' : 's')

const EN = {
  locale: 'en-GB',
  weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  // Facts
  fOptions: 'Options', fLength: 'Length', fArrival: 'Arrival', fDates: 'Dates', fPlaces: 'Places', fTravellers: 'Travellers', fHotels: 'Hotels',
  days: (n: number | string) => `${n} day${n === 1 ? '' : 's'}`,
  or: ' or ', and: ' and ',
  dates: (a: string, b: string) => `${a} to ${b}`,
  adults: (n: number) => `${n} adult${s1(n)}`,
  children: (n: number) => `${n} child${n === 1 ? '' : 'ren'}`,
  noHotels: 'No hotels',
  trip: 'Trip',
  option: (letter: string) => `Option ${letter}`,
  // Messages
  hello: (name: string | null) => (name ? `Hello ${name},` : 'Hello,'),
  dear: (name: string | null) => (name ? `Dear ${name},` : 'Hello,'),
  hereOptions: (n: number, name: string) => `Here are ${n} options for your trip: ${name}.`,
  herePlan: (name: string) => `Here is the plan for your trip: ${name}.`,
  seeOptions: 'See them day by day, and tell us which one you prefer or what to change:',
  seePlan: 'See it day by day, and tell us if it works for you or what to change:',
  waPdfToo: 'The PDF is attached too.',
  waPdfOnly: 'The plan is in the PDF.',
  nextStep: "There is no price yet: we'll send it as soon as the plan suits you.",
  subject: (name: string, company: string) => `Your trip plan: ${name}${company ? ` — ${company}` : ''}`,
  emailButton: 'See your plan day by day',
  emailPage: "On the page you can tell us which plan works for you, or what you'd like to change.",
  emailPdfToo: 'The plan is also attached as a PDF.',
  emailPdfOnly: 'The plan is attached as a PDF.',
  regards: 'Kind regards,',
  // PDF
  pdfTitle: 'Trip plan',
  pdfOptions: (name: string | null, n: number) => `${name ? `Dear ${name}, here` : 'Here'} are ${n} ways of doing your trip, day by day. Tell us which one you prefer, or what you would like to change.`,
  pdfPlan: (name: string | null) => `${name ? `Dear ${name}, here` : 'Here'} is the plan for your trip, day by day. Tell us if it works for you, or what you would like to change.`,
  pdfNoPrice: 'There is no price yet: we will send it as soon as the plan suits you.',
  pdfDay: (n: number) => `DAY ${n}`,
  page: 'Page {n} of {total}',
  // Days
  freeDay: 'Free day',
  visits: 'Visits:', travel: 'Travel:', meals: 'Meals:', nightIn: 'Night in:',
  night: (city: string) => `Night in ${city}`,
  breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner',
  // Page
  tabTitle: 'Your trip plan',
  tabText: (company: string) => `Your trip plan, day by day${company ? `, from ${company}` : ''}.`,
  askText: (company: string, trip: string) => `Hello ${company}, about ${trip}: `,
  contact: 'Contact us',
  ledeOptions: (name: string | null, n: number) => `${name ? `${name}, here` : 'Here'} are ${n} ways of doing your trip, day by day. Tell us which one you prefer, or what you would like to change.`,
  ledePlan: (name: string | null) => `${name ? `${name}, here` : 'Here'} is the plan for your trip, day by day. Tell us if it works for you, or what you would like to change.`,
  plannedBy: (company: string) => `Planned for you by ${company}`,
  yourOptions: 'Your options',
  waysToDoIt: (n: number) => `${n} ways to do it`,
  dayByDay: 'Day by day',
  optionDayByDay: (letter: string) => `Option ${letter} · day by day`,
  yourJourney: 'Your journey',
  nextStepTitle: 'Next step',
  whichPlan: 'Which plan suits you?',
  doesItSuit: 'Does this plan suit you?',
  thanksAgreed: (name: string | null, plan: string | null) => `Thank you${name ? `, ${name}` : ''}: you told us ${plan ?? 'this plan'} works for you. We are preparing the price.`,
  thanksChanges: 'Thank you: we have your changes and will send you a new plan.',
  hereForYou: 'We are here for you',
  anyQuestion: (whatsApp: boolean) => `Any question about the plan, just write to us${whatsApp ? ' on WhatsApp' : ''}.`,
}
export type PlanWords = typeof EN

const ES: PlanWords = {
  locale: 'es-ES',
  weekdays: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
  months: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'],
  fOptions: 'Opciones', fLength: 'Duración', fArrival: 'Llegada', fDates: 'Fechas', fPlaces: 'Lugares', fTravellers: 'Viajeros', fHotels: 'Hoteles',
  days: n => `${n} día${n === 1 ? '' : 's'}`,
  or: ' o ', and: ' y ',
  dates: (a, b) => `del ${a} al ${b}`,
  adults: n => `${n} adulto${s1(n)}`,
  children: n => `${n} niño${s1(n)}`,
  noHotels: 'Sin hoteles',
  trip: 'Viaje',
  option: letter => `Opción ${letter}`,
  hello: name => (name ? `Hola, ${name}:` : 'Hola:'),
  dear: name => (name ? `Estimado/a ${name}:` : 'Hola:'),
  hereOptions: (n, name) => `Le presentamos ${n} opciones para su viaje: ${name}.`,
  herePlan: name => `Este es el plan de su viaje: ${name}.`,
  seeOptions: 'Véalas día a día y díganos cuál prefiere o qué cambiaría:',
  seePlan: 'Véalo día a día y díganos si le parece bien o qué cambiaría:',
  waPdfToo: 'También le adjuntamos el PDF.',
  waPdfOnly: 'El plan está en el PDF.',
  nextStep: 'Todavía no hay precio: se lo enviaremos en cuanto el plan sea de su agrado.',
  subject: (name, company) => `El plan de su viaje: ${name}${company ? ` — ${company}` : ''}`,
  emailButton: 'Ver el plan día a día',
  emailPage: 'En la página puede decirnos qué plan le parece bien o qué le gustaría cambiar.',
  emailPdfToo: 'También le adjuntamos el plan en PDF.',
  emailPdfOnly: 'Le adjuntamos el plan en PDF.',
  regards: 'Atentamente,',
  pdfTitle: 'Plan de viaje',
  pdfOptions: (name, n) => `${name ? `Estimado/a ${name}: le` : 'Le'} presentamos ${n} maneras de hacer su viaje, día a día. Díganos cuál prefiere o qué le gustaría cambiar.`,
  pdfPlan: name => `${name ? `Estimado/a ${name}: este` : 'Este'} es el plan de su viaje, día a día. Díganos si le parece bien o qué le gustaría cambiar.`,
  pdfNoPrice: 'Todavía no hay precio: se lo enviaremos en cuanto el plan sea de su agrado.',
  pdfDay: n => `DÍA ${n}`,
  page: 'Página {n} de {total}',
  freeDay: 'Día libre',
  visits: 'Visitas:', travel: 'Desplazamiento:', meals: 'Comidas:', nightIn: 'Noche en:',
  night: city => `Noche en ${city}`,
  breakfast: 'desayuno', lunch: 'almuerzo', dinner: 'cena',
  tabTitle: 'El plan de su viaje',
  tabText: company => `El plan de su viaje, día a día${company ? `, de ${company}` : ''}.`,
  askText: (company, trip) => `Hola, ${company}. Sobre ${trip}: `,
  contact: 'Contacto',
  ledeOptions: (name, n) => `${name ? `${name}, le` : 'Le'} presentamos ${n} maneras de hacer su viaje, día a día. Díganos cuál prefiere o qué le gustaría cambiar.`,
  ledePlan: name => `${name ? `${name}, este` : 'Este'} es el plan de su viaje, día a día. Díganos si le parece bien o qué le gustaría cambiar.`,
  plannedBy: company => `Preparado para usted por ${company}`,
  yourOptions: 'Sus opciones',
  waysToDoIt: n => `${n} maneras de hacerlo`,
  dayByDay: 'Día a día',
  optionDayByDay: letter => `Opción ${letter} · día a día`,
  yourJourney: 'Su viaje',
  nextStepTitle: 'Siguiente paso',
  whichPlan: '¿Qué plan le parece mejor?',
  doesItSuit: '¿Le parece bien este plan?',
  thanksAgreed: (name, plan) => `Gracias${name ? `, ${name}` : ''}: nos ha dicho que ${plan ?? 'este plan'} le parece bien. Estamos preparando el precio.`,
  thanksChanges: 'Gracias: hemos recibido sus cambios y le enviaremos un nuevo plan.',
  hereForYou: 'Estamos a su disposición',
  anyQuestion: whatsApp => `Para cualquier pregunta sobre el plan, escríbanos${whatsApp ? ' por WhatsApp' : ''}.`,
}

/** The customer's answer: passed to the buttons as plain text. */
const ANSWER_EN = {
  works: 'This works for us', choose: 'Choose a plan', changes: "I'd like changes", ask: 'Ask us a question', pdf: 'Download PDF',
  whichWorks: 'Which plan works for you?', thisWorks: 'This plan works for us', whatChange: 'What would you like to change?',
  agreedText: 'We will prepare the price for this plan and send it to you. Nothing is booked yet.',
  changesText: 'Tell us in your own words: days, places, pace, hotels, anything. We will send you a new plan.',
  yourName: 'Your name', addOptional: 'Anything to add? (optional)', whatToChange: 'What to change',
  sending: 'Sending…', send: 'Send', cancel: 'Cancel', wrong: 'Something went wrong. Please try again.',
}
export type PlanAnswerWords = typeof ANSWER_EN
const ANSWER_ES: PlanAnswerWords = {
  works: 'Nos parece bien', choose: 'Elegir un plan', changes: 'Me gustaría hacer cambios', ask: 'Hacer una pregunta', pdf: 'Descargar PDF',
  whichWorks: '¿Qué plan le parece bien?', thisWorks: 'Este plan nos parece bien', whatChange: '¿Qué le gustaría cambiar?',
  agreedText: 'Prepararemos el precio de este plan y se lo enviaremos. Todavía no hay nada reservado.',
  changesText: 'Díganoslo con sus palabras: días, lugares, ritmo, hoteles, lo que sea. Le enviaremos un nuevo plan.',
  yourName: 'Su nombre', addOptional: '¿Algo que añadir? (opcional)', whatToChange: 'Qué cambiar',
  sending: 'Enviando…', send: 'Enviar', cancel: 'Cancelar', wrong: 'Algo ha fallado. Inténtelo de nuevo.',
}

/** What the answer route says back, by its English sentence. */
export const PLAN_ANSWER_ERRORS_ES: Record<string, string> = {
  'Tell us what you would like to change.': 'Díganos qué le gustaría cambiar.',
  'Choose one of the options.': 'Elija una de las opciones.',
  'Choose the option that works for you.': 'Elija la opción que le parezca bien.',
  'Your answer could not be saved. Please try again.': 'No se ha podido guardar su respuesta. Inténtelo de nuevo.',
}

export const planWords = (language: PlanLanguage | undefined): PlanWords => (language === 'es' ? ES : EN)
export const planAnswerWords = (language: PlanLanguage | undefined): PlanAnswerWords => (language === 'es' ? ANSWER_ES : ANSWER_EN)
export const planAnswerError = (text: string, language: PlanLanguage | undefined) => (language === 'es' ? PLAN_ANSWER_ERRORS_ES[text] ?? text : text)

/** "Sun 14 Mar 2027" / "dom 14 mar 2027": written by hand, the same on every server. */
export function planDate(iso: string | null, w: PlanWords): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return ''
  const d = new Date(`${iso}T00:00:00Z`)
  return `${w.weekdays[d.getUTCDay()]} ${d.getUTCDate()} ${w.months[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}
/** "Option B: Hotels and train", or "Option B". */
export const planOptionName = (o: { label: string }, i: number, w: PlanWords) => {
  const name = w.option(String.fromCharCode(65 + i))
  return o.label ? `${name}: ${o.label}` : name
}
