// ============================================
// "STOP", in the languages our customers write
// ============================================
// Only when it is the WHOLE message: "we stop in Luxor on day 3" is about a
// trip. "Cancel" alone is not here, because it may mean the booking. Meta's
// own button ("Stop promotions") arrives as its text. Pure.

import type { CustomerLanguage } from '@/lib/customer-language/languages'

/** null: said in more than one language, so the words do not tell which. */
const WORDS: ReadonlyArray<readonly [CustomerLanguage | 'ar' | null, readonly string[]]> = [
  [null, ['stop', 'stopp', 'stop please', 'please stop', 'stop promotions', 'stop marketing', 'stop messages', 'stop all']],
  ['en', ['stopall', 'unsubscribe', 'unsubscribe me', 'please unsubscribe me', 'opt out', 'optout', 'opt me out', 'stop messaging me', 'stop texting me', 'stop writing to me', 'stop sending me messages', 'please stop messaging me', 'do not contact me', 'dont contact me', 'do not message me', 'dont message me', 'no more messages', 'remove me', 'remove me from your list']],
  ['es', ['baja', 'darme de baja', 'dar de baja', 'dame de baja', 'deme de baja', 'quiero darme de baja', 'cancelar suscripcion', 'no mas mensajes', 'no quiero mas mensajes', 'no me escriban mas', 'no me escriba mas', 'no me contacten']],
  ['fr', ['arret', 'arreter', 'arretez', 'desabonner', 'desabonnement', 'me desabonner', 'se desabonner', 'desinscription', 'me desinscrire', 'plus de messages', 'ne me contactez plus', 'ne plus me contacter', 'ne m ecrivez plus']],
  ['de', ['abmelden', 'abmeldung', 'abbestellen', 'keine nachrichten mehr', 'bitte keine nachrichten mehr', 'nicht mehr schreiben', 'bitte nicht mehr schreiben', 'nicht mehr kontaktieren']],
  ['it', ['disiscrivimi', 'disiscrivermi', 'cancellami', 'annulla iscrizione', 'cancella iscrizione', 'niente piu messaggi', 'basta messaggi', 'non scrivetemi piu', 'non contattatemi piu']],
  ['pt', ['sair', 'descadastrar', 'me descadastrar', 'cancelar inscricao', 'nao quero mais mensagens', 'sem mais mensagens', 'nao me contate mais', 'nao me mandem mais mensagens']],
  ['ja', ['停止', '配信停止', '配信停止希望', '配信停止してください', '配信を停止してください', 'ストップ', 'メッセージ不要', '連絡しないでください']],
  ['nl', ['afmelden', 'uitschrijven', 'geen berichten meer', 'stop met berichten']],
  ['ru', ['стоп', 'отписаться', 'отпишите меня', 'не пишите мне', 'не пишите мне больше', 'больше не пишите']],
  ['zh', ['退订', '退訂', '停止发送', '不要再发消息', '不要再联系我']],
  ['ko', ['중지', '수신거부', '수신 거부', '그만 보내세요', '메시지 그만']],
  ['ar', ['توقف', 'توقفوا', 'ايقاف', 'الغاء الاشتراك', 'لا ترسلوا رسائل', 'لا اريد رسائل', 'لا تراسلوني']],
]

/** Case, accents, punctuation, emoji and Arabic spelling variants do not matter. */
function plain(text: string): string {
  return text
    .normalize('NFKC').toLowerCase()
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي')
    .replace(/['’]/g, "'").replace(/\b(do)n't\b/g, 'dont').replace(/'/g, ' ')
    // Latin accents only: the marks of Japanese kana are part of the letter.
    .replace(/\p{Script=Latin}/gu, c => c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
    .replace(/[\u064b-\u0652]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

const LOOKUP = new Map(WORDS.flatMap(([language, list]) => list.map(w => [plain(w), language] as const)))

export interface StopRequest {
  /** What they wrote, kept as the record of it. */
  words: string
  /** The language it names; null when it could be several ("stop"). */
  language: CustomerLanguage | 'ar' | null
}

export function stopRequest(text: string | null | undefined): StopRequest | null {
  const words = String(text ?? '').trim()
  if (!words || words.length > 80) return null
  const language = LOOKUP.get(plain(words))
  return language === undefined ? null : { words, language }
}

const NOTICE: Record<CustomerLanguage | 'ar', (company: string) => string> = {
  en: c => `You will not get any more WhatsApp messages from ${c}. If you change your mind, just write to us here.`,
  es: c => `No recibirá más mensajes de WhatsApp de ${c}. Si cambia de opinión, escríbanos aquí.`,
  fr: c => `Vous ne recevrez plus de messages WhatsApp de ${c}. Si vous changez d’avis, écrivez-nous ici.`,
  de: c => `Sie erhalten keine WhatsApp-Nachrichten mehr von ${c}. Wenn Sie es sich anders überlegen, schreiben Sie uns einfach hier.`,
  it: c => `Non riceverà più messaggi WhatsApp da ${c}. Se cambia idea, ci scriva qui.`,
  pt: c => `Você não receberá mais mensagens de WhatsApp de ${c}. Se mudar de ideia, escreva para nós aqui.`,
  ja: c => `${c}からのWhatsAppメッセージの送信を停止しました。再開をご希望の場合は、こちらへメッセージをお送りください。`,
  nl: c => `U ontvangt geen WhatsApp-berichten meer van ${c}. Bedenkt u zich, schrijf ons dan gewoon hier.`,
  ru: c => `Вы больше не будете получать сообщения WhatsApp от ${c}. Если передумаете, просто напишите нам сюда.`,
  zh: c => `您将不会再收到 ${c} 的 WhatsApp 消息。如果您改变主意，请直接在此给我们留言。`,
  ko: c => `더 이상 ${c}에서 WhatsApp 메시지를 보내지 않습니다. 마음이 바뀌시면 여기로 메시지를 보내 주세요.`,
  ar: c => `لن تصلك رسائل واتساب أخرى من ${c}. إذا غيّرت رأيك، يكفي أن تكتب لنا هنا.`,
}

/** The one message they still get. */
export const stopNotice = (language: CustomerLanguage | 'ar', company: string): string =>
  NOTICE[language](company.trim() || 'us')
