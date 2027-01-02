// ============================================
// The small traveller pages: My trips, the traveller's own link, Stop
// ============================================
// Server only: a page passes what a form inside it needs, so no visitor
// downloads a language they do not read. English, Spanish, French and
// Japanese; any other language reads the whole page in English. TO CHECK: es
// (drafted 2026-12-30), fr and ja (2027-01-02); the owner reads them.

import { contractLanguage, type ContractLanguage } from './contract-words'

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

const FR: TravellerPageWords = {
  portalName: 'Espace voyageur',
  yourTrip: 'Votre voyage',
  confirmTitle: 'Confirmez votre identité',
  confirmTraveller: 'Saisissez votre nom de famille et votre date de naissance pour ouvrir vos informations.',
  confirmBooking: 'Saisissez le numéro de réservation ou le nom de famille du voyageur principal.',
  travellerOne: '{n} voyageur',
  travellerMany: '{n} voyageurs',

  stopPage: 'Ne plus recevoir ces e-mails',
  stopDone: 'C’est fait',
  stopDoneText: '{company} ne vous écrira plus au sujet de nouveaux voyages.',
  stopAsk: 'Ne plus recevoir d’e-mails sur de nouveaux voyages ?',
  stopAskName: '{name}, souhaitez-vous ne plus recevoir d’e-mails sur de nouveaux voyages ?',
  stopText: '{company} ne vous enverra plus d’idées de voyage. Rien ne change pour les voyages que vous réservez.',
  stopButton: 'Oui, ne plus les recevoir',
  us: 'Notre équipe',

  myTrips: 'Mes voyages',
  title: 'Vos voyages avec {company}',
  intro: 'Retrouvez votre prochain voyage, vos devis et vos voyages passés au même endroit.',
  datesToSet: 'Dates à définir',
  booking: 'Réservation',
  bookingNumber: 'Réservation {number}',
  youTravel: ' · vous participez à ce voyage',
  stillToPay: 'Reste à régler : {amount}',
  yourProposal: 'Votre proposition',
  proposal: 'Proposition',
  proposalNumber: 'Proposition {number}',
  validUntil: ' · valable jusqu’au {date}',
  signedInAs: 'Connecté en tant que {who}',
  none: 'Nous n’avons pas encore de voyage à cette adresse. Si vous avez réservé avec un autre e-mail ou numéro, déconnectez-vous et utilisez celui-ci, ou contactez-nous.',
  now: 'Votre voyage en cours',
  upcoming: 'À venir',
  proposals: 'Propositions pour vous',
  past: 'Voyages passés',
  questionsTitle: 'Des questions sur votre voyage ?',
  questionsText: 'Écrivez-nous quand vous voulez. Les personnes qui ont organisé ce voyage vous répondront.',
}

const SIGN_IN_FR: SignInWords = {
  emailOrWhatsApp: 'Votre adresse e-mail ou numéro WhatsApp',
  email: 'Votre adresse e-mail',
  placeholderBoth: 'nom@exemple.com ou +33 6 00 00 00 00',
  placeholderEmail: 'nom@exemple.com',
  useTheOne: 'Utilisez celui que vous nous avez donné lors de la réservation. Nous vous envoyons un code à 6 chiffres, sans mot de passe.',
  sending: 'Envoi…',
  sendCode: 'M’envoyer un code',
  theCode: 'Le code à 6 chiffres',
  signingIn: 'Connexion…',
  seeTrips: 'Voir mes voyages',
  another: 'Utiliser une autre adresse',
  wrong: 'Un problème est survenu ; veuillez réessayer',
  signOut: 'Se déconnecter',
}

