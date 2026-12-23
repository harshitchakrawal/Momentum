'use client'

import { useState } from 'react'
import { ACCENT } from './viz-tokens'
import type { WakatimeDay } from './wakatime-panel'

const PLOT_HEIGHT = 168

function parseDay(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function axisMax(maxHours: number): { max: number; step: number } {
  if (maxHours <= 2) return { max: 2, step: 1 }
  if (maxHours <= 4) return { max: 4, step: 1 }
  const step = maxHours <= 10 ? 2 : 4
  return { max: Math.ceil(maxHours / step) * step, step }
}

export default function CodingActivity({ days }: { days: WakatimeDay[] }) {
  const [hovered, setHovered] = useState<number | null>(null)

  const hours = days.map((day) => day.total_seconds / 3600)
  const { max, step } = axisMax(Math.max(...hours, 0))
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => max - i * step)
  const lastIndex = days.length - 1

  return (
    <div>
      <div className="flex gap-3">
        <div className="relative w-6 shrink-0" style={{ height: PLOT_HEIGHT }}>
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 -translate-y-1/2 text-[10px] leading-none text-ink-4 tabular-nums"
              style={{ top: `${((max - tick) / max) * 100}%` }}
            >
              {tick}h
            </span>
          ))}
        </div>

        <div className="relative min-w-0 flex-1" style={{ height: PLOT_HEIGHT }}>
          {ticks.map((tick) => (
            <span
              key={tick}
              className={`absolute inset-x-0 border-t ${tick === 0 ? 'border-line-strong' : 'border-line'}`}
              style={{ top: `${((max - tick) / max) * 100}%` }}
            />
          ))}

          <div className="absolute inset-0 flex" onMouseLeave={() => setHovered(null)}>
            {days.map((day, i) => {
              const height = (hours[i] / max) * 100
              const active = hovered === i
              return (
                <div
                  key={day.date}
                  className="relative flex h-full flex-1 items-end justify-center"
                  onMouseEnter={() => setHovered(i)}
                >
                  {active && (
                    <div
                      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-line-strong bg-page px-2.5 py-1.5 shadow-sm"
                      style={{ left: '50%', bottom: `calc(${height}% + 8px)` }}
                    >
                      <p className="text-[11px] text-ink-3">
                        {parseDay(day.date).toLocaleDateString([], {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </p>
                      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
                        <span className="block h-2 w-2 rounded-full" style={{ backgroundColor: ACCENT }} />
                        {day.total_seconds > 0 ? day.text : 'No time tracked'}
                      </p>
                    </div>
                  )}

                  {hours[i] > 0 && (
                    <span
                      className="block w-[56%] max-w-10 rounded-t transition-opacity"
                      style={{
                        height: `${height}%`,
                        backgroundColor: ACCENT,
                        opacity: hovered === null || active ? 1 : 0.55,
                      }}
                    />
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="mt-2 flex gap-3">
        <span className="w-6 shrink-0" />
        <div className="flex min-w-0 flex-1">
          {days.map((day, i) => (
            <span
              key={day.date}
              className={`flex-1 text-center text-[11px] ${i === lastIndex ? 'font-semibold text-ink' : 'text-ink-3'}`}
            >
              {i === lastIndex
                ? 'Today'
                : parseDay(day.date).toLocaleDateString([], { weekday: 'short' })}
            </span>
          ))}
        </div>
      </div>

      <table className="sr-only">
        <caption>Coding time per day, last 7 days</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Time</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.date}>
              <td>{day.date}</td>
              <td>{day.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
