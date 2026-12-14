import React from 'react'
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer'
import type { CompanyIdentity } from '@/lib/company-identity'
import { QuoteHeader, QuoteFooter, quotePalette, QUOTE_FOOTER_SPACE } from './QuoteLetterhead'
import { quotePdfFont } from '@/lib/pdf/quote-fonts'
import { dayDates, shortDate } from '@/lib/trip-plans/core'
import { snapshotFacts, type PlanSnapshot } from '@/lib/trip-plans/send'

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
  next: { marginTop: 10, padding: 10, borderLeft: `2 solid ${main}`, fontSize: 10, color: '#374151' },
})

export default function TripPlanPDF({ snapshot, company, reference }: { snapshot: PlanSnapshot; company: CompanyIdentity; reference: string }) {
  const font = quotePdfFont(null)
  const st = makeStyles(quotePalette(company), font)
  const dates = dayDates(snapshot.startDate, snapshot.days.length)
  const facts = snapshotFacts(snapshot)
  return (
    <Document title={snapshot.name} author={company.name || undefined}>
      <Page size="A4" style={st.page}>
        <QuoteHeader company={company} title="Trip plan" number={snapshot.name} date={reference} font={font} />
        <Text style={st.intro}>
          {snapshot.firstName ? `Dear ${snapshot.firstName}, here` : 'Here'} is the plan for your trip, day by day. Tell us if it works for you, or what you would like to change.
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
        {snapshot.days.map((d, i) => {
          const meals = (['breakfast', 'lunch', 'dinner'] as const).filter(m => d.meals[m])
          const night = d.overnight || (i < snapshot.days.length - 1 ? d.city : '')
          return (
            <View key={i} style={st.day} wrap={false}>
              <View style={st.dayHead}>
                <Text style={st.dayNum}>DAY {i + 1}</Text>
                <Text style={st.dayTitle}>{d.title || d.city || 'Free day'}</Text>
              </View>
              {dates[i] ? <Text style={st.dayDate}>{shortDate(dates[i])}{d.city ? ` · ${d.city}` : ''}</Text> : d.city ? <Text style={st.dayDate}>{d.city}</Text> : null}
              {d.description ? <Text style={st.text}>{d.description}</Text> : null}
              {d.sights.length > 0 && <Text style={st.line}><Text style={st.lineLabel}>Visits: </Text>{d.sights.join(', ')}</Text>}
              {d.travel ? <Text style={st.line}><Text style={st.lineLabel}>Travel: </Text>{d.travel}</Text> : null}
              {meals.length > 0 && <Text style={st.line}><Text style={st.lineLabel}>Meals: </Text>{meals.join(', ')}</Text>}
              {night ? <Text style={st.line}><Text style={st.lineLabel}>Night in: </Text>{night}</Text> : null}
            </View>
          )
        })}
        <Text style={st.next}>There is no price yet: we will send it as soon as the plan suits you.</Text>
        <QuoteFooter company={company} font={font} />
      </Page>
    </Document>
  )
}
