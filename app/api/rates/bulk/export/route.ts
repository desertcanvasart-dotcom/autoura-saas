import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { roleDenied } from '@/lib/api-role-gate'
import { requireAuth } from '@/lib/supabase-server'
import { RATE_TABLE_CONFIGS, getExportHeaders, getTemplateHeaders, buildTemplateRow, exportCellValue, propertyLinkFor } from '@/lib/bulk-rate-service'
import type { Database } from '@/types/database.types'
import { usesOneSheet, oneSheetHeaders, oneSheetTemplateRows, buildOneSheetRows } from '@/lib/rates/rate-sheet'
import { loadVocabulary } from '@/lib/vocabulary-server'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import Papa from 'papaparse'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
    const denied = roleDenied(authResult.role, 'manage')
    if (denied) return denied
    const { supabase, tenant_id } = authResult
    if (!supabase) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })

    const table = request.nextUrl.searchParams.get('table')
    if (!table || !RATE_TABLE_CONFIGS[table]) {
      return NextResponse.json({ success: false, error: `Invalid table. Supported: ${Object.keys(RATE_TABLE_CONFIGS).join(', ')}` }, { status: 400 })
    }

    const config = RATE_TABLE_CONFIGS[table]
    // `template=1` returns the headers plus one filled-in example row.
    // Without it, exporting an EMPTY rate table produced a completely blank
    // file — Papa returns "" for zero rows, headers and all — so the one
    // moment somebody most needs to know the format (their first import,
    // before any data exists) was the moment the system told them nothing.
    if (request.nextUrl.searchParams.get('template') === '1') {
      // Hotels and cruises: the one sheet, one example property with two
      // periods (lib/rates/rate-sheet.ts).
      const oneSheet = usesOneSheet(table)
      const fields = oneSheet ? oneSheetHeaders(config, { template: true }) : getTemplateHeaders(config)
      const csv = Papa.unparse({
        fields,
        data: (oneSheet ? oneSheetTemplateRows(config, buildTemplateRow(config)) : [buildTemplateRow(config)])
          .map(r => fields.map(f => r[f] ?? '')),
      })
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${table}_template.csv"`,
        },
      })
    }

    const headers = getExportHeaders(config)

    // Config keys are live table names; the guard above proves membership,
    // which the Record<string, ...> config type cannot express.
    // config.tableName, not the raw key: the fixed_costs config maps to the
    // fixed_daily_costs table.
    const tableName = config.tableName as keyof Database['public']['Tables']

    // This tenant's OWN rows. RLS also shows the shared catalogue (entrance
    // fees, flights, trains, tipping …), and exporting those then importing
    // the sheet made a tenant copy of every shared row — the import matches
    // only the tenant's own rates.
    // select('*') + header mapping, never select(headers.join(',')): naming a
    // column the database does not have yet (e.g. rate_currency before
    // migration 295) would 500 the whole export.
    interface DynamicOrdered {
      order(column: string, opts: { ascending: boolean }): DynamicOrdered
      range(from: number, to: number): PromiseLike<{
        data: Record<string, unknown>[] | null
        error: { message: string } | null
      }>
    }
    interface DynamicQuery {
      select(columns: string): { eq(column: string, value: string): DynamicOrdered }
    }
    // Paged: a plain select stops at PostgREST's 1000-row cap, so a table of
    // 1,400 rates exported 1,000 with no warning (documents audit, round 12).
    // id breaks created_at ties so no row falls between two pages.
    const { data, error } = await fetchAllPages((from, to) =>
      (supabase.from(tableName) as unknown as DynamicQuery)
        .select('*')
        .eq('tenant_id', tenant_id)
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .range(from, to)
    )

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    // supplier_code lives on suppliers, not on the rate row, so fill it in by
    // joining: one RLS-scoped query for the codes of every supplier referenced
    // here, keyed back onto each row. This is what lets a rate exported here
    // re-link to a supplier in the sibling install by its portable code. A
    // separate lookup, not a PostgREST embed, so a table without a supplier FK
    // relationship can't fail the whole export.
    if (headers.includes('supplier_code')) {
      const supplierIds = [...new Set((data || []).map(r => r.supplier_id).filter(Boolean))] as string[]
      const codeById = new Map<string, string>()
      if (supplierIds.length > 0) {
        const { data: sup } = await (supabase
          .from('suppliers') as unknown as {
            select(c: string): { in(c: string, v: string[]): PromiseLike<{ data: Array<{ id: string; supplier_code: string | null }> | null }> }
          })
          .select('id, supplier_code')
          .in('id', supplierIds)
        for (const s of sup || []) if (s.supplier_code) codeById.set(s.id, s.supplier_code)
      }
      for (const row of data || []) {
        ;(row as Record<string, unknown>).supplier_code = row.supplier_id ? codeById.get(row.supplier_id as string) ?? '' : ''
      }
    }

    // The property behind the rate — WHICH train, WHICH ship. Hotels and
    // cruises spell it on the rate row already; trains keep it only on
    // supplier_properties, so without this join the exported file has no trace
    // of the train at all and a re-import cannot put it back (2026-09-14).
    // Separate lookup, not a PostgREST embed, for the same reason as the
    // supplier codes above: a missing FK must cost the name, never the export.
    const propertyLink = propertyLinkFor(table)
    if (propertyLink?.virtual) {
      const propertyIds = [...new Set((data || []).map(r => r.property_id).filter(Boolean))] as string[]
      const nameById = new Map<string, string>()
      if (propertyIds.length > 0) {
        const { data: props } = await (supabase
          .from('supplier_properties') as unknown as {
            select(c: string): { in(c: string, v: string[]): PromiseLike<{ data: Array<{ id: string; name: string }> | null }> }
          })
          .select('id, name')
          .in('id', propertyIds)
        for (const prop of props || []) nameById.set(prop.id, prop.name)
      }
      for (const row of data || []) {
        ;(row as Record<string, unknown>)[propertyLink.nameColumn] =
          row.property_id ? nameById.get(row.property_id as string) ?? '' : ''
      }
    }

    // Hotels and cruises: ONE sheet — a row per dated period, the property's
    // details repeated on each (operator, 2026-09-24: a hotel with five
    // periods exported as one). lib/rates/rate-sheet.ts; Import reads it back.
    if (usesOneSheet(table)) {
      const vocab = await loadVocabulary(supabase, 'rate_season')
      const labelByKey = new Map(vocab.map(v => [v.key, v.label]))
      const fields = oneSheetHeaders(config)
      const sheetRows = buildOneSheetRows(
        (data || []) as Record<string, unknown>[], config,
        (row, column) => exportCellValue(table, row, column),
        key => labelByKey.get(key) ?? key,
      )
      const csv = Papa.unparse({ fields, data: sheetRows.map(r => fields.map(f => r[f] ?? '')) })
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${table}_export_${new Date().toISOString().split('T')[0]}.csv"`,
        },
      })
    }

    // exportCellValue reads a cell's column OR its alias partner, so a hotel
    // saved through the form (engine family only) exports real numbers.
    const rows = (data || []).map(row =>
      Object.fromEntries(headers.map(h => [h, exportCellValue(table, row, h) ?? '']))
    )
    const csv = Papa.unparse(rows, { columns: headers })

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${table}_export_${new Date().toISOString().split('T')[0]}.csv"`,
      },
    })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
