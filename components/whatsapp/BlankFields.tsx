'use client'
// What Autoura puts in each blank of a WhatsApp template.
import { TEMPLATE_FIELDS, purposeInfo, type TemplateField, type TemplatePurpose } from '@/lib/whatsapp-templates'
import { useI18n } from '@/components/i18n/LanguageProvider'

export default function BlankFields({ purpose, count, value, onChange, disabled }: {
  purpose: TemplatePurpose
  count: number
  value: readonly (TemplateField | '')[]
  onChange: (fields: (TemplateField | '')[]) => void
  disabled?: boolean
}) {
  const { t } = useI18n()
  if (count === 0) return null
  const all = Array.from({ length: count }, (_, i) => value[i] ?? '')
  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-700">{t('What goes in each blank:')}</p>
      {all.map((field, i) => (
        <label key={i} className="flex items-center gap-2 text-xs text-gray-700">
          <code className="w-10 shrink-0">{`{{${i + 1}}}`}</code>
          <select
            value={field}
            disabled={disabled}
            onChange={e => onChange(all.map((f, j) => (j === i ? (e.target.value as TemplateField | '') : f)))}
            className="min-w-0 flex-1 px-3 py-1.5 text-sm border border-gray-200 rounded-lg bg-white"
          >
            <option value="">{t('Choose…')}</option>
            {purposeInfo(purpose).fields.map(f => <option key={f} value={f}>{t(TEMPLATE_FIELDS[f])}</option>)}
          </select>
        </label>
      ))}
    </div>
  )
}
