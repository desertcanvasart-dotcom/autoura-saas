// The blog's own words (header, footer, list and post pages), by language.
// A post is written in one language; the page around it speaks the same one.
// Japanese posts keep the English frame, as before. Read on the server only.

import { sitePath, type SiteLanguage } from '@/lib/site/paths'

const en = {
  allPosts: 'All posts',
  docs: 'Docs',
  pricing: 'Pricing',
  applyShort: 'Apply for the pilot',
  managePosts: 'Manage posts',
  editPost: 'Edit post',
  footerLine: 'Autoura — operations software for tour operators.',
  home: 'Home',
  privacy: 'Privacy',
  terms: 'Terms',
  contact: 'Contact',
  cookies: 'Cookie settings',
  supplierSignIn: 'Supplier sign-in',
  title: 'Blog',
  blogName: 'Autoura Blog',
  description:
    'Product news, how-tos and operations tips for tour operators, DMCs and travel agencies: quoting, pricing, WhatsApp enquiries and running trips, from the Autoura team.',
  intro: 'Product news, how-tos and lessons from running tours — for operators and travel agencies.',
  languageTabs: 'Language',
  all: 'All',
  empty: 'No posts yet — check back soon.',
  otherBlog: '',
  readPost: 'Read the post →',
  backToAll: '← All posts',
  minutes: (n: number) => `${n} min read`,
  ctaTitle: 'Run your tours on Autoura',
  ctaText: 'Quotes, itineraries, bookings, suppliers and payments in one place — built by people who run tours.',
  ctaButton: 'Apply for the Assisted Pilot',
  more: 'More from the blog',
  notFound: 'Post not found',
}

export type BlogWords = typeof en

const es: BlogWords = {
  allPosts: 'Todas las entradas',
  docs: 'Ayuda',
  pricing: 'Precios',
  applyShort: 'Solicitar el piloto',
  managePosts: 'Gestionar entradas',
  editPost: 'Editar entrada',
  footerLine: 'Autoura: software de operaciones para turoperadores.',
  home: 'Inicio',
  privacy: 'Privacidad',
  terms: 'Condiciones',
  contact: 'Contacto',
  cookies: 'Ajustes de cookies',
  supplierSignIn: 'Acceso de proveedores',
  title: 'Blog',
  blogName: 'Blog de Autoura',
  description:
    'Novedades del producto, guías prácticas y consejos de operaciones para turoperadores, DMC y agencias de viajes: presupuestos, precios, consultas por WhatsApp y la operación de los viajes, por el equipo de Autoura.',
  intro: 'Novedades del producto, guías prácticas y lo que hemos aprendido operando viajes, para turoperadores y agencias de viajes.',
  languageTabs: 'Idioma',
  all: 'Todas',
  empty: 'Aún no hay entradas en español.',
  otherBlog: 'Leer el blog en inglés →',
  readPost: 'Leer la entrada →',
  backToAll: '← Todas las entradas',
  minutes: (n: number) => `${n} min de lectura`,
  ctaTitle: 'Lleva tus viajes con Autoura',
  ctaText: 'Presupuestos, itinerarios, reservas, proveedores y pagos en un solo lugar, hecho por gente que opera viajes.',
  ctaButton: 'Solicitar el piloto asistido',
  more: 'Más del blog',
  notFound: 'Entrada no encontrada',
}

const fr: BlogWords = {
  allPosts: 'Tous les articles',
  docs: 'Aide',
  pricing: 'Tarifs',
  applyShort: 'Demander le pilote',
  managePosts: 'Gérer les articles',
  editPost: 'Modifier l’article',
  footerLine: 'Autoura : le logiciel de gestion des tour-opérateurs.',
  home: 'Accueil',
  privacy: 'Confidentialité',
  terms: 'Conditions',
  contact: 'Contact',
  cookies: 'Paramètres des cookies',
  supplierSignIn: 'Accès fournisseurs',
  title: 'Blog',
  blogName: 'Blog d’Autoura',
  description:
    'Nouveautés du produit, guides pratiques et conseils pour les tour-opérateurs, les DMC et les agences de voyages : devis, prix, demandes WhatsApp et suivi des voyages, par l’équipe d’Autoura.',
  intro: 'Nouveautés du produit, guides pratiques et leçons tirées du terrain, pour les tour-opérateurs et les agences de voyages.',
  languageTabs: 'Langue',
  all: 'Tous',
  empty: 'Aucun article en français pour le moment.',
  otherBlog: 'Lire le blog en anglais →',
  readPost: 'Lire l’article →',
  backToAll: '← Tous les articles',
  minutes: (n: number) => `${n} min de lecture`,
  ctaTitle: 'Gérez vos voyages avec Autoura',
  ctaText: 'Devis, itinéraires, réservations, fournisseurs et paiements au même endroit, dans un outil conçu par des professionnels du voyage.',
  ctaButton: 'Demander le pilote accompagné',
  more: 'À lire aussi sur le blog',
  notFound: 'Article introuvable',
}

const ja: BlogWords = { ...en, minutes: (n: number) => `${n}分で読めます` }

/** The language of the website around a post: the post's own where the website has a blog in it, English otherwise. */
export const blogSiteLanguage = (language: string | undefined): SiteLanguage =>
  language === 'es' || language === 'fr' ? language : 'en'

export function blogWords(language: string | undefined): BlogWords {
  return language === 'es' ? es : language === 'fr' ? fr : language === 'ja' ? ja : en
}

/** A site link as the blog's frame writes it for that language (/es/pricing beside a Spanish post). */
export const blogLink = (path: string, language: string | undefined) => sitePath(path, blogSiteLanguage(language))

export const BLOG_LOCALES: Record<string, { date: string; og: 'en_US' | 'ja_JP' | 'es_ES' | 'fr_FR' }> = {
  en: { date: 'en-GB', og: 'en_US' },
  ja: { date: 'ja-JP', og: 'ja_JP' },
  es: { date: 'es-ES', og: 'es_ES' },
  fr: { date: 'fr-FR', og: 'fr_FR' },
}
