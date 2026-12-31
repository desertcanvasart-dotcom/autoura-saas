'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/app/supabase'
import { 
  Calendar, MessageSquare, Phone, Mail, FileText, MapPin,
  CheckCircle, Clock, AlertCircle, Users
} from 'lucide-react'
import { useTenant } from '@/app/contexts/TenantContext'
import { useClientWords } from '@/components/clients/useClientWords'
import { useActivityWords } from '@/components/clients/useActivityWords'

const supabase = createClient()

interface TimelineEvent {
  id: string
  type: 'communication' | 'booking' | 'note' | 'followup' | 'created'
  date: string
  icon: any
  color: string
  details?: any
}

interface ClientTimelineProps {
  clientId: string
}

export default function ClientTimeline({ clientId }: ClientTimelineProps) {
  const { t, tn, language, date, amount } = useClientWords()
  const words = useActivityWords()
  const { tenant } = useTenant()
  const [events, setEvents] = useState<TimelineEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [filter, setFilter] = useState<string>('all')

  useEffect(() => {
    loadTimeline()
  }, [clientId])

  const loadTimeline = async () => {
    setIsLoading(true)

    try {
      // Fetch client creation
      const { data: client } = await supabase
        .from('clients')
        .select('created_at, first_name, last_name')
        .eq('id', clientId)
        .single()

      // Fetch communications (error captured — a silent empty timeline is
      // indistinguishable from a client nobody has spoken to).
      const { data: communications, error: commError } = await supabase
        .from('communication_history')
        .select('*')
        .eq('client_id', clientId)
        .order('communication_date', { ascending: false })
      if (commError) console.error('Failed to load communications:', commError)

      // Fetch bookings/itineraries
      const { data: bookings } = await supabase
        .from('itineraries')
        .select('*')
        .eq('client_id', clientId)
        .order('created_at', { ascending: false })

      // Fetch notes
      const { data: notes } = await supabase
        .from('client_notes')
        .select('*')
        .eq('client_id', clientId)
        .order('created_at', { ascending: false })

      // Fetch follow-ups
      const { data: followups } = await supabase
        .from('client_followups')
        .select('*')
        .eq('client_id', clientId)
        .order('due_date', { ascending: false })

      // Combine all events
      const allEvents: TimelineEvent[] = []

      // Client created event
      if (client?.created_at) {
        allEvents.push({
          id: 'created',
          type: 'created',
          date: client.created_at,
          details: client,
          icon: Users,
          color: 'blue'
        })
      }

      // Communication events
      communications?.forEach((comm) => {
        const iconMap: any = {
          'whatsapp': MessageSquare,
          'email': Mail,
          'phone': Phone,
          'meeting': Users
        }

        allEvents.push({
          id: comm.id,
          type: 'communication',
          date: comm.communication_date,
          icon: iconMap[comm.communication_type] || MessageSquare,
          color: comm.direction === 'inbound' ? 'green' : 'purple',
          details: comm
        })
      })

      // Booking events
      bookings?.forEach((booking) => {
        if (!booking.created_at) return
        const statusColor: any = {
          'draft': 'gray',
          'sent': 'blue',
          'confirmed': 'green',
          'completed': 'emerald',
          'cancelled': 'red'
        }

        allEvents.push({
          id: booking.id,
          type: 'booking',
          date: booking.created_at,
          icon: MapPin,
          color: (booking.status && statusColor[booking.status]) || 'gray',
          details: booking
        })
      })

      // Note events
      notes?.forEach((note) => {
        if (!note.created_at) return
        allEvents.push({
          id: note.id,
          type: 'note',
          date: note.created_at,
          icon: FileText,
          color: 'yellow',
          details: note
        })
      })

      // Follow-up events
      followups?.forEach((followup) => {
        const statusIcon: any = {
          'pending': Clock,
          'completed': CheckCircle,
          'cancelled': AlertCircle
        }

        allEvents.push({
          id: followup.id,
          type: 'followup',
          date: followup.due_date,
          icon: statusIcon[followup.status] || Clock,
          color: followup.status === 'completed' ? 'green' : 
                 followup.status === 'cancelled' ? 'red' : 'yellow',
          details: followup
        })
      })

      // Sort by date (newest first)
      allEvents.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

      setEvents(allEvents)
    } catch (error) {
      console.error('Error loading timeline:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const filteredEvents = filter === 'all' 
    ? events 
    : events.filter(e => e.type === filter)

  // Said when drawn, not when loaded, so a change of language shows at once.
  const titleOf = ({ type, details }: TimelineEvent): string => {
    switch (type) {
      case 'created': return t('Client Created')
      case 'communication': return `${words.channel(details.communication_type)} - ${words.direction(details.direction)}`
      case 'booking': return t('Booking: {name}', { name: details.trip_name ?? '' })
      case 'note': return details.note_type === 'internal' ? t('Internal Note') : t('Note')
      case 'followup': return t('Follow-up: {name}', { name: words.followupTitle(details.description) })
    }
  }
  const descriptionOf = ({ type, details }: TimelineEvent): string => {
    switch (type) {
      case 'created': return t('{name} was added to the system', { name: [details.first_name, details.last_name].filter(Boolean).join(' ') })
      case 'communication': return details.subject || details.content?.substring(0, 100) || ''
      case 'booking': return [
        details.itinerary_code,
        details.total_cost == null ? null : amount(Number(details.total_cost), details.currency || tenant?.default_currency || 'EUR'),
        words.tripStatus(details.status),
      ].filter(Boolean).join(' • ')
      case 'note': return details.note_text.substring(0, 100)
      case 'followup': return details.notes || t('No notes')
    }
  }

  const formatDate = (dateString: string) => {
    const then = new Date(dateString)
    const now = new Date()
    const diffTime = now.getTime() - then.getTime()
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))

    if (diffDays < 0) return tn(-diffDays, { one: 'in {count} day', other: 'in {count} days' })
    if (diffDays === 0) return t('Today')
    if (diffDays === 1) return t('Yesterday')
    if (diffDays < 7) return tn(diffDays, { one: '{count} day ago', other: '{count} days ago' })
    if (diffDays < 30) return tn(Math.floor(diffDays / 7), { one: '{count} week ago', other: '{count} weeks ago' })
    if (diffDays < 365) return tn(Math.floor(diffDays / 30), { one: '{count} month ago', other: '{count} months ago' })
    return tn(Math.floor(diffDays / 365), { one: '{count} year ago', other: '{count} years ago' })
  }

  const formatFullDate = (dateString: string) => {
    const options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' } as const
    return language === 'en' ? new Date(dateString).toLocaleDateString('en-US', options) : date(dateString, options)
  }

  const getColorClasses = (color: string) => {
    const colors: any = {
      blue: 'bg-blue-100 text-blue-600 border-blue-200',
      green: 'bg-green-100 text-green-600 border-green-200',
      purple: 'bg-primary-100 text-primary-600 border-primary-200',
      red: 'bg-red-100 text-red-600 border-red-200',
      yellow: 'bg-amber-100 text-amber-600 border-amber-200',
      orange: 'bg-amber-100 text-amber-600 border-amber-200',
      gray: 'bg-gray-100 text-gray-600 border-gray-200',
      emerald: 'bg-primary-100 text-primary-600 border-primary-200'
    }
    return colors[color] || colors.gray
  }

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-8">
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900">{t('Client Timeline')}</h2>
        <div className="text-sm text-gray-600">
          {tn(filteredEvents.length, { one: '{count} event', other: '{count} events' })}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-6">
        <button
          onClick={() => setFilter('all')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            filter === 'all'
              ? 'bg-primary-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-primary-700'
          }`}
        >
          {t('All Events')}
        </button>
        <button
          onClick={() => setFilter('communication')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            filter === 'communication'
              ? 'bg-primary-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-primary-700'
          }`}
        >
          {t('Communications')}
        </button>
        <button
          onClick={() => setFilter('booking')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            filter === 'booking'
              ? 'bg-primary-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-primary-700'
          }`}
        >
          {t('Bookings', undefined, 'timeline')}
        </button>
        <button
          onClick={() => setFilter('note')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            filter === 'note'
              ? 'bg-primary-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-primary-700'
          }`}
        >
          {t('Notes')}
        </button>
        <button
          onClick={() => setFilter('followup')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            filter === 'followup'
              ? 'bg-primary-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-primary-700'
          }`}
        >
          {t('Follow-ups')}
        </button>
      </div>

      {/* Timeline */}
      {filteredEvents.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-gray-400 mb-2">
            <Calendar className="w-12 h-12 mx-auto" />
          </div>
          <p className="text-gray-600">{t('No events in timeline yet')}</p>
        </div>
      ) : (
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gray-200"></div>

          {/* Events */}
          <div className="space-y-6">
            {filteredEvents.map((event) => {
              const Icon = event.icon
              return (
                <div key={event.id} className="relative pl-16">
                  {/* Icon */}
                  <div className={`absolute left-0 w-12 h-12 rounded-full border-4 border-white flex items-center justify-center ${getColorClasses(event.color)}`}>
                    <Icon className="w-5 h-5" />
                  </div>

                  {/* Content */}
                  <div className="bg-gray-50 rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-gray-900">{titleOf(event)}</h3>
                        <p className="text-sm text-gray-600 mt-1">{descriptionOf(event)}</p>
                      </div>
                      <div className="sm:text-right">
                        <div className="text-xs text-gray-500">{formatDate(event.date)}</div>
                        <div className="text-xs text-gray-400">{formatFullDate(event.date)}</div>
                      </div>
                    </div>

                    {/* Additional Details */}
                    {event.details && event.type === 'booking' && (
                      <div className="mt-3 pt-3 border-t border-gray-200">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 text-sm">
                          <div>
                            <div className="text-gray-500">{t('Dates')}</div>
                            <div className="font-medium">{[event.details.start_date, event.details.end_date].filter(Boolean).map(words.plainDay).join(' - ')}</div>
                          </div>
                          <div>
                            <div className="text-gray-500">{t('Travelers')}</div>
                            <div className="font-medium">{tn(Number(event.details.num_adults) || 0, { one: '{count} adult', other: '{count} adults' })}</div>
                          </div>
                          <div>
                            <div className="text-gray-500">{t('Status')}</div>
                            <div className={`font-medium ${
                              event.details.status === 'confirmed' ? 'text-green-600' :
                              event.details.status === 'completed' ? 'text-primary-600' :
                              event.details.status === 'cancelled' ? 'text-red-600' :
                              'text-gray-600'
                            }`}>
                              {words.tripStatus(event.details.status)}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {event.details && event.type === 'communication' && event.details.content && (
                      <div className="mt-3 pt-3 border-t border-gray-200">
                        <div className="text-sm text-gray-600 line-clamp-2">
                          {event.details.content}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}