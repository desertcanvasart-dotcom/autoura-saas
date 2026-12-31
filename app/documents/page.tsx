'use client'

import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import Link from 'next/link'
import { FileText, Hotel, Car, Ship, Users, Building, ArrowRight, FileCheck, Lightbulb } from 'lucide-react'

const DOCUMENT_SECTIONS = [
  {
    title: msg('Customer Documents'),
    description: msg('Contracts and invoices for clients'),
    items: [
        {
            name: msg('Customer Contracts'), 
            description: msg('Travel agreements and booking confirmations'),
            href: '/itineraries', 
        icon: FileCheck,
        color: 'bg-primary-100 text-primary-700'
      }
    ]
  },
  {
    title: msg('Supplier Documents'),
    description: msg('Vouchers and service orders for suppliers'),
    href: '/documents/supplier',
    items: [
      {
        name: msg('All Supplier Documents'),
        description: msg('View and manage all vouchers and service orders'),
        href: '/documents/supplier',
        icon: Building,
        color: 'bg-primary-100 text-primary-700'
      },
      {
        name: msg('Hotel Vouchers'),
        description: msg('Accommodation confirmations'),
        href: '/documents/supplier?type=hotel_voucher',
        icon: Hotel,
        color: 'bg-blue-100 text-blue-700'
      },
      {
        name: msg('Transport Vouchers'),
        description: msg('Transfer and transportation orders'),
        href: '/documents/supplier?type=transport_voucher',
        icon: Car,
        color: 'bg-amber-100 text-amber-700'
      },
      {
        name: msg('Cruise Vouchers'),
        description: msg('Nile cruise booking confirmations'),
        href: '/documents/supplier?type=cruise_voucher',
        icon: Ship,
        color: 'bg-primary-100 text-primary-700'
      },
      // No Activity Vouchers card: this app puts entrance fees and activities
      // on service orders (lib/documents/group-services), so Generate never
      // makes one and the card always opened an empty list.
      {
        name: msg('Guide Assignments'),
        description: msg('Guide briefings and assignments'),
        href: '/documents/supplier?type=guide_assignment',
        icon: Users,
        color: 'bg-primary-100 text-primary-700'
      },
      {
        name: msg('Service Orders'),
        description: msg('General service instructions'),
        href: '/documents/supplier?type=service_order',
        icon: FileText,
        color: 'bg-primary-100 text-primary-700'
      }
    ]
  }
]

export default function DocumentsPage() {
  const { t } = useI18n()
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="container mx-auto px-4 py-4">
          <h1 className="text-2xl font-semibold text-gray-900">{t('Documents')}</h1>
          <p className="text-sm text-gray-500">{t('Manage customer contracts and supplier vouchers')}</p>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6 space-y-8">
        {DOCUMENT_SECTIONS.map((section, sectionIdx) => (
          <div key={sectionIdx}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">{t(section.title)}</h2>
                <p className="text-sm text-gray-500">{t(section.description)}</p>
              </div>
              {section.href && (
                <Link
                  href={section.href}
                  className="text-sm text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1"
                >
                  {t('View All')} <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {section.items.map((item, itemIdx) => {
                const Icon = item.icon
                return (
                  <Link
                    key={itemIdx}
                    href={item.href}
                    className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md hover:border-primary-200 transition-all group"
                  >
                    <div className="flex items-start gap-3">
                      <div className={`p-2 rounded-lg ${item.color}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <h3 className="text-sm font-semibold text-gray-900 group-hover:text-primary-600 transition-colors">
                          {t(item.name)}
                        </h3>
                        <p className="text-xs text-gray-500 mt-1">{t(item.description)}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-primary-600 transition-colors" />
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}

        {/* Quick Tips */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-blue-800 mb-2 flex items-center gap-1.5"><Lightbulb className="w-4 h-4" /> {t('Quick Tips')}</h3>
          <ul className="text-sm text-blue-700 space-y-1">
            <li>{t('• Generate supplier documents from any itinerary using the "Supplier docs" button')}</li>
            <li>{t('• Documents are auto-grouped by supplier from your itinerary services')}</li>
            <li>{t('• Send vouchers directly via Email or WhatsApp to suppliers')}</li>
            <li>{t('• Track confirmation status for each document')}</li>
          </ul>
        </div>
      </div>
    </div>
  )
}