import { NETWORK_CITIES } from '@/lib/supplier-network-lists'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import {
  DICTIONARY_AREAS, UI_LANGUAGES, durationIn, percentSign, resolveUiLanguage, translate, translatePlural,
  type Dictionary, type UiLanguage,
} from '@/lib/i18n/core'
import { TRIP_WORDS_EN } from '@/lib/customer-language/trip-words'
import { FLIGHT_WORDS } from '@/lib/flights/flight'
import { formatAmount, formatDate } from '@/lib/i18n/format'
import {
  MAIN_NAV, SETTINGS_NAV, RATE_GROUPS, JUMP_ONLY_PAGES, PLATFORM_ADMIN_LINK, SETTINGS_LINK, settingsItems,
} from '@/lib/nav/config'

const ROOT = join(__dirname, '../..')

/**
 * Screens that are fully translated. Add a file here when it is done: from then
 * on English typed straight into it fails this test.
 */
const TRANSLATED = [
  'app/staff/[token]/page.tsx', 'app/staff/[token]/TapButtons.tsx', 'app/reply/[token]/page.tsx', 'app/reply/[token]/ReplyButtons.tsx',
  'app/supplier/[token]/page.tsx', 'app/supplier-home/page.tsx', 'app/supplier-home/NetworkJoin.tsx', 'app/supplier-home/SignOutButton.tsx',
  'app/supplier-login/page.tsx', 'app/supplier-login/SignInForm.tsx', 'components/supplier/SupplierAgencyView.tsx',
  'app/error.tsx', 'app/global-error.tsx', 'components/NotFoundPage.tsx', 'app/invite/accept/page.tsx', 'app/signup/signup-content.tsx',
  'app/onboarding/onboarding-content.tsx', 'app/onboarding/steps/WelcomeStep.tsx', 'app/onboarding/steps/BusinessStep.tsx',
  'app/onboarding/steps/VocabularyStep.tsx', 'app/onboarding/steps/BrandingStep.tsx', 'app/onboarding/steps/TeamSetupStep.tsx',
  'app/onboarding/steps/QuickTourStep.tsx', 'app/onboarding/steps/CompleteStep.tsx', 'app/cash/[token]/CashForm.tsx',
  'app/documents/contract/[id]/page.tsx',
  'app/dashboard/page.tsx',
  'app/dashboard/NeedsAttention.tsx',
  'app/dashboard/ExpiringContracts.tsx',
  'app/components/TodayOnTheGround.tsx',
  'app/copilot/page.tsx',
  'components/copilot/CopilotReviewPanel.tsx',
  'components/copilot/CopilotThreadList.tsx',
  'components/copilot/CopilotContextCard.tsx',
  'components/copilot/PricesUsed.tsx',
  'components/copilot/UnknownPrices.tsx',
  'app/inbox/page.tsx',
  'app/inbox/_views/EmailView.tsx',
  'app/inbox/_views/AllChannelsView.tsx',
  'components/inbox/ChatRequestBar.tsx',
  'components/inbox/ComposeCopilot.tsx',
  'components/inbox/ComposeModal.tsx',
  'components/inbox/EmailPolishBar.tsx',
  'components/whatsapp/PolishBar.tsx',
  'components/NotificationBell.tsx',
  'app/notifications/page.tsx',
  'app/inbox/_views/WhatsAppView.tsx',
  'components/whatsapp/ChatMenu.tsx',
  'components/whatsapp/FollowUpNotice.tsx',
  'components/whatsapp/MessageBox.tsx',
  'components/whatsapp/MessageMedia.tsx',
  'components/whatsapp/VoiceRecorder.tsx',
  'components/CopilotSuggestPanel.tsx',
  'components/inbox/NotOnTeamNotice.tsx',
  'components/inbox/EmailPreview.tsx',
  'components/inbox/FolderDialogs.tsx',
  'components/inbox/MoveMenu.tsx',
  'components/inbox/ParseChoice.tsx',
  'components/inbox/RecipientInput.tsx',
  'components/inbox/RulesPanel.tsx',
  'components/inbox/SaidYes.tsx',
  'components/inbox/ScheduledList.tsx',
  'components/inbox/ThreadView.tsx',
  'components/inbox/TranslatableEmail.tsx',
  'components/email/RichTextEditor.tsx',
  'components/unified/ChannelBadge.tsx',
  'app/communications/page.tsx', 'components/unified/UnifiedConversationList.tsx', 'components/unified/UnifiedMessageThread.tsx',
  'components/unified/EmailReplyComposer.tsx', 'app/contexts/ToastContext.tsx',
  'components/unified/EmailAttachments.tsx',
  'components/unified/UnifiedConversationComposer.tsx',
  'components/unified/WebsiteCompose.tsx',
  'components/AttachmentList.tsx',
  'components/ClientLinkButton.tsx',
  'app/concierge-briefs/page.tsx',
  'app/concierge-briefs/BriefDetailDrawer.tsx',
  'app/publish/page.tsx',
  'app/publish/look/page.tsx',
  'app/publish/look/AboutParts.tsx',
  'app/publish/pages/[id]/page.tsx',
  'app/publish/domains/page.tsx',
  'app/publish/embed/page.tsx',
  'app/publish/reviews/page.tsx',
  'app/settings/seats/page.tsx',
  'app/settings/agents/page.tsx',
  'app/settings/profile/page.tsx',
  'app/settings/email/page.tsx',
  'app/settings/notifications/page.tsx',
  'app/settings/company/page.tsx',
  'app/settings/customer-page/page.tsx',
  'app/settings/billing/page.tsx',
  'app/settings/approvals/page.tsx',
  'app/settings/email/_views/SignaturesView.tsx',
  'app/settings/billing/invoices/page.tsx',
  'app/settings/billing/plans/page.tsx',
  'app/settings/billing/usage/page.tsx',
  'components/account/CompanyDataCard.tsx',
  'components/account/YourDataCard.tsx',
  'components/settings/SendingDomainCard.tsx',
  'components/settings/SettingsUI.tsx',
  'components/unified/RichReplyEditor.tsx',
  'app/rates/activities/activity-rates-content.tsx',
  'app/rates/activities/page.tsx',
  'app/rates/airport-services/page.tsx',
  'app/rates/attractions/attractions-content.tsx',
  'app/rates/attractions/page.tsx',
  'app/rates/flights/flights-content.tsx',
  'app/rates/flights/page.tsx',
  'app/rates/guides/guide-rates-content.tsx',
  'app/rates/guides/page.tsx',
  'app/rates/hotel-services/page.tsx',
  'app/rates/meals/meal-rates-content.tsx',
  'app/rates/meals/page.tsx',
  'app/rates/sleeping-train/page.tsx',
  'app/rates/sleeping-train/sleeping-train-rates-content.tsx',
  'app/rates/tipping/page.tsx',
  'app/rates/trains/page.tsx',
  'app/rates/trains/train-rates-content.tsx',
  'app/rates/transportation/page.tsx',
  'app/rates/transportation/transportation-content.tsx',
  'app/components/ActivityTiersEditor.tsx',
  'components/maps/SitePins.tsx',
  'components/maps/SitePhotos.tsx',
  'app/components/BulkRateImportExport.tsx',
  'app/components/RatePeriodsEditor.tsx',
  'app/components/PreferredStar.tsx',
  'app/components/RateCurrencyField.tsx',
  'components/maps/ZoneSuggestionHint.tsx',
  'app/rates/page.tsx',
  'app/rates/hotels/hotels-content.tsx',
  'app/rates/cruises/page.tsx',
  'app/rates/land-packages/page.tsx',
  'app/rates/fixed-costs/page.tsx',
  'app/rates/check/page.tsx',
  'app/rates/hotels/read-sheet/page.tsx',
  'app/rates/cruises/read-sheet/page.tsx',
  'components/rates/PricingBasisField.tsx',
  'components/rates/RatePeriodLines.tsx',
  'components/rates/sheet-reader/CruiseCheck.tsx',
  'components/rates/sheet-reader/HotelCheck.tsx',
  'components/rates/sheet-reader/ReaderFrame.tsx',
  'components/rates/sheet-reader/SheetCompare.tsx',
  'components/rates/sheet-reader/SheetOriginalView.tsx',
  'components/rates/sheet-reader/SheetParts.tsx',
  'components/rates/sheet-reader/SheetSource.tsx',
  'components/rates/sheet-reader/ui.tsx',
  'app/rates/extras/page.tsx',
  'app/tours/tours-browser-page.tsx',
  'app/tours/[code]/page.tsx',
  'app/tours/variations/[id]/options/page.tsx',
  'app/tours/manage/TourManagerContent.tsx',
  'components/tours/useTourWords.ts',
  'app/resources/page.tsx',
  'app/airport-staff/airport-staff-content.tsx',
  'app/restaurants/restaurants-content.tsx',
  'app/profit-loss/page.tsx',
  'app/profit-loss/[id]/page.tsx',
  'app/reports/page.tsx',
  'app/reports/_views/AnalyticsView.tsx',
  'app/reports/_views/BookedChart.tsx',
  'app/reports/_views/CopilotView.tsx',
  'app/reports/_views/FinanceView.tsx',
  'app/reports/_views/FollowUps.tsx',
  'app/reports/_views/NeedsAttention.tsx',
  'app/reports/_views/PastClients.tsx',
  'app/reports/_views/ReplyTimes.tsx',
  'app/reports/_views/SalesFunnel.tsx',
  'app/reports/_views/parts.tsx',
  'components/reports/useReportWords.ts',
  'app/documents/page.tsx',
  'app/documents/supplier/page.tsx',
  'app/documents/supplier/[id]/page.tsx',
  'app/documents/supplier/[id]/edit/page.tsx',
  'components/documents/useDocumentWords.ts',
  'app/calendar/page.tsx',
  'app/ops/page.tsx',
  'components/PushToggle.tsx',
  'components/Sidebar.tsx',
  'components/nav/TopBar.tsx',
  'components/nav/SettingsFrame.tsx',
  'components/nav/CommandPalette.tsx',
  'components/ConfirmDialog.tsx',
  'components/SupportChatWidget.tsx',
  'components/account/ClosureBanner.tsx',
  'components/auth/ResendConfirmation.tsx',
  'components/i18n/LanguageSetting.tsx',
  'app/login/login-content.tsx',
  'app/forgot-password/page.tsx',
  'app/reset-password/page.tsx',
  'app/sales-board/page.tsx',
  'app/sales-board/CardMenu.tsx',
  'app/sales-board/CasePanel.tsx',
  'app/sales-board/NewRequestDialog.tsx',
  'app/sales-board/QuietList.tsx',
  'app/sales-board/RequestActions.tsx',
  'app/sales-board/WorkingHoursDialog.tsx',
  'app/trip-plans/page.tsx',
  'app/trip-plans/new/page.tsx',
  'app/trip-plans/[id]/page.tsx',
  'components/trip-plans/ClientField.tsx',
  'components/trip-plans/NewPlanDialog.tsx',
  'components/trip-plans/PlanSendings.tsx',
  'components/trip-plans/SendPlanDialog.tsx',
  'components/inbox/RequestCard.tsx',
  'components/AssigneeSelect.tsx',
  'components/LoadError.tsx',
  'components/quotes/QuoteLanguageCard.tsx',
  'app/quotes/page.tsx',
  'app/quotes/_views/B2CQuotesView.tsx',
  'app/quotes/_views/B2BQuotesView.tsx',
  'app/quotes/b2c/[id]/page.tsx',
  'app/quotes/b2b/[id]/page.tsx',
  'app/quotes/b2c/[id]/edit/page.tsx',
  'app/quotes/b2b/[id]/edit/page.tsx',
  'components/quotes/ConvertToBookingButton.tsx',
  'components/quotes/HotelNamesToggle.tsx',
  'components/quotes/PricingTable.tsx',
  'components/quotes/QuoteListViews.tsx',
  'components/quotes/QuotePageLinkCard.tsx',
  'components/quotes/QuotePageParts.tsx',
  'components/quotes/QuoteSaleCard.tsx',
  'components/quotes/QuoteVariantsCard.tsx',
  'components/quotes/SendQuoteDialog.tsx',
  'components/quotes/StatusManager.tsx',
  'components/quotes/TripWritingCard.tsx',
  'components/list/ListControls.tsx',
  'components/nav/UrlTabs.tsx',
  'components/pricing/DayBand.tsx',
  'components/inbox/AppEmailPreview.tsx',
  'components/inbox/EmailPreviewFrame.tsx',
  'app/bookings/page.tsx',
  'app/bookings/[id]/page.tsx',
  'components/BookingExtrasPanel.tsx',
  'components/booking/BookingStatusControl.tsx',
  'components/booking/BookingSuppliersPanel.tsx',
  'components/booking/ChatBookingBar.tsx',
  'components/booking/ClientDayMessage.tsx',
  'components/booking/CoverLinePicker.tsx',
  'components/booking/LineHistory.tsx',
  'components/booking/LineWhenWhere.tsx',
  'components/booking/RequestByEmail.tsx',
  'components/booking/RequestOnWhatsApp.tsx',
  'components/booking/ReviewRequestDialog.tsx',
  'components/booking/RoomingPanel.tsx',
  'components/booking/TripCashPanel.tsx',
  'components/booking/TripCheckCard.tsx',
  'components/bookings/BookingListViews.tsx',
  'components/flights/FlightsForm.tsx',
  'components/nav/TripNav.tsx',
  'app/itineraries/page.tsx',
  'app/pricing-grid/page.tsx',
  'app/pricing-grid/components/BigGroupVehicles.tsx',
  'app/pricing-grid/components/ChildSlotPrices.tsx',
  'app/pricing-grid/components/ClientInfoBar.tsx',
  'app/pricing-grid/components/DayRow.tsx',
  'app/pricing-grid/components/GridHeader.tsx',
  'app/pricing-grid/components/GridSummary.tsx',
  'app/pricing-grid/components/InputPanel.tsx',
  'app/pricing-grid/components/MoreMenu.tsx',
  'app/pricing-grid/components/RequestChecklist.tsx',
  'app/pricing-grid/components/SlotRow.tsx',
  'components/day-blocks/BlockPicker.tsx',
  'components/day-blocks/SaveAsBlockDialog.tsx',
  'components/pricing/MarkupByType.tsx',
  'components/pricing/ChildRules.tsx',
  'app/b2b/calculator/[id]/page.tsx',
  'app/b2b/partners/page.tsx',
  'app/itineraries/new/page.tsx',
  'app/itineraries/[id]/page.tsx',
  'app/itineraries/[id]/edit/page.tsx',
  'components/itineraries/CancelTripDialog.tsx',
  'components/itineraries/CoverageGrid.tsx',
  'components/itineraries/InvoicesPayments.tsx',
  'components/itineraries/PickupDetailsDialog.tsx',
  'components/itineraries/ServiceSupplierSelect.tsx',
  'components/itineraries/TripCommissions.tsx',
  'components/itineraries/TripTasksCard.tsx',
  'components/ItineraryBookingAction.tsx',
  'components/AddExpenseFromItinerary.tsx',
  'components/expenses/ExpenseSupplierPicker.tsx',
  'components/tasks/TaskChecklist.tsx',
  'components/tasks/GenerateTasksButton.tsx',
  'components/unified/ComposeEmailModal.tsx',
  'app/components/ResourceAssignmentV2.tsx',
  'app/components/ItineraryPL.tsx',
  'app/components/GenerateDocumentsButton.tsx',
  'app/components/PDFPreviewModal.tsx',
  'app/components/ItineraryExpenses.tsx',
  'app/components/TripTimeline.tsx',
  'app/components/TravellerChat.tsx',
  'app/components/whatsapp/whatsapp-button.tsx',
  'app/invoices/page.tsx',
  'app/invoices/invoices-content.tsx',
  'app/invoices/_views/ReceivablesView.tsx',
  'app/invoices/[id]/page.tsx',
  'app/reminders/page.tsx',
  'app/payments/page.tsx',
  'app/payments/_views/PaymentsView.tsx',
  'app/payments/_views/ReceiptsView.tsx',
  'app/payments/new/page.tsx',
  'app/payments/record/page.tsx',
  'app/payments/[id]/page.tsx',
  'app/payments/[id]/edit/page.tsx',
  'app/documents/receipt/[id]/page.tsx',
  'app/documents/invoice/[id]/page.tsx',
  'app/supplier-bills/page.tsx',
  'app/supplier-bills/_views/ToPayView.tsx',
  'app/supplier-bills/_views/SupplierInvoicesView.tsx',
  'app/supplier-bills/_views/PayablesView.tsx',
  'app/supplier-invoices/[id]/page.tsx',
  'app/expenses/page.tsx',
  'app/expenses/[id]/page.tsx',
  'app/commissions/page.tsx',
  'app/clients/page.tsx',
  'app/clients/[id]/page.tsx',
  'app/clients/[id]/edit/page.tsx',
  'app/clients/new/page.tsx',
  'app/clients/past/page.tsx',
  'app/clients/duplicates/page.tsx',
  'components/ClientTimeline.tsx',
  'components/AddNoteModal.tsx',
  'components/AddFollowupModal.tsx',
  'components/LogCommunicationModal.tsx',
  'components/clients/ClientListViews.tsx',
  'app/suppliers/page.tsx',
  'app/suppliers/suppliers-content.tsx',
  'app/suppliers/_views/NetworkSuppliersView.tsx',
  'components/suppliers/ReconcileCodes.tsx',
  'components/SupplierPropertiesPanel.tsx',
  'components/SupplierDocumentsPanel.tsx',
  'components/SupplierPageLink.tsx',
  'components/SupplierNetworkProfile.tsx',
  'components/SupplierSignInRequests.tsx',
  'components/DaysOffEditor.tsx',
  'components/maps/PositionPicker.tsx',
  'components/CitySelect.tsx',
  'app/tasks/_views/TasksView.tsx',
  'app/tasks/_views/FollowupsView.tsx',
  'app/departures/_views/DeparturesListView.tsx',
  'app/departures/_views/CapacityView.tsx',
  'components/tasks/AgentRunControl.tsx',
  'components/tasks/RateRequestsPanel.tsx',
  'components/tasks/TaskWho.tsx',
  'app/settings/team/page.tsx',
  'app/settings/staff-directory/page.tsx',
  'app/settings/departments/page.tsx',
  'components/team/StaffViews.tsx',
  // Settings, part 2: prices, trip building, messaging, AI and content
  'components/SupplierSourcingSetting.tsx',
  'app/settings/pricing/page.tsx',
  'app/settings/destinations/page.tsx',
  'app/settings/zones/page.tsx',
  'app/settings/road-times/page.tsx',
  'app/settings/currencies/page.tsx',
  'app/settings/seasons/page.tsx',
  'app/settings/sales/page.tsx',
  'app/settings/supplier-network/page.tsx',
  'app/settings/day-blocks/page.tsx',
  'app/settings/attraction-names/page.tsx',
  'app/settings/vocabulary/page.tsx',
  'app/settings/google-drive/page.tsx',
  'app/settings/webhooks/page.tsx',
  'app/settings/whatsapp/page.tsx',
  'components/whatsapp/BlockedNumbersCard.tsx',
  'components/whatsapp/ConnectWhatsAppCard.tsx',
  'components/whatsapp/MetaTemplatesCard.tsx',
  'components/whatsapp/TemplatesCard.tsx',
  'components/whatsapp/WhatsAppUsageCard.tsx',
  'app/settings/writing-rules/page.tsx',
  'app/settings/content-library/page.tsx',
  'app/settings/content-library/[id]/page.tsx',
  'app/settings/ai-prompts/page.tsx',
  'app/settings/copilot-knowledge/page.tsx',
  'app/settings/copilot/page.tsx',
  'app/settings/message-templates/page.tsx',
  'components/whatsapp/BlankFields.tsx',
]

