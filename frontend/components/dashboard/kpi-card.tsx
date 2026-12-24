import { ACCENT, DELTA_UP, DELTA_DOWN, HEATMAP_SCALE } from './viz-tokens'

export function KpiCard({
  icon,
  label,
  value,
  footer,
  visual,
}: {
  icon: React.ReactNode
  label: string
  value: React.ReactNode
  footer?: React.ReactNode
  visual?: React.ReactNode
}) {
  return (
    <div className="@container rounded-lg border border-line bg-surface">
      <div className="flex items-start gap-2.5 p-3 @min-[290px]:gap-3 @min-[290px]:p-4">
        <span className="hidden h-8 w-8 shrink-0 place-items-center rounded-md border border-line-strong text-ink-2 @min-[254px]:grid @min-[290px]:h-9 @min-[290px]:w-9">
          {icon}
        </span>

        <div className="min-w-0 flex-1">
          <p className="whitespace-nowrap text-[13px] text-ink-3 @min-[290px]:text-[14px]">{label}</p>
          <p className="mt-1.5 whitespace-nowrap text-[22px] font-semibold leading-none text-ink @min-[290px]:text-[24px]">
            {value}
          </p>
          {footer && (
            <div className="mt-2 text-[13px] text-ink-3 @min-[290px]:text-[14px]">{footer}</div>
          )}
        </div>

        {visual && <div className="shrink-0 self-center">{visual}</div>}
      </div>
    </div>
  )
}

export function Delta({ value, text, period }: { value: number; text?: string; period: string }) {
  const direction = Math.sign(value)
  const color = direction > 0 ? DELTA_UP : direction < 0 ? DELTA_DOWN : 'var(--ink-3)'

  return (
    <span style={{ color }}>
      <span aria-hidden="true">{direction > 0 ? '↑' : direction < 0 ? '↓' : '→'}</span>{' '}
      {direction > 0 ? '+' : direction < 0 ? '−' : ''}
      {text ?? Math.abs(value)} <span className="text-ink-3">vs {period}</span>
    </span>
  )
}

export function Sparkline({ values, width = 72, height = 32 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return null
  const max = Math.max(...values, 1)
  const step = width / (values.length - 1)
  const points = values
    .map((v, i) => `${(i * step).toFixed(1)},${(height - 2 - (v / max) * (height - 4)).toFixed(1)}`)
    .join(' ')

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="overflow-visible">
      <polyline
        points={points}
        fill="none"
        stroke={ACCENT}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function MiniBars({ values, height = 32 }: { values: number[]; height?: number }) {
  const max = Math.max(...values, 1)

  return (
    <div className="flex items-end gap-0.5" style={{ height }} aria-hidden="true">
      {values.map((v, i) => (
        <span
          key={i}
          className="w-1.5 rounded-t-xs"
          style={{
            height: `${Math.max((v / max) * 100, 6)}%`,
            backgroundColor: v > 0 ? HEATMAP_SCALE[3] : 'var(--line-strong)',
          }}
        />
      ))}
    </div>
  )
}

export function ProgressBar({ ratio, label }: { ratio: number; label: string }) {
  const percent = Math.round(Math.min(Math.max(ratio, 0), 1) * 100)

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="mt-2 h-1.5 w-full rounded-full bg-line"
    >
      <span
        className="block h-full rounded-full"
        style={{ width: `${percent}%`, backgroundColor: HEATMAP_SCALE[3] }}
      />
    </div>
  )
}

export function StreakDots({ days }: { days: { label: string; active: boolean }[] }) {
  return (
    <div className="flex gap-1" aria-hidden="true">
      {days.map((day, i) => (
        <span key={i} className="flex flex-col items-center gap-1">
          <span
            className="block h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: day.active ? HEATMAP_SCALE[3] : 'var(--line-strong)' }}
          />
          <span className="text-[9px] leading-none text-ink-4">{day.label}</span>
        </span>
      ))}
    </div>
  )
}
