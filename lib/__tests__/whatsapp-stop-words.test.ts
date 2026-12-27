import { describe, it, expect } from 'vitest'
import { stopNotice, stopRequest } from '../whatsapp-stop-words'

describe('asking us to stop', () => {
  it.each([
    ['STOP', null], ['stop.', null], [' Stop! 🙏 ', null], ['Stop promotions', null],
    ['Unsubscribe', 'en'], ["Don’t contact me", 'en'], ['BAJA', 'es'], ['No quiero más mensajes', 'es'],
    ['Désabonner', 'fr'], ['Abmelden', 'de'], ['配信停止', 'ja'], ['ストップ', 'ja'], ['Отписаться', 'ru'],
    ['退订', 'zh'], ['수신거부', 'ko'], ['إلغاء الاشتراك', 'ar'], ['توقّف', 'ar'],
  ])('%s', (text, language) => {
    expect(stopRequest(text)).toEqual({ words: text.trim(), language })
  })

  it.each([
    '', null, undefined, 'Can we stop in Luxor on day 3?', 'cancel', 'Cancel my booking', 'Please stop the car at the hotel',
    'non-stop flight', 'stop 2', 'Bajamos en El Cairo', 'Arrêtez-vous à Edfou ?', 'ストップオーバーはできますか', 'x'.repeat(500),
  ])('not: %s', text => {
    expect(stopRequest(text)).toBeNull()
  })

  it('the answer names the company, and says how to come back', () => {
    expect(stopNotice('en', 'Nile Co')).toBe('You will not get any more WhatsApp messages from Nile Co. If you change your mind, just write to us here.')
    expect(stopNotice('ar', 'Nile Co')).toContain('Nile Co')
    expect(stopNotice('en', ' ')).toContain('from us')
  })
})
