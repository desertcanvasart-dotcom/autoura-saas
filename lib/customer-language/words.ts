// ============================================
// The fixed wording a customer reads, in each language
// ============================================
// docs/plans/CUSTOMER-LANGUAGE.md (D7): written once per language and checked
// by a person who speaks it, never translated by AI on each quote. The trip's
// own text (its name, days, notes) is translated per sentence and approved by
// the sender (./translations.ts).
//
// Each entry is a word or a short label; `{n}` and `{date}` are filled in.
// TO CHECK: es, fr, de, it, ja (drafted 2026-12-09) and pt, nl, ru (drafted
// 2026-12-10) await a speaker's read.

import type { CustomerLanguage } from './languages'

export interface PdfWords {
  quotation: string
  issued: string            // "Issued {date}"
  clientInformation: string
  name: string
  email: string
  phone: string
  nationality: string
  notProvided: string
  notSpecified: string
  tripDetails: string
  tripName: string
  duration: string
  days: string              // "{n} days"
  oneDay: string
  startDate: string
  endDate: string
  travellers: string
  persons: string           // "{n} persons"
  onePerson: string
  serviceLevel: string
  yourJourney: string
  day: string               // "Day {n}"
  price: string
  includes: string
  hotels: string
  ownHotels: string         // "Not included: you book your own."
  sale: string
  totalPrice: string
  pricePerPerson: string    // "Price per person ({n} travellers)"
  pricePerPersonOne: string // "Price per person (1 traveller)"
  additionalInformation: string
  quoteValidity: string
  quoteDate: string
  validUntil: string
  page: string              // "Page {n} of {total}"
  free: string              // a child's price of 0
}