/** The same in every language: names, keys, examples. */
const SAME_EVERYWHERE = new Set(['Autoura', 'Autoura by Online Era', 'you@example.com', 'Esc', '⌘K', 'Ctrl K', '© {} Autoura by Online Era.', 'Autoura by Online Era.', 'WhatsApp', 'PayPal', 'Stripe', 'Tab', 'https://', 'john@example.com', 'recipient@example.com', 'https://drive.google.com/...', 'Africa/Cairo',
  'Authorization: Bearer …', 'aut_agent_', '· {} ms', 'KB', 'PDF', 'contact@company.com', 'hello@another-domain.com partner-office.com', 'trips.yourwebsite.com', 'https://…', 'https://example.com',
  // Codes, names of fields and units, the same in every language.
  'km', 'pax', 'IATA', 'MS', 'WINTER10', 'booking_follow_up', 'POST', 'HTTP {}{}', 'X-Autoura-Signature', 'X-Autoura-Signature: t=unix,v1=hex', '`${t}.${rawBody}`', 'X-Request-Id', 'https://www.youragency.com', 'tours.youragency.com', 'Nile & Co Travel S.A.E.', '/tours/', 'id', 'sequence', 'v1'])

/** Words that reach t() through a variable, so reading the code cannot find them. */
const FROM_SERVICES = [
  // What Publish says when saving fails, cut from the database's own words (lib/publish/admin-route.ts failureSaid).
  "Could not add the page's languages.",
  'Could not add the page.',
  "Could not add the pages' new languages.",
  'Could not change it.',
  'Could not change the main address.',
  'Could not make the key.',
  'Could not mark the draft approved.',
  'Could not point the page at the new version.',
  'Could not publish the version.',
  'Could not reject the draft.',
  'Could not remove the domain.',
  'Could not retire older drafts.',
  'Could not save the address.',
  "Could not save the domain's status.",
  'Could not save the domain.',
  'Could not save the draft.',
  'Could not save the edit.',
  'Could not save the languages.',
  'Could not save the look.',
  'Could not save the price.',
  'Could not save the questions.',
  'Could not save the tour details.',
  'Could not save.',
  "Could not set the page's address.",
  'The photo could not be uploaded.',
  'The photo was uploaded but could not be listed.',
  // Supabase's sign-in errors.
  'Invalid login credentials',
  'Email link is invalid or has expired',
  'User already registered',
  // The words every company starts with (migration 507). One it renamed shows as it wrote it.
  'Too expensive', 'No reply from the customer', 'Booked elsewhere', 'Dates not available', 'Not travelling now', "We don't offer it", 'Other',
  'Budget', 'Standard', 'Deluxe', 'Luxury',
  // The customer languages (lib/customer-language/languages.ts).
  'English', 'Spanish', 'French', 'German', 'Italian', 'Japanese', 'Portuguese', 'Dutch', 'Russian', 'Chinese', 'Korean', 'Not translated.',
  // The traveller's flight form, as the office reads it (components/flights/FlightsForm).
  ...FLIGHT_WORDS.map(k => TRIP_WORDS_EN[k]),
  // The cities a supplier picks (lib/supplier-network-lists).
  ...NETWORK_CITIES,
]