const JA: TravellerPageWords = {
  portalName: 'ご旅行者専用ページ',
  yourTrip: 'ご旅行',
  confirmTitle: 'ご本人確認',
  confirmTraveller: 'お客様の情報を開くには、姓と生年月日をご入力ください。',
  confirmBooking: '予約番号、または代表者の姓をご入力ください。',
  travellerOne: '{n}名様',
  travellerMany: '{n}名様',

  stopPage: 'メールの配信停止',
  stopDone: '手続きが完了しました',
  stopDoneText: '今後、{company}から新しいご旅行のご案内をお送りすることはございません。',
  stopAsk: '新しいご旅行のご案内メールを停止しますか？',
  stopAskName: '{name} 様、新しいご旅行のご案内メールを停止しますか？',
  stopText: '今後、{company}から新しいご旅行のご案内をお送りすることはございません。ご予約いただいたご旅行に関するご連絡は、これまでどおりお送りいたします。',
  stopButton: 'はい、停止します',
  us: '弊社',

  myTrips: 'マイトリップ',
  title: '{company}とのご旅行',
  intro: '今後のご旅行、お見積もり、過去のご旅行を1か所でご覧いただけます。',
  datesToSet: '日程未定',
  booking: 'ご予約',
  bookingNumber: 'ご予約 {number}',
  youTravel: ' · このご旅行に参加されます',
  stillToPay: 'お支払い残高：{amount}',
  yourProposal: 'ご提案',
  proposal: 'ご提案',
  proposalNumber: 'ご提案 {number}',
  validUntil: ' · 有効期限：{date}',
  signedInAs: '{who} でログイン中',
  none: 'このメールアドレスまたは番号に該当するご旅行はまだございません。別のメールアドレスや番号でご予約いただいた場合は、ログアウトしてそちらをご利用いただくか、お問い合わせください。',
  now: 'ご旅行中',
  upcoming: '今後のご旅行',
  proposals: 'お客様へのご提案',
  past: '過去のご旅行',
  questionsTitle: 'ご旅行についてご質問はありますか？',
  questionsText: 'いつでもお気軽にご連絡ください。この旅を企画した担当者がお答えします。',
}

const SIGN_IN_JA: SignInWords = {
  emailOrWhatsApp: 'メールアドレスまたはWhatsAppの番号',
  email: 'メールアドレス',
  placeholderBoth: 'name@example.com または +81 90 0000 0000',
  placeholderEmail: 'name@example.com',
  useTheOne: 'ご予約時にお知らせいただいたものをご入力ください。6桁のコードをお送りします。パスワードは不要です。',
  sending: '送信中…',
  sendCode: 'コードを送信',
  theCode: '6桁のコード',
  signingIn: 'ログイン中…',
  seeTrips: 'ご旅行を見る',
  another: '別のアドレスを使う',
  wrong: 'エラーが発生しました。もう一度お試しください',
  signOut: 'ログアウト',
}

const PAGES: Record<ContractLanguage, TravellerPageWords> = { en: EN, es: ES, fr: FR, ja: JA }
const SIGN_IN: Record<ContractLanguage, SignInWords> = { en: SIGN_IN_EN, es: SIGN_IN_ES, fr: SIGN_IN_FR, ja: SIGN_IN_JA }
export const travellerPageWords = (language: ContractLanguage): TravellerPageWords => PAGES[language]
export const signInWords = (language: ContractLanguage): SignInWords => SIGN_IN[language]

