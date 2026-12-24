'use client'

import useSWR from 'swr'
import { API_BASE_URL, fetcher } from '@/lib/api'
import { useDashboardUser } from '../../layout'
import StatTile from '@/components/dashboard/stat-tile'
import PluginHeader from '@/components/dashboard/plugin-header'
import { StatTileSkeleton, ListSkeleton } from '@/components/dashboard/skeleton'
import { dayKey, startOfDay } from '@/lib/dashboard-metrics'
import {
  type CalendarEvent,
  type EventsResponse,
  EVENTS_SWR_OPTIONS,
  parseEventDate,
  formatTime,
  dayLabel,
  eventTimeLabel,
  groupByDay,
} from '@/lib/calendar'

function EventRow({ event }: { event: CalendarEvent }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-line p-4">
      <div className="min-w-0">
        <a
          href={event.html_url}
          target="_blank"
          rel="noopener noreferrer"
          className="block truncate text-[14px] font-medium text-ink hover:underline"
        >
          {event.title}
        </a>
        <p className="mt-1 text-[12px] text-ink-3">
          {eventTimeLabel(event)}
          {event.location && <> · {event.location}</>}
        </p>
      </div>

      {event.meet_url && (
        <a
          href={event.meet_url}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded-md border border-line-strong px-3 py-1.5 text-[12px] font-medium text-ink-2 transition-colors hover:bg-ink/4 hover:text-ink"
        >
          Join call
        </a>
      )}
    </li>
  )
}

export default function GoogleCalendarPluginPage() {
  const user = useDashboardUser()
  const connected = user?.google_calendar_connected ?? false

  const { data, error, isLoading } = useSWR<EventsResponse>(
    connected ? '/calendar/events/' : null,
    fetcher,
    EVENTS_SWR_OPTIONS,
  )

  const events = data?.events ?? []
  const today = startOfDay(new Date())
  const groups = groupByDay(events, today)

  const todayEvents = groups.find((group) => group.key === dayKey(today))?.events ?? []
  const nextToday = todayEvents.find((event) => !event.all_day)
  const callCount = events.filter((event) => event.meet_url).length

  return (
    <>
      <PluginHeader
        name="Google Calendar"
        description="Your schedule for the next 7 days, so you can plan focused work around your meetings."
        connected={connected}
        connectHref={`${API_BASE_URL}/api/calendar/connect/`}
        disconnectPath="/calendar/disconnect/"
      />

      {!connected ? (
        <div className="rounded-lg border border-line bg-surface p-10 text-center">
          <p className="text-[16px] text-ink">Nothing to show yet</p>
          <p className="mx-auto mt-2 max-w-sm text-[14px] text-ink-3">
            Connect Google Calendar above to see your upcoming events here.
          </p>
        </div>
      ) : isLoading ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <StatTileSkeleton key={i} />
            ))}
          </div>
          <div className="mt-4 rounded-lg border border-line bg-surface p-5">
            <ListSkeleton rows={4} />
          </div>
        </>
      ) : error ? (
        <div className="rounded-lg border border-danger-line bg-danger-bg p-10 text-center">
          <p className="text-[16px] text-danger">Could not load your calendar</p>
          <p className="mx-auto mt-2 max-w-sm text-[14px] text-ink-3">
            Google did not respond. If this keeps happening, disconnect and
            connect Google Calendar again.
          </p>
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface p-10 text-center">
          <p className="text-[16px] text-ink">Nothing scheduled</p>
          <p className="mx-auto mt-2 max-w-sm text-[14px] text-ink-3">
            Your calendar is clear for the next 7 days.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <StatTile
              label="Today"
              value={todayEvents.length}
              unit={todayEvents.length === 1 ? 'event' : 'events'}
              hint={
                nextToday
                  ? `Next: ${nextToday.title} at ${formatTime(parseEventDate(nextToday.start, false))}`
                  : 'No timed events today'
              }
            />
            <StatTile
              label="Next 7 days"
              value={events.length}
              unit={events.length === 1 ? 'event' : 'events'}
              hint={`Across ${groups.length} ${groups.length === 1 ? 'day' : 'days'}`}
            />
            <StatTile
              label="Video calls"
              value={callCount}
              unit={callCount === 1 ? 'call' : 'calls'}
              hint="Events with a Google Meet link"
            />
          </div>

          <section className="mt-4 rounded-lg border border-line bg-surface p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-ink">Upcoming</h2>
              <p className="text-[12px] text-ink-3">Next 7 days</p>
            </div>

            <div className="mt-6 flex flex-col gap-6">
              {groups.map((group) => (
                <div key={group.key}>
                  <h3 className="mb-2 text-[12px] font-medium uppercase tracking-wide text-ink-3">
                    {dayLabel(group.date, today)}
                  </h3>
                  <ul className="flex flex-col gap-2">
                    {group.events.map((event) => (
                      <EventRow key={event.id} event={event} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  )
}