function sources(dir: string): string[] {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === '__tests__' || entry.name === 'node_modules' ? [] : sources(path)
    return /\.tsx?$/.test(entry.name) ? [path] : []
  })
}

const parse = (file: string) =>
  ts.createSourceFile(file, readFileSync(join(ROOT, file), 'utf8'), ts.ScriptTarget.Latest, true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)

const walk = (node: ts.Node, visit: (n: ts.Node) => void) => {
  visit(node)
  ts.forEachChild(node, child => walk(child, visit))
}

/** The strings an expression can be, through ?: || ?? and brackets. */
function literals(node: ts.Expression): string[] {
  if (ts.isStringLiteralLike(node)) return [node.text]
  if (ts.isTemplateExpression(node)) return [node.head.text + node.templateSpans.map(s => `{}${s.literal.text}`).join('')]
  if (ts.isConditionalExpression(node)) return [...literals(node.whenTrue), ...literals(node.whenFalse)]
  if (ts.isBinaryExpression(node)) {
    const op = node.operatorToken.kind
    if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
      return [...literals(node.left), ...literals(node.right)]
    }
    if (op === ts.SyntaxKind.AmpersandAmpersandToken) return literals(node.right)
    return []
  }
  if (ts.isParenthesizedExpression(node)) return literals(node.expression)
  return []
}

