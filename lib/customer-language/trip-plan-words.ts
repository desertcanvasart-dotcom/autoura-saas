// ============================================
// The fixed wording of a trip plan: its page, PDF, email and WhatsApp message
// ============================================
// Server only (what a button needs is passed to it), so no visitor downloads a
// language they do not read. The plan's own text (days, sights, its name) is
// translated and approved by the sender (lib/trip-plans/language.ts); this is
// everything around it. English, Spanish, French and Japanese; any other
// language gets the whole plan in English. TO CHECK: es (drafted 2026-12-30),
// fr and ja (2027-01-02); the owner reads them.

export type PlanLanguage = 'en' | 'es' | 'fr' | 'ja'
export const PLAN_LANGUAGES: PlanLanguage[] = ['en', 'es', 'fr', 'ja']
export const planLanguage = (v: unknown): PlanLanguage => PLAN_LANGUAGES.find(l => l === v) ?? 'en'

const s1 = (n: number) => (n === 1 ? '' : 's')

const EN = {
  locale: 'en-GB',
  weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  /** Between the items of a list. */
  comma: ', ',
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
  comma: ', ',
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

// A city as French writes "in" before it: "au Caire", "aux Baléares", "à Louxor".
const inCity = (city: string) => (city.startsWith('Le ') ? `au ${city.slice(3)}` : city.startsWith('Les ') ? `aux ${city.slice(4)}` : `à ${city}`)
const s2 = (n: number) => (n < 2 ? '' : 's')

const FR: PlanWords = {
  locale: 'fr-FR',
  weekdays: ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'],
  months: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
  comma: ', ',
  fOptions: 'Options', fLength: 'Durée', fArrival: 'Arrivée', fDates: 'Dates', fPlaces: 'Lieux', fTravellers: 'Voyageurs', fHotels: 'Hôtels',
  days: n => `${n} jour${n === 1 ? '' : 's'}`,
  or: ' ou ', and: ' et ',
  dates: (a, b) => `du ${a} au ${b}`,
  adults: n => `${n} adulte${s2(n)}`,
  children: n => `${n} enfant${s2(n)}`,
  noHotels: 'Sans hôtel',
  trip: 'Voyage',
  option: letter => `Option ${letter}`,
  hello: name => (name ? `Bonjour ${name},` : 'Bonjour,'),
  dear: name => (name ? `Bonjour ${name},` : 'Bonjour,'),
  hereOptions: (n, name) => `Voici ${n} options pour votre voyage : ${name}.`,
  herePlan: name => `Voici le programme de votre voyage : ${name}.`,
  seeOptions: 'Découvrez-les jour par jour, et dites-nous laquelle vous préférez ou ce que vous changeriez :',
  seePlan: 'Découvrez-le jour par jour, et dites-nous s’il vous convient ou ce que vous changeriez :',
  waPdfToo: 'Le PDF est également joint.',
  waPdfOnly: 'Le programme est dans le PDF.',
  nextStep: 'Il n’y a pas encore de prix : nous vous l’enverrons dès que le programme vous conviendra.',
  subject: (name, company) => `Le programme de votre voyage : ${name}${company ? ` — ${company}` : ''}`,
  emailButton: 'Voir le programme jour par jour',
  emailPage: 'Sur la page, vous pouvez nous dire quel programme vous convient ou ce que vous aimeriez changer.',
  emailPdfToo: 'Le programme est également joint en PDF.',
  emailPdfOnly: 'Le programme est joint en PDF.',
  regards: 'Bien cordialement,',
  pdfTitle: 'Programme de voyage',
  pdfOptions: (name, n) => `${name ? `Bonjour ${name}, voici` : 'Voici'} ${n} façons de faire votre voyage, jour par jour. Dites-nous laquelle vous préférez, ou ce que vous aimeriez changer.`,
  pdfPlan: name => `${name ? `Bonjour ${name}, voici` : 'Voici'} le programme de votre voyage, jour par jour. Dites-nous s’il vous convient, ou ce que vous aimeriez changer.`,
  pdfNoPrice: 'Il n’y a pas encore de prix : nous vous l’enverrons dès que le programme vous conviendra.',
  pdfDay: n => `JOUR ${n}`,
  page: 'Page {n} sur {total}',
  freeDay: 'Journée libre',
  visits: 'Visites :', travel: 'Trajet :', meals: 'Repas :', nightIn: 'Nuit :',
  night: city => `Nuit ${inCity(city)}`,
  breakfast: 'petit-déjeuner', lunch: 'déjeuner', dinner: 'dîner',
  tabTitle: 'Le programme de votre voyage',
  tabText: company => `Le programme de votre voyage, jour par jour${company ? `, proposé par ${company}` : ''}.`,
  askText: (company, trip) => `Bonjour ${company}, au sujet de ${trip} : `,
  contact: 'Nous contacter',
  ledeOptions: (name, n) => `${name ? `${name}, voici` : 'Voici'} ${n} façons de faire votre voyage, jour par jour. Dites-nous laquelle vous préférez, ou ce que vous aimeriez changer.`,
  ledePlan: name => `${name ? `${name}, voici` : 'Voici'} le programme de votre voyage, jour par jour. Dites-nous s’il vous convient, ou ce que vous aimeriez changer.`,
  plannedBy: company => `Préparé pour vous par ${company}`,
  yourOptions: 'Vos options',
  waysToDoIt: n => `${n} façons de le faire`,
  dayByDay: 'Jour par jour',
  optionDayByDay: letter => `Option ${letter} · jour par jour`,
  yourJourney: 'Votre voyage',
  nextStepTitle: 'Prochaine étape',
  whichPlan: 'Quel programme vous convient ?',
  doesItSuit: 'Ce programme vous convient-il ?',
  thanksAgreed: (name, plan) => `Merci${name ? `, ${name}` : ''} : vous nous avez dit que ${plan ?? 'ce programme'} vous convient. Nous préparons le prix.`,
  thanksChanges: 'Merci : nous avons bien reçu vos changements et vous enverrons un nouveau programme.',
  hereForYou: 'Nous sommes à votre écoute',
  anyQuestion: whatsApp => `Pour toute question sur le programme, écrivez-nous${whatsApp ? ' sur WhatsApp' : ''}.`,
}

const JA: PlanWords = {
  locale: 'ja-JP',
  weekdays: ['日', '月', '火', '水', '木', '金', '土'],
  months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
  comma: '、',
  fOptions: 'プラン', fLength: '期間', fArrival: '到着日', fDates: '日程', fPlaces: '訪問地', fTravellers: 'ご旅行者', fHotels: 'ホテル',
  days: n => `${n}日間`,
  or: 'または', and: '、',
  dates: (a, b) => `${a}～${b}`,
  adults: n => `大人${n}名`,
  children: n => `お子様${n}名`,
  noHotels: 'ホテルなし',
  trip: 'ご旅行',
  option: letter => `プラン${letter}`,
  hello: name => (name ? `${name} 様` : 'お客様'),
  dear: name => (name ? `${name} 様` : 'お客様'),
  hereOptions: (n, name) => `ご旅行「${name}」の${n}つのプランをお届けいたします。`,
  herePlan: name => `ご旅行「${name}」のプランをお届けいたします。`,
  seeOptions: '日ごとの予定をご覧いただき、ご希望のプランや変更したい点をお知らせください：',
  seePlan: '日ごとの予定をご覧いただき、よろしいかどうか、または変更したい点をお知らせください：',
  waPdfToo: 'PDFも添付しております。',
  waPdfOnly: 'プランはPDFでご覧ください。',
  nextStep: '料金はまだ含まれておりません。プランがお決まりになりましたら、すぐにお送りいたします。',
  subject: (name, company) => `ご旅行プラン：${name}${company ? ` — ${company}` : ''}`,
  emailButton: '日ごとの予定を見る',
  emailPage: 'ページから、ご希望のプランや変更したい点をお知らせいただけます。',
  emailPdfToo: 'プランはPDFでも添付しております。',
  emailPdfOnly: 'プランをPDFで添付しております。',
  regards: '敬具',
  pdfTitle: '旅行プラン',
  pdfOptions: (name, n) => `${name ? `${name} 様　` : ''}ご旅行の${n}つのプランを、日ごとにご案内いたします。ご希望のプランや変更したい点をお知らせください。`,
  pdfPlan: name => `${name ? `${name} 様　` : ''}ご旅行のプランを、日ごとにご案内いたします。よろしいかどうか、または変更したい点をお知らせください。`,
  pdfNoPrice: '料金はまだ含まれておりません。プランがお決まりになりましたら、すぐにお送りいたします。',
  pdfDay: n => `${n}日目`,
  page: '{n} / {total} ページ',
  freeDay: '自由行動日',
  visits: '観光：', travel: '移動：', meals: 'お食事：', nightIn: 'ご宿泊：',
  night: city => `${city}泊`,
  breakfast: '朝食', lunch: '昼食', dinner: '夕食',
  tabTitle: 'ご旅行プラン',
  tabText: company => `${company ? `${company}がご用意した` : ''}日ごとのご旅行プランです。`,
  askText: (company, trip) => `${company} ご担当者様　${trip}について：`,
  contact: 'お問い合わせ',
  ledeOptions: (name, n) => `${name ? `${name} 様、` : ''}ご旅行の${n}つのプランを、日ごとにご案内いたします。ご希望のプランや変更したい点をお知らせください。`,
  ledePlan: name => `${name ? `${name} 様、` : ''}ご旅行のプランを、日ごとにご案内いたします。よろしいかどうか、または変更したい点をお知らせください。`,
  plannedBy: company => `${company}が心を込めて企画しました`,
  yourOptions: 'お選びいただけるプラン',
  waysToDoIt: n => `1つの旅、${n}つのプラン`,
  dayByDay: '日ごとの予定',
  optionDayByDay: letter => `プラン${letter} · 日ごとの予定`,
  yourJourney: 'ご旅程',
  nextStepTitle: '次のステップ',
  whichPlan: 'ご希望のプランはどちらですか？',
  doesItSuit: 'このプランでよろしいでしょうか？',
  thanksAgreed: (name, plan) => `${name ? `${name} 様、` : ''}ありがとうございます。${plan ?? 'このプラン'}をご希望とのご連絡を承りました。ただいま料金をご用意しております。`,
  thanksChanges: 'ありがとうございます。変更のご希望を承りました。新しいプランをお送りいたします。',
  hereForYou: 'お気軽にご相談ください',
  anyQuestion: whatsApp => `プランについてご不明な点がございましたら、${whatsApp ? 'WhatsAppで' : ''}お気軽にご連絡ください。`,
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

const ANSWER_FR: PlanAnswerWords = {
  works: 'Cela nous convient', choose: 'Choisir un programme', changes: 'J’aimerais des changements', ask: 'Poser une question', pdf: 'Télécharger le PDF',
  whichWorks: 'Quel programme vous convient ?', thisWorks: 'Ce programme nous convient', whatChange: 'Qu’aimeriez-vous changer ?',
  agreedText: 'Nous préparerons le prix de ce programme et vous l’enverrons. Rien n’est encore réservé.',
  changesText: 'Dites-le-nous avec vos mots : jours, lieux, rythme, hôtels, tout ce que vous voulez. Nous vous enverrons un nouveau programme.',
  yourName: 'Votre nom', addOptional: 'Quelque chose à ajouter ? (facultatif)', whatToChange: 'Ce que vous aimeriez changer',
  sending: 'Envoi…', send: 'Envoyer', cancel: 'Annuler', wrong: 'Un problème est survenu. Veuillez réessayer.',
}
export const PLAN_ANSWER_ERRORS_FR: Record<string, string> = {
  'Tell us what you would like to change.': 'Dites-nous ce que vous aimeriez changer.',
  'Choose one of the options.': 'Choisissez l’une des options.',
  'Choose the option that works for you.': 'Choisissez l’option qui vous convient.',
  'Your answer could not be saved. Please try again.': 'Votre réponse n’a pas pu être enregistrée. Veuillez réessayer.',
}

const ANSWER_JA: PlanAnswerWords = {
  works: 'このプランで進める', choose: 'プランを選ぶ', changes: '変更を希望する', ask: '質問する', pdf: 'PDFをダウンロード',
  whichWorks: 'ご希望のプランはどちらですか？', thisWorks: 'このプランで進めてください', whatChange: 'どのような変更をご希望ですか？',
  agreedText: 'このプランの料金をご用意し、お送りいたします。まだ予約は行われません。',
  changesText: '日程、訪問地、ペース、ホテルなど、ご希望を自由にお書きください。新しいプランをお送りいたします。',
  yourName: 'お名前', addOptional: 'ほかにお伝えになりたいこと（任意）', whatToChange: '変更したい点',
  sending: '送信中…', send: '送信', cancel: 'キャンセル', wrong: 'エラーが発生しました。もう一度お試しください。',
}
export const PLAN_ANSWER_ERRORS_JA: Record<string, string> = {
  'Tell us what you would like to change.': '変更したい点をお知らせください。',
  'Choose one of the options.': 'プランを1つお選びください。',
  'Choose the option that works for you.': 'ご希望のプランをお選びください。',
  'Your answer could not be saved. Please try again.': 'ご回答を保存できませんでした。もう一度お試しください。',
}

const PLANS: Record<PlanLanguage, PlanWords> = { en: EN, es: ES, fr: FR, ja: JA }
const ANSWERS: Record<PlanLanguage, PlanAnswerWords> = { en: ANSWER_EN, es: ANSWER_ES, fr: ANSWER_FR, ja: ANSWER_JA }
const ANSWER_ERRORS: Partial<Record<PlanLanguage, Record<string, string>>> = { es: PLAN_ANSWER_ERRORS_ES, fr: PLAN_ANSWER_ERRORS_FR, ja: PLAN_ANSWER_ERRORS_JA }
export const planWords = (language: PlanLanguage | undefined): PlanWords => PLANS[language ?? 'en']
export const planAnswerWords = (language: PlanLanguage | undefined): PlanAnswerWords => ANSWERS[language ?? 'en']
export const planAnswerError = (text: string, language: PlanLanguage | undefined) => ANSWER_ERRORS[language ?? 'en']?.[text] ?? text

/** "Sun 14 Mar 2027" / "dom 14 mar 2027" / "2027年3月14日（日）": written by hand, the same on every server. */
export function planDate(iso: string | null, w: PlanWords): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return ''
  const d = new Date(`${iso}T00:00:00Z`)
  if (w.locale === 'ja-JP') return `${d.getUTCFullYear()}年${w.months[d.getUTCMonth()]}${d.getUTCDate()}日（${w.weekdays[d.getUTCDay()]}）`
  return `${w.weekdays[d.getUTCDay()]} ${d.getUTCDate()} ${w.months[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}
/** "Option B: Hotels and train", or "Option B". */
export const planOptionName = (o: { label: string }, i: number, w: PlanWords) => {
  const name = w.option(String.fromCharCode(65 + i))
  return o.label ? `${name}${w.locale === 'ja-JP' ? '：' : ': '}${o.label}` : name
}
