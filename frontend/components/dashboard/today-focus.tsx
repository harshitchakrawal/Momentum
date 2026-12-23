'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { Plus } from 'lucide-react'
import { api, fetcher } from '@/lib/api'
import { dayKey } from '@/lib/dashboard-metrics'
import HandCheckbox from './hand-checkbox'
import { PRIORITY_META } from './task-composer'
import { normalise, toPayload, type Task } from './task-list'
import { ListSkeleton } from './skeleton'

const KEY = '/tasks/'
const LIMIT = 5

export function useTodayTasks() {
  const { data, isLoading, mutate } = useSWR<unknown>(KEY, fetcher)
  const tasks = useMemo(() => normalise(data), [data])
  const today = dayKey(new Date())

  const dueToday = useMemo(() => tasks.filter((t) => t.due === today), [tasks, today])

  const focus = useMemo(() => {
    const overdue = tasks.filter((t) => !t.done && t.due !== '' && t.due < today)
    return [...overdue, ...dueToday].sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank,
    )
  }, [tasks, dueToday, today])

  return { tasks, dueToday, focus, today, isLoading, mutate }
}

export default function TodayFocus() {
  const { tasks, focus, today, isLoading, mutate } = useTodayTasks()
  const [title, setTitle] = useState('')
  const [adding, setAdding] = useState(false)

  function toggleTask(task: Task) {
    const next = tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t))
    mutate(
      async () => {
        await api.patch(`${KEY}${task.id}/`, { done: !task.done })
        return undefined
      },
      { optimisticData: next, rollbackOnError: true, populateCache: false },
    )
  }

  async function addTask(event: React.FormEvent) {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return

    setAdding(true)
    try {
      await api.post(
        KEY,
        toPayload({ title: trimmed, description: '', due: today, priority: 'low', labels: [] }),
      )
      setTitle('')
      await mutate()
    } finally {
      setAdding(false)
    }
  }

  const shown = focus.slice(0, LIMIT)
  const hidden = focus.length - shown.length

  return (
    <section className="flex h-full flex-col rounded-lg border border-line bg-surface p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-ink">Today&apos;s focus</h2>
        <Link href="/dashboard/tasks" className="text-[12px] text-ink-3 transition-colors hover:text-ink">
          All tasks
        </Link>
      </div>

      <div className="mt-4 flex-1">
        {isLoading ? (
          <ListSkeleton rows={3} />
        ) : shown.length === 0 ? (
          <p className="text-[13px] text-ink-3">
            Nothing due today. Add something below to plan your day.
          </p>
        ) : (
          <ul className="flex flex-col">
            {shown.map((task) => (
              <li key={task.id} className="border-b border-line last:border-b-0">
                <label className="flex cursor-pointer items-center gap-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={() => toggleTask(task)}
                    className="peer sr-only"
                  />
                  <HandCheckbox
                    checked={task.done}
                    className={`h-5 w-5 shrink-0 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink-3 ${
                      task.done ? 'text-ink' : 'text-ink-3'
                    }`}
                  />
                  <span
                    className={`min-w-0 flex-1 truncate text-[14px] ${
                      task.done ? 'text-ink-4 line-through' : 'text-ink'
                    }`}
                  >
                    {task.title}
                  </span>
                  {!task.done && task.due < today && (
                    <span className="shrink-0 text-[11px]" style={{ color: 'var(--prio-high)' }}>
                      Overdue
                    </span>
                  )}
                  <span
                    title={`${PRIORITY_META[task.priority].label} priority`}
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: PRIORITY_META[task.priority].color }}
                  />
                </label>
              </li>
            ))}
          </ul>
        )}
        {hidden > 0 && (
          <Link
            href="/dashboard/tasks"
            className="mt-2 inline-block text-[12px] text-ink-3 transition-colors hover:text-ink"
          >
            +{hidden} more
          </Link>
        )}
      </div>

      <form onSubmit={addTask} className="mt-4 flex items-center gap-2 rounded-md border border-line-strong px-3 py-2 focus-within:border-ink-3">
        <Plus className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task for today"
          aria-label="New task for today"
          disabled={adding}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-ink placeholder:text-ink-4 focus:outline-none disabled:opacity-50"
        />
      </form>
    </section>
  )
}