/** Every phrase the code hands to t(), tn() or msg(). */
function phrasesInCode() {
  const plain = new Set<string>()
  const plural = new Set<string>()
  for (const file of ['app', 'components', 'lib', 'hooks'].flatMap(sources)) {
    walk(parse(file), node => {
      if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression)) return
      const name = node.expression.text
      if ((name === 't' || name === 'msg') && node.arguments[0]) {
        literals(node.arguments[0]).forEach(s => plain.add(s))
      }
      if (name === 'tn' && node.arguments[1] && ts.isObjectLiteralExpression(node.arguments[1])) {
        for (const p of node.arguments[1].properties) {
          if (ts.isPropertyAssignment(p) && p.name.getText() === 'other') literals(p.initializer).forEach(s => plural.add(s))
        }
      }
    })
  }
  return { plain, plural }
}

/** The menu's words: data in lib/nav/config.ts, translated where drawn. */
function navPhrases(): string[] {
  const out: (string | undefined)[] = ['Main', SETTINGS_LINK.label, PLATFORM_ADMIN_LINK.label]
  for (const section of MAIN_NAV) out.push(section.title, ...section.items.map(i => i.label))
  for (const group of SETTINGS_NAV) {
    out.push(group.title, ...(group.groups ?? []).map(g => g.title))
    for (const item of settingsItems(group)) out.push(item.label, item.description)
  }
  for (const group of RATE_GROUPS) out.push(group.title, ...group.categories.map(c => c.label))
  for (const page of JUMP_ONLY_PAGES) out.push(page.label, ...page.hint.split(' › '))
  return out.filter((s): s is string => Boolean(s))
}

