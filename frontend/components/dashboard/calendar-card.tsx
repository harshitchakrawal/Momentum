'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { ChevronLeft, ChevronRight, ExternalLink, Video } from 'lucide-react'
import { API_BASE_URL, fetcher, startOAuthConnect } from '@/lib/api'
import { startOfDay } from '@/lib/dashboard-metrics'
import { type EventsResponse, EVENTS_SWR_OPTIONS, parseEventDate, formatTime } from '@/lib/calendar'
import { CalendarIcon } from '@/components/brand-icons'
import { ACCENT } from './viz-tokens'
import { ListSkeleton } from './skeleton'

const DAYS_AHEAD = 6

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export default function CalendarCard({ connected }: { connected: boolean }) {
  const [offset, setOffset] = useState(0)
  const { data, error, isLoading } = useSWR<EventsResponse>(
    connected ? '/calendar/events/' : null,
    fetcher,
    EVENTS_SWR_OPTIONS,
  )

  const today = startOfDay(new Date())
  const day = addDays(today, offset)
  const dayTime = day.getTime()

  const events = useMemo(() => {
    const dayStart = new Date(dayTime)
    const dayEnd = addDays(dayStart, 1)
    return (data?.events ?? [])
      .filter((event) => {
        const start = parseEventDate(event.start, event.all_day)
        const end = parseEventDate(event.end, event.all_day)
        return start < dayEnd && end > dayStart
      })
      .sort(
        (a, b) =>
          Number(b.all_day) - Number(a.all_day) ||
          parseEventDate(a.start, a.all_day).getTime() - parseEventDate(b.start, b.all_day).getTime(),
      )
  }, [data, dayTime])

  return (
    <section className="flex h-full flex-col rounded-lg border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2.5 text-[18px] font-semibold text-ink">
          <span className="h-5 w-5 shrink-0">
            <CalendarIcon />
          </span>
          Google Calendar
        </h2>
        {connected && (
          <Link
            href="/dashboard/plugins/google-calendar"
            title="Open the full schedule"
            className="rounded-md p-1 text-ink-3 transition-colors hover:bg-ink/6 hover:text-ink"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">Open the full schedule</span>
          </Link>
        )}
      </div>

      {!connected ? (
        <div className="flex flex-1 flex-col items-start justify-center py-6">
          <p className="text-[16px] text-ink-3">
            Connect Google Calendar to see your meetings next to your work.
          </p>
          <button
            type="button"
            onClick={() => startOAuthConnect(`${API_BASE_URL}/api/calendar/connect/`)}
            className="mt-4 rounded-md border border-line-strong px-4 py-2 text-[16px] font-medium text-ink transition-colors hover:bg-ink/4"
          >
            Connect Google Calendar
          </button>
        </div>
      ) : (
        <>
          <div className="mt-4 flex items-center justify-between rounded-md border border-line px-1 py-1">
            <button
              type="button"
              onClick={() => setOffset((o) => Math.max(o - 1, 0))}
              disabled={offset === 0}
              aria-label="Previous day"
              className="rounded p-1.5 text-ink-3 transition-colors hover:bg-ink/6 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <p className="text-[16px] font-medium text-ink" aria-live="polite">
              {offset === 0 ? 'Today, ' : offset === 1 ? 'Tomorrow, ' : ''}
              {day.toLocaleDateString([], {
                weekday: offset > 1 ? 'short' : undefined,
                month: 'short',
                day: 'numeric',
              })}
            </p>
            <button
              type="button"
              onClick={() => setOffset((o) => Math.min(o + 1, DAYS_AHEAD))}
              disabled={offset === DAYS_AHEAD}
              aria-label="Next day"
              className="rounded p-1.5 text-ink-3 transition-colors hover:bg-ink/6 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 flex-1">
            {isLoading ? (
              <ListSkeleton rows={3} />
            ) : error ? (
              <p className="text-[16px] text-danger">
                Could not load your calendar. Try reconnecting it.
              </p>
            ) : events.length === 0 ? (
              <p className="text-[16px] text-ink-3">Nothing scheduled for this day.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {events.map((event) => (
                  <li key={event.id} className="flex items-stretch gap-3">
                    <span className="w-18 shrink-0 pt-2 text-[14px] text-ink-3 tabular-nums">
                      {event.all_day ? 'All day' : formatTime(parseEventDate(event.start, false))}
                    </span>
                    <div
                      className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-line bg-page py-2 pr-2 pl-3"
                      style={{ boxShadow: `inset 3px 0 0 ${ACCENT}` }}
                    >
                      <a
                        href={event.html_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-w-0 flex-1 truncate text-[16px] font-medium text-ink hover:underline"
                      >
                        {event.title}
                      </a>
                      {event.meet_url && (
                        <a
                          href={event.meet_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Join call"
                          className="shrink-0 rounded p-1 text-ink-3 transition-colors hover:bg-ink/6 hover:text-ink"
                        >
                          <Video className="h-4 w-4" aria-hidden="true" />
                          <span className="sr-only">Join call for {event.title}</span>
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <a
            href="https://calendar.google.com"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex items-center justify-center gap-1.5 rounded-md border border-line-strong py-2 text-[16px] font-medium text-ink-2 transition-colors hover:bg-ink/4 hover:text-ink"
          >
            Open Google Calendar
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </>
      )}
    </section>
  )
}
