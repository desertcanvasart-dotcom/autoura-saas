import { describe, it, expect } from 'vitest'
import { groupToursEmailHtml, groupToursSettings, groupToursUrl, readGroupToursReply, buildGroupToursPrompt, DEFAULT_GROUP_TOURS_MESSAGE } from '@/lib/group-tours/reply'

const URL_ = 'https://sawa.tours'
const answer = (reply: string, asks: unknown = true) => JSON.stringify({ asks_group_day_tour: asks, reply })

describe('the website address', () => {
  it('is made a full https link', () => {
    expect(groupToursUrl('sawa.tours')).toBe(URL_)
    expect(groupToursUrl(' https://sawa.tours/ ')).toBe(URL_)
    expect(groupToursUrl('https://sawa.tours/departures')).toBe('https://sawa.tours/departures')
  })
  it('refuses what is not a web address', () => {
    for (const bad of ['', 'sawa tours', 'http://sawa.tours', 'javascript:alert(1)', 'localhost', 'https://a:b@sawa.tours', null]) {
      expect(groupToursUrl(bad), String(bad)).toBeNull()
    }
  })
})

describe('the settings', () => {
  it('are nothing while off, or on with no website', () => {
    expect(groupToursSettings(null)).toBeNull()
    expect(groupToursSettings({ group_tours_reply_enabled: false, group_tours_url: URL_ })).toBeNull()
    expect(groupToursSettings({ group_tours_reply_enabled: true, group_tours_url: null })).toBeNull()
  })
  it('use the built-in text until the company writes its own', () => {
    expect(groupToursSettings({ group_tours_reply_enabled: true, group_tours_url: URL_ })?.message).toBe(DEFAULT_GROUP_TOURS_MESSAGE)
    expect(groupToursSettings({ group_tours_reply_enabled: true, group_tours_url: URL_, group_tours_message: 'Ours' })?.message).toBe('Ours')
  })
  it('reach the prompt', () => {
    const { system } = buildGroupToursPrompt({ businessName: 'Acme', channel: 'whatsapp', settings: { url: URL_, message: 'Ours' }, transcript: '', message: 'hi' })
    expect(system).toContain('Ours')
    expect(system).toContain(URL_)
  })
})

describe('what may go out unread', () => {
  it('a reply with our link, once', () => {
    for (const end of ['', '.', '/', '! See you', '? Yes']) {
      expect(readGroupToursReply(answer(`Have a look: ${URL_}${end}`), URL_), end).toBe(`Have a look: ${URL_}${end}`)
    }
    expect(readGroupToursReply('```json\n' + answer(`Here: ${URL_}`) + '\n```', URL_)).toBe(`Here: ${URL_}`)
  })
  it('nothing when it is not a group day tour, or not clearly one', () => {
    expect(readGroupToursReply(answer(`Here: ${URL_}`, false), URL_)).toBeNull()
    expect(readGroupToursReply(answer(`Here: ${URL_}`, 'true'), URL_)).toBeNull()
    expect(readGroupToursReply('Sure! https://sawa.tours', URL_)).toBeNull()
    expect(readGroupToursReply('null', URL_)).toBeNull()
  })
  it('never another address, a price, or a reply without the link', () => {
    for (const bad of [
      'Come and join us!', `${URL_}.evil.com`, `${URL_}/free-tour`, `${URL_} or https://other.com`, `${URL_} or www.other.com`,
      `${URL_} or write to me@x.com`, `${URL_} only $20`, `${URL_} for 20 euros`, `${URL_} with 10% off`, `${URL_} ${URL_}`, `${URL_} ${'a'.repeat(1600)}`,
    ]) expect(readGroupToursReply(answer(bad), URL_), bad.slice(0, 60)).toBeNull()
  })
})

describe('the email body', () => {
  it('escapes the text and links only the website', () => {
    expect(groupToursEmailHtml(`Hi <b>\n\nSee ${URL_}\nBye`, URL_)).toBe(`<p>Hi &lt;b&gt;</p><p>See <a href="${URL_}">${URL_}</a><br>Bye</p>`)
  })
})