const code = phrasesInCode()
const needed = new Set([...code.plain, ...navPhrases(), ...FROM_SERVICES])
const translated = Object.keys(UI_LANGUAGES).filter(l => l !== 'en') as UiLanguage[]
const listFor = (language: string) =>
  DICTIONARY_AREAS.map(area => JSON.parse(readFileSync(join(ROOT, 'public/locales', language, `${area}.json`), 'utf8')) as Dictionary)

const placeholders = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join()

describe.each(translated)('the %s lists', language => {
  const lists = listFor(language)
  const dict = Object.assign({}, ...lists) as Dictionary
  const plainKey = (key: string) => key.replace(/^\w+::/, '')

  it('has every phrase the screens use', () => {
    expect([...needed].filter(p => typeof dict[p] !== 'string')).toEqual([])
    expect([...code.plural].filter(p => typeof dict[p] !== 'object')).toEqual([])
  })

  it('has nothing the screens no longer use', () => {
    expect(Object.keys(dict).filter(k => !needed.has(plainKey(k)) && !code.plural.has(k))).toEqual([])
  })

  it('says each phrase in one list only', () => {
    const keys = lists.flatMap(Object.keys)
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([])
  })

  it('keeps every {placeholder}', () => {
    const wrong = Object.entries(dict).filter(([key, value]) => {
      const texts = typeof value === 'string' ? [value] : Object.values(value)
      return texts.some(text => !text || placeholders(text) !== placeholders(plainKey(key)))
    })
    expect(wrong).toEqual([])
  })
})