export const PDF_WORDS: Record<CustomerLanguage, PdfWords> = {
  en: {
    quotation: 'Quotation', issued: 'Issued {date}', clientInformation: 'Client Information', name: 'Name', email: 'Email',
    phone: 'Phone', nationality: 'Nationality', notProvided: 'Not provided', notSpecified: 'Not specified',
    tripDetails: 'Trip Details', tripName: 'Trip Name', duration: 'Duration', days: '{n} days', oneDay: '1 day',
    startDate: 'Start Date', endDate: 'End Date', travellers: 'Travelers', persons: '{n} persons', onePerson: '1 person',
    serviceLevel: 'Service Level', yourJourney: 'Your Journey', day: 'Day {n}', price: 'Price', includes: 'Includes',
    hotels: 'Hotels', ownHotels: 'Not included: you book your own.', sale: 'Sale', totalPrice: 'Total Price',
    pricePerPerson: 'Price per person ({n} travelers)', pricePerPersonOne: 'Price per person (1 traveler)',
    additionalInformation: 'Additional Information', quoteValidity: 'Quote Validity', quoteDate: 'Quote Date',
    validUntil: 'Valid Until', page: 'Page {n} of {total}', free: 'Free',
  },
  es: {
    quotation: 'Presupuesto', issued: 'Emitido el {date}', clientInformation: 'Datos del cliente', name: 'Nombre', email: 'Correo electrónico',
    phone: 'Teléfono', nationality: 'Nacionalidad', notProvided: 'No indicado', notSpecified: 'No especificada',
    tripDetails: 'Datos del viaje', tripName: 'Viaje', duration: 'Duración', days: '{n} días', oneDay: '1 día',
    startDate: 'Fecha de inicio', endDate: 'Fecha de fin', travellers: 'Viajeros', persons: '{n} personas', onePerson: '1 persona',
    serviceLevel: 'Categoría', yourJourney: 'Su viaje', day: 'Día {n}', price: 'Precio', includes: 'Incluye',
    hotels: 'Hoteles', ownHotels: 'No incluidos: usted reserva los suyos.', sale: 'Oferta', totalPrice: 'Precio total',
    pricePerPerson: 'Precio por persona ({n} viajeros)', pricePerPersonOne: 'Precio por persona (1 viajero)',
    additionalInformation: 'Información adicional', quoteValidity: 'Validez del presupuesto', quoteDate: 'Fecha del presupuesto',
    validUntil: 'Válido hasta', page: 'Página {n} de {total}', free: 'Gratis',
  },
  fr: {
    quotation: 'Devis', issued: 'Émis le {date}', clientInformation: 'Informations client', name: 'Nom', email: 'E-mail',
    phone: 'Téléphone', nationality: 'Nationalité', notProvided: 'Non renseigné', notSpecified: 'Non précisée',
    tripDetails: 'Détails du voyage', tripName: 'Voyage', duration: 'Durée', days: '{n} jours', oneDay: '1 jour',
    startDate: 'Date de début', endDate: 'Date de fin', travellers: 'Voyageurs', persons: '{n} personnes', onePerson: '1 personne',
    serviceLevel: 'Catégorie', yourJourney: 'Votre voyage', day: 'Jour {n}', price: 'Prix', includes: 'Comprend',
    hotels: 'Hôtels', ownHotels: 'Non compris : vous réservez vous-même.', sale: 'Promotion', totalPrice: 'Prix total',
    pricePerPerson: 'Prix par personne ({n} voyageurs)', pricePerPersonOne: 'Prix par personne (1 voyageur)',
    additionalInformation: 'Informations complémentaires', quoteValidity: 'Validité du devis', quoteDate: 'Date du devis',
    validUntil: 'Valable jusqu’au', page: 'Page {n} sur {total}', free: 'Gratuit',
  },
  de: {
    quotation: 'Angebot', issued: 'Ausgestellt am {date}', clientInformation: 'Kundendaten', name: 'Name', email: 'E-Mail',
    phone: 'Telefon', nationality: 'Staatsangehörigkeit', notProvided: 'Nicht angegeben', notSpecified: 'Nicht angegeben',
    tripDetails: 'Reisedaten', tripName: 'Reise', duration: 'Dauer', days: '{n} Tage', oneDay: '1 Tag',
    startDate: 'Reisebeginn', endDate: 'Reiseende', travellers: 'Reisende', persons: '{n} Personen', onePerson: '1 Person',
    serviceLevel: 'Kategorie', yourJourney: 'Ihre Reise', day: 'Tag {n}', price: 'Preis', includes: 'Enthalten',
    hotels: 'Hotels', ownHotels: 'Nicht enthalten: Sie buchen selbst.', sale: 'Angebot', totalPrice: 'Gesamtpreis',
    pricePerPerson: 'Preis pro Person ({n} Reisende)', pricePerPersonOne: 'Preis pro Person (1 Reisender)',
    additionalInformation: 'Weitere Informationen', quoteValidity: 'Gültigkeit des Angebots', quoteDate: 'Angebotsdatum',
    validUntil: 'Gültig bis', page: 'Seite {n} von {total}', free: 'Kostenlos',
  },
  it: {
    quotation: 'Preventivo', issued: 'Emesso il {date}', clientInformation: 'Dati del cliente', name: 'Nome', email: 'E-mail',
    phone: 'Telefono', nationality: 'Nazionalità', notProvided: 'Non indicato', notSpecified: 'Non specificata',
    tripDetails: 'Dettagli del viaggio', tripName: 'Viaggio', duration: 'Durata', days: '{n} giorni', oneDay: '1 giorno',
    startDate: 'Data di inizio', endDate: 'Data di fine', travellers: 'Viaggiatori', persons: '{n} persone', onePerson: '1 persona',
    serviceLevel: 'Categoria', yourJourney: 'Il vostro viaggio', day: 'Giorno {n}', price: 'Prezzo', includes: 'Comprende',
    hotels: 'Hotel', ownHotels: 'Non inclusi: li prenotate voi.', sale: 'Offerta', totalPrice: 'Prezzo totale',
    pricePerPerson: 'Prezzo a persona ({n} viaggiatori)', pricePerPersonOne: 'Prezzo a persona (1 viaggiatore)',
    additionalInformation: 'Informazioni aggiuntive', quoteValidity: 'Validità del preventivo', quoteDate: 'Data del preventivo',
    validUntil: 'Valido fino al', page: 'Pagina {n} di {total}', free: 'Gratis',
  },
  ja: {
    quotation: 'お見積書', issued: '発行日：{date}', clientInformation: 'お客様情報', name: 'お名前', email: 'メールアドレス',
    phone: '電話番号', nationality: '国籍', notProvided: '未記入', notSpecified: '未記入',
    tripDetails: 'ご旅行の概要', tripName: 'ご旅行名', duration: '日数', days: '{n}日間', oneDay: '1日',
    startDate: '開始日', endDate: '終了日', travellers: 'ご旅行者', persons: '{n}名', onePerson: '1名',
    serviceLevel: 'クラス', yourJourney: 'ご旅程', day: '{n}日目', price: '料金', includes: '料金に含まれるもの',
    hotels: 'ホテル', ownHotels: '含まれません：お客様ご自身でご予約ください。', sale: 'セール', totalPrice: '合計金額',
    pricePerPerson: 'お一人様料金（{n}名様）', pricePerPersonOne: 'お一人様料金（1名様）',
    additionalInformation: '補足事項', quoteValidity: 'お見積りの有効期限', quoteDate: 'お見積日',
    validUntil: '有効期限', page: '{n} / {total} ページ', free: '無料',
  },
  pt: {
    quotation: 'Orçamento', issued: 'Emitido em {date}', clientInformation: 'Dados do cliente', name: 'Nome', email: 'E-mail',
    phone: 'Telefone', nationality: 'Nacionalidade', notProvided: 'Não informado', notSpecified: 'Não especificado',
    tripDetails: 'Dados da viagem', tripName: 'Viagem', duration: 'Duração', days: '{n} dias', oneDay: '1 dia',
    startDate: 'Data de início', endDate: 'Data de término', travellers: 'Viajantes', persons: '{n} pessoas', onePerson: '1 pessoa',
    serviceLevel: 'Categoria', yourJourney: 'Sua viagem', day: 'Dia {n}', price: 'Preço', includes: 'Inclui',
    hotels: 'Hotéis', ownHotels: 'Não incluídos: você faz a sua própria reserva.', sale: 'Promoção', totalPrice: 'Preço total',
    pricePerPerson: 'Preço por pessoa ({n} viajantes)', pricePerPersonOne: 'Preço por pessoa (1 viajante)',
    additionalInformation: 'Informações adicionais', quoteValidity: 'Validade do orçamento', quoteDate: 'Data do orçamento',
    validUntil: 'Válido até', page: 'Página {n} de {total}', free: 'Grátis',
  },
  nl: {
    quotation: 'Offerte', issued: 'Opgesteld op {date}', clientInformation: 'Klantgegevens', name: 'Naam', email: 'E-mail',
    phone: 'Telefoon', nationality: 'Nationaliteit', notProvided: 'Niet opgegeven', notSpecified: 'Niet vermeld',
    tripDetails: 'Reisgegevens', tripName: 'Reis', duration: 'Duur', days: '{n} dagen', oneDay: '1 dag',
    startDate: 'Begindatum', endDate: 'Einddatum', travellers: 'Reizigers', persons: '{n} personen', onePerson: '1 persoon',
    serviceLevel: 'Categorie', yourJourney: 'Uw reis', day: 'Dag {n}', price: 'Prijs', includes: 'Inbegrepen',
    hotels: 'Hotels', ownHotels: 'Niet inbegrepen: u boekt zelf.', sale: 'Aanbieding', totalPrice: 'Totaalprijs',
    pricePerPerson: 'Prijs per persoon ({n} reizigers)', pricePerPersonOne: 'Prijs per persoon (1 reiziger)',
    additionalInformation: 'Aanvullende informatie', quoteValidity: 'Geldigheid van de offerte', quoteDate: 'Offertedatum',
    validUntil: 'Geldig tot', page: 'Pagina {n} van {total}', free: 'Gratis',
  },
  ru: {
    quotation: 'Коммерческое предложение', issued: 'Дата выдачи: {date}', clientInformation: 'Данные клиента', name: 'Имя', email: 'Эл. почта',
    phone: 'Телефон', nationality: 'Гражданство', notProvided: 'Не указано', notSpecified: 'Не указано',
    tripDetails: 'Детали поездки', tripName: 'Название поездки', duration: 'Продолжительность', days: 'Дней: {n}', oneDay: '1 день',
    startDate: 'Дата начала', endDate: 'Дата окончания', travellers: 'Путешественники', persons: 'Человек: {n}', onePerson: '1 человек',
    serviceLevel: 'Категория обслуживания', yourJourney: 'Ваше путешествие', day: 'День {n}', price: 'Цена', includes: 'Включено',
    hotels: 'Отели', ownHotels: 'Не включено: Вы бронируете отели самостоятельно.', sale: 'Скидка', totalPrice: 'Общая стоимость',
    pricePerPerson: 'Цена на человека (путешественников: {n})', pricePerPersonOne: 'Цена на человека (1 путешественник)',
    additionalInformation: 'Дополнительная информация', quoteValidity: 'Срок действия предложения', quoteDate: 'Дата предложения',
    validUntil: 'Действительно до', page: 'Страница {n} из {total}', free: 'Бесплатно',
  },
}

/** A label with its `{n}`, `{date}`, `{total}` filled in. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m))
}