/** Nobody is known before they sign in, so My trips follows the browser: its first language we have. */
export function browserLanguage(acceptLanguage: string | null | undefined): ContractLanguage {
  const wanted = (acceptLanguage ?? '').split(',').map((part, i) => {
    const [tag, ...rest] = part.trim().toLowerCase().split(';')
    const q = rest.map(r => /^\s*q=([\d.]+)/.exec(r)?.[1]).find(Boolean)
    return { code: tag.split('-')[0], q: q === undefined ? 1 : Number(q), i }
  }).filter(x => x.q > 0).sort((a, b) => b.q - a.q || a.i - b.i)
  return contractLanguage(wanted.find(x => x.code in PAGES)?.code)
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
export const SIGN_IN_ANSWERS_FR: Record<string, string> = {
  'This page is not available': 'Cette page n’est pas disponible',
  'Type your email address or WhatsApp number': 'Saisissez votre adresse e-mail ou votre numéro WhatsApp',
  'That email address does not look right': 'Cette adresse e-mail ne semble pas correcte',
  'Type your number with the country code, for example +44 7700 900123': 'Saisissez votre numéro avec l’indicatif du pays, par exemple +33 6 00 00 00 00',
  'Sign in with your email address for now.': 'Pour le moment, connectez-vous avec votre adresse e-mail.',
  'If we have your trips under this address, a code is on its way. It works for 10 minutes. No email? Check your spam folder.':
    'Si nous avons des voyages à cette adresse, un code vient de vous être envoyé. Il est valable 10 minutes. Rien reçu ? Regardez dans vos courriers indésirables.',
  'Could not send a code — please try again': 'Le code n’a pas pu être envoyé ; veuillez réessayer',
  'Ask for a new code': 'Demandez un nouveau code',
  'That code has expired — ask for a new one': 'Ce code a expiré ; demandez-en un nouveau',
  'Too many tries — ask for a new code': 'Trop d’essais ; demandez un nouveau code',
  'Type the 6-digit code': 'Saisissez le code à 6 chiffres',
  'That code is not right': 'Ce code n’est pas correct',
  'Too many tries at once — wait a moment and try again': 'Trop d’essais à la suite ; patientez un instant et réessayez',
  'Too many tries — please wait 15 minutes and try again': 'Trop d’essais ; attendez 15 minutes et réessayez',
  'Could not sign you in — please try again': 'La connexion a échoué ; veuillez réessayer',
}
export const SIGN_IN_ANSWERS_JA: Record<string, string> = {
  'This page is not available': 'このページはご利用いただけません',
  'Type your email address or WhatsApp number': 'メールアドレスまたはWhatsAppの番号をご入力ください',
  'That email address does not look right': 'メールアドレスが正しくないようです',
  'Type your number with the country code, for example +44 7700 900123': '国番号を付けてご入力ください（例：+81 90 0000 0000）',
  'Sign in with your email address for now.': '現在は、メールアドレスでログインしてください。',
  'If we have your trips under this address, a code is on its way. It works for 10 minutes. No email? Check your spam folder.':
    'このアドレスでご旅行が登録されている場合、コードをお送りしました。有効時間は10分です。届かない場合は、迷惑メールフォルダをご確認ください。',
  'Could not send a code — please try again': 'コードを送信できませんでした。もう一度お試しください',
  'Ask for a new code': '新しいコードをお求めください',
  'That code has expired — ask for a new one': 'このコードは有効期限が切れています。新しいコードをお求めください',
  'Too many tries — ask for a new code': '試行回数が上限に達しました。新しいコードをお求めください',
  'Type the 6-digit code': '6桁のコードをご入力ください',
  'That code is not right': 'コードが正しくありません',
  'Too many tries at once — wait a moment and try again': '短時間に何度も試行されました。少し時間をおいてからお試しください',
  'Too many tries — please wait 15 minutes and try again': '試行回数が上限に達しました。15分ほど待ってからお試しください',
  'Could not sign you in — please try again': 'ログインできませんでした。もう一度お試しください',
}
const SIGN_IN_ANSWERS: Partial<Record<ContractLanguage, Record<string, string>>> = { es: SIGN_IN_ANSWERS_ES, fr: SIGN_IN_ANSWERS_FR, ja: SIGN_IN_ANSWERS_JA }
export const signInAnswer = (text: string, language: ContractLanguage) => SIGN_IN_ANSWERS[language]?.[text] ?? text

/** The email with the code; the company's name and the code come in already escaped for the html. */
export function codeEmail(language: ContractLanguage, company: string, companyHtml: string, code: string) {
  const say = {
    en: { subject: `Your ${company} sign-in code: ${code}`, intro: `Your code to see your trips with ${companyHtml} is`, note: 'It works for 10 minutes. If you did not ask for it, you can ignore this email.' },
    es: { subject: `Su código de acceso de ${company}: ${code}`, intro: `Su código para ver sus viajes con ${companyHtml} es`, note: 'Es válido durante 10 minutos. Si no lo ha pedido, puede ignorar este correo.' },
    fr: { subject: `Votre code de connexion ${company} : ${code}`, intro: `Votre code pour voir vos voyages avec ${companyHtml} est`, note: 'Il est valable 10 minutes. Si vous ne l’avez pas demandé, ignorez cet e-mail.' },
    ja: { subject: `${company} ログインコード：${code}`, intro: `${companyHtml}とのご旅行をご覧いただくためのコードです：`, note: '有効時間は10分です。お心当たりのない場合は、このメールを無視してください。' },
  }[language]
  return {
    subject: say.subject,
    html: `<div style="font-family: -apple-system, Segoe UI, Roboto, sans-serif; font-size: 15px; color: #111827;">
<p>${say.intro}</p>
<p style="font-size: 28px; font-weight: 700; letter-spacing: 6px;">${code}</p>
<p>${say.note}</p></div>`,
  }
}
