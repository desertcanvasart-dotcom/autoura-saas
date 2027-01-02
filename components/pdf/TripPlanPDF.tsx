import React from 'react'
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer'
import type { CompanyIdentity } from '@/lib/company-identity'
import { QuoteHeader, QuoteFooter, quotePalette, QUOTE_FOOTER_SPACE } from './QuoteLetterhead'
import { quotePdfFont } from '@/lib/pdf/quote-fonts'
import { dayDates, type PlanDay } from '@/lib/trip-plans/core'
import { planDate, planOptionName, planWords, type PlanWords } from '@/lib/customer-language/trip-plan-words'
import { snapshotFacts, snapshotOptions, type PlanSnapshot } from '@/lib/trip-plans/send'

// ============================================
// The trip plan as a PDF — the days, no price
// ============================================
// docs/plans/TRIP-PLAN-FIRST.md, stage B. The company's letterhead (as the
// quote PDF), the facts, then each day: city, what is seen, travel, meals and
// where they sleep. Made from the snapshot that was sent, never the live plan.

const makeStyles = ({ main, light }: { main: string; light: string }, font: string | string[]) => StyleSheet.create({
  page: { padding: 40, paddingBottom: QUOTE_FOOTER_SPACE, fontSize: 10, fontFamily: font, color: '#111827' },
  intro: { fontSize: 10, color: '#374151', marginBottom: 12, lineHeight: 1.5 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: light, borderRadius: 4, padding: 10, marginBottom: 16 },
  fact: { width: '50%', marginBottom: 4 },
  factLabel: { fontSize: 8, color: '#6b7280', textTransform: 'uppercase' },
  factValue: { fontSize: 10, color: '#111827' },
  day: { marginBottom: 12, paddingBottom: 10, borderBottom: '0.5 solid #e5e7eb' },
  dayHead: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 4 },
  dayNum: { fontSize: 9, color: main, fontWeight: 'bold', width: 60 },
  dayTitle: { fontSize: 12, fontWeight: 'bold', flex: 1 },
  dayDate: { fontSize: 8, color: '#6b7280', marginLeft: 60, marginBottom: 4 },
  text: { fontSize: 10, color: '#374151', lineHeight: 1.5, marginLeft: 60 },
  line: { fontSize: 9, color: '#374151', marginLeft: 60, marginTop: 2 },
  lineLabel: { color: '#6b7280' },
  option: { fontSize: 13, fontWeight: 'bold', color: main, marginTop: 6, marginBottom: 8, paddingBottom: 4, borderBottom: `1 solid ${main}` },
})

export default function TripPlanPDF({ snapshot, company, reference }: { snapshot: PlanSnapshot; company: CompanyIdentity; reference: string }) {
  const w = planWords(snapshot.language)
  const font = quotePdfFont(snapshot.language ?? null)
  const st = makeStyles(quotePalette(company), font)
  const facts = snapshotFacts(snapshot)
  const all = snapshotOptions(snapshot)
  return (
    <Document title={snapshot.name} author={company.name || undefined}>
      <Page size="A4" style={st.page}>
        <QuoteHeader company={company} title={w.pdfTitle} number={snapshot.name} date={reference} font={font} />
        <Text style={st.intro}>
          {all.length > 1 ? w.pdfOptions(snapshot.firstName, all.length) : w.pdfPlan(snapshot.firstName)}
          {/* Here, not after the days, where it could take a last page alone. */}
          {` ${w.pdfNoPrice}`}
        </Text>
        {facts.length > 0 && (
          <View style={st.facts}>
            {facts.map(f => (
              <View key={f.label} style={st.fact}>
                <Text style={st.factLabel}>{f.label}</Text>
                <Text style={st.factValue}>{f.value}</Text>
              </View>
            ))}
          </View>
        )}
        {all.map((o, k) => (
          <View key={k} break={k > 0}>
            {all.length > 1 && <Text style={st.option}>{planOptionName(o, k, w)} · {w.days(o.days.length)}</Text>}
            <Days days={o.days} startDate={snapshot.startDate} st={st} w={w} />
          </View>
        ))}
        <QuoteFooter company={company} pageLabel={w.page} font={font} />
      </Page>
    </Document>
  )
}

function Days({ days, startDate, st, w }: { days: PlanDay[]; startDate: string | null; st: ReturnType<typeof makeStyles>; w: PlanWords }) {
  const dates = dayDates(startDate, days.length)
  return (
    <>
      {days.map((d, i) => {
          const meals = (['breakfast', 'lunch', 'dinner'] as const).filter(m => d.meals[m]).map(m => w[m])
          const night = d.overnight || (i < days.length - 1 ? d.city : '')
          return (
            <View key={i} style={st.day} wrap={false}>
              <View style={st.dayHead}>
                <Text style={st.dayNum}>{w.pdfDay(i + 1)}</Text>
                <Text style={st.dayTitle}>{d.title || d.city || w.freeDay}</Text>
              </View>
              {dates[i] ? <Text style={st.dayDate}>{planDate(dates[i], w)}{d.city ? ` · ${d.city}` : ''}</Text> : d.city ? <Text style={st.dayDate}>{d.city}</Text> : null}
              {d.description ? <Text style={st.text}>{d.description}</Text> : null}
              {d.sights.length > 0 && <Text style={st.line}><Text style={st.lineLabel}>{w.visits} </Text>{d.sights.join(w.comma)}</Text>}
              {d.travel ? <Text style={st.line}><Text style={st.lineLabel}>{w.travel} </Text>{d.travel}</Text> : null}
              {meals.length > 0 && <Text style={st.line}><Text style={st.lineLabel}>{w.meals} </Text>{meals.join(w.comma)}</Text>}
              {night ? <Text style={st.line}><Text style={st.lineLabel}>{w.nightIn} </Text>{night}</Text> : null}
            </View>
          )
        })}
    </>
  )
}