describe('translated screens', () => {
  const ATTRIBUTES = new Set(['placeholder', 'title', 'label', 'alt', 'aria-label'])
  const SETTERS = /^(showToast|notify|set(Error|Message|Notice|LinkProblem|SwitchError))$/

  it.each(TRANSLATED)('%s has no English typed straight into it', file => {
    const found: string[] = []
    const check = (text: string) => {
      const s = text.replace(/&\w+;/g, '').replace(/\s+/g, ' ').trim()
      if (/[A-Za-z]{2}|e\.g\./.test(s) && !SAME_EVERYWHERE.has(s)) found.push(s)
    }
    walk(parse(relative(ROOT, join(ROOT, file))), node => {
      // A stylesheet is not words.
      if (ts.isJsxExpression(node) && ts.isJsxElement(node.parent) && node.parent.openingElement.tagName.getText() === 'style') return
      if (ts.isJsxText(node)) check(node.text)
      else if (ts.isJsxAttribute(node) && ATTRIBUTES.has(node.name.getText()) && node.initializer) {
        if (ts.isStringLiteral(node.initializer)) check(node.initializer.text)
        else if (ts.isJsxExpression(node.initializer) && node.initializer.expression) literals(node.initializer.expression).forEach(check)
      } else if (ts.isJsxExpression(node) && node.expression && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) {
        literals(node.expression).forEach(check)
      } else if (ts.isCallExpression(node) && SETTERS.test(node.expression.getText())) {
        const argument = node.arguments[node.expression.getText() === 'showToast' || node.expression.getText() === 'notify' ? 1 : 0]
        if (argument) literals(argument).forEach(check)
      }
    })
    expect(found).toEqual([])
  })
})

