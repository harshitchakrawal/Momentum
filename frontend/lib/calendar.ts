import { dayKey, startOfDay } from './dashboard-metrics'

export interface CalendarEvent {
  id: string
  title: string
  start: string
  end: string
  all_day: boolean
  location: string | null
  html_url: string
  meet_url: string | null
}

export interface EventsResponse {
  events: CalendarEvent[]
}

export interface DayGroup {
  key: string
  date: Date
  events: CalendarEvent[]
}

export function parseEventDate(value: string, allDay: boolean): Date {
  if (!allDay) return new Date(value)
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function formatShortDate(date: Date): string {
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

export function dayLabel(date: Date, today: Date): string {
  const diff = Math.round((date.getTime() - today.getTime()) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  return date.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

export function eventTimeLabel(event: CalendarEvent): string {
  const start = parseEventDate(event.start, event.all_day)
  const end = parseEventDate(event.end, event.all_day)

  if (event.all_day) {
    const lastDay = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1)
    return lastDay > start ? `All day · until ${formatShortDate(lastDay)}` : 'All day'
  }

  if (dayKey(start) !== dayKey(end)) {
    return `${formatTime(start)} – ${formatShortDate(end)}, ${formatTime(end)}`
  }
  return `${formatTime(start)} – ${formatTime(end)}`
}

export function groupByDay(events: CalendarEvent[], today: Date): DayGroup[] {
  const groups = new Map<string, DayGroup>()

  for (const event of events) {
    const start = startOfDay(parseEventDate(event.start, event.all_day))
    const date = start < today ? today : start
    const key = dayKey(date)

    const group = groups.get(key) ?? { key, date, events: [] }
    group.events.push(event)
    groups.set(key, group)
  }

  return [...groups.values()].sort((a, b) => a.date.getTime() - b.date.getTime())
}

export const EVENTS_SWR_OPTIONS = {
  revalidateOnFocus: true,
  dedupingInterval: 5_000,
  refreshInterval: 120_000,
}