describe('choosing and writing a language', () => {
  it('follows the person, then a released company language, then English', () => {
    expect(resolveUiLanguage('es', 'en')).toBe('es')
    expect(resolveUiLanguage('en', 'es')).toBe('en')
    // Released: a company that chose it has its team in that language.
    expect(resolveUiLanguage(undefined, 'es')).toBe('es')
    expect(resolveUiLanguage(undefined, 'fr')).toBe('fr')
    // Japanese is built but not released: only a person who chose it sees it.
    expect(resolveUiLanguage(undefined, 'ja')).toBe('en')
    expect(resolveUiLanguage('ja', 'en')).toBe('ja')
    expect(resolveUiLanguage('fr', 'en')).toBe('fr')
    expect(resolveUiLanguage('xx', null)).toBe('en')
  })

  it('shows English for a phrase with no translation, and fills placeholders', () => {
    expect(translate({}, 'Hello {name}', { name: 'Ana' })).toBe('Hello Ana')
    expect(translate({ Open: 'Abrir', 'state::Open': 'Abierto' }, 'Open', undefined, 'state')).toBe('Abierto')
  })

  it('picks the plural form', () => {
    const forms = { one: '{count} day', other: '{count} days' }
    const es = { '{count} days': { one: '{count} día', other: '{count} días' } }
    expect(translatePlural(es, 'es', 1, forms)).toBe('1 día')
    expect(translatePlural(es, 'es', 3, forms)).toBe('3 días')
    expect(translatePlural({}, 'es', 1, forms)).toBe('1 day')
  })

  it('writes dates, money and "none" the way France does', () => {
    expect(formatDate('2026-12-30', 'fr')).toBe('30 déc. 2026')
    expect(formatAmount(12500.5, 'EUR', 'fr').replace(/\s/g, ' ')).toBe(`12 500,50 ${String.fromCharCode(0x20ac)}`)
    const days = { '{count} days': { one: '{count} jour', other: '{count} jours' } }
    expect(translatePlural(days, 'fr', 0, { one: '{count} day', other: '{count} days' })).toBe('0 jour')
  })

  it('writes dates and money the way Japan does, with one form for any count', () => {
    expect(formatDate('2026-12-30', 'ja')).toBe('2026年12月30日')
    expect(formatAmount(12500.5, 'EUR', 'ja')).toBe(`${String.fromCharCode(0x20ac)}12,500.50`)
    const days = { '{count} days': { one: '{count}日', other: '{count}日' } }
    expect(translatePlural(days, 'ja', 1, { one: '{count} day', other: '{count} days' })).toBe('1日')
  })

  it('writes durations and percentages the way each language does', () => {
    expect(['3h25', '3h05', '2h', '45 min', '1 h 5 min', '3.5 h'].map(d => durationIn(d, 'ja')))
      .toEqual(['3時間25分', '3時間5分', '2時間', '45分', '1時間5分', '3.5時間'])
    expect(durationIn('3h25', 'es')).toBe('3h25')
    expect(['en', 'es', 'fr', 'ja'].map(percentSign)).toEqual(['%', ' %', ' %', '%'])
  })

  it('writes dates and money the way Spain does', () => {
    expect(formatDate('2026-12-30', 'es', { day: '2-digit', month: '2-digit', year: 'numeric' })).toBe('30/12/2026')
    expect(formatAmount(12500.5, 'EUR', 'es').replace(/\s/g, ' ')).toBe(`12.500,50 ${String.fromCharCode(0x20ac)}`)
    expect(formatDate(null, 'es')).toBe('')
  })
})

describe('screens that translate', () => {
  // A page drawn on the server cannot ask for the reader's language: it would answer with an error.
  it('are browser components', () => {
    const files = ['app', 'components'].flatMap(dir => readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
      .filter(f => f.endsWith('.tsx')).map(f => join(ROOT, dir, f)))
    const bad = files.map(f => [f, readFileSync(f, 'utf8')] as const)
      .filter(([, text]) => /\buseI18n\(\)/.test(text) && !/^(\s|\/\/.*\n|\/\*[\s\S]*?\*\/)*['"]use client['"]/.test(text))
    expect(bad.map(([f]) => relative(ROOT, f))).toEqual([])
  })
})

describe('ready-made choices', () => {
  // (p_tenant, 'kind', 'key', 'Label', 'Description' | NULL …) in the vocabulary seeds.
  const seeds = readdirSync(join(ROOT, 'supabase/migrations')).filter(f => f.endsWith('.sql')).flatMap(file =>
    [...readFileSync(join(ROOT, 'supabase/migrations', file), 'utf8')
      .matchAll(/\(\s*p_tenant\s*,\s*'(\w+)'\s*,\s*'(?:[^']|'')+'\s*,\s*'((?:[^']|'')+)'/g)]
      .map(m => ({ kind: m[1], label: m[2].replaceAll("''", "'") })))
  const labels = [...new Set(seeds.filter(s => s.kind !== 'airline').map(s => s.label))]

  it('finds the labels a new company starts with', () => expect(labels.length).toBeGreaterThan(150))
  it.each(translated)('are all in the %s lists', language => {
    const known = new Set(listFor(language).flatMap(list => Object.keys(list)))
    expect(labels.filter(label => !known.has(label))).toEqual([])
  })
})
