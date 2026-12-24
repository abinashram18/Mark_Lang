import { useState } from 'preact/hooks'
import { lastDays, minutes } from '../core/progress.ts'
import { useApp } from './context.ts'

/** How long the learner spoke on each of the last seven days. */
export function WeekChart({ log, today }: { log: Record<string, number>; today: string }) {
  const { base, tr } = useApp()
  const [picked, setPicked] = useState<number | null>(null)
  const days = lastDays(log, today)
  const best = Math.max(...days.map((d) => d.seconds))
  // A minute fills the chart at least, so a few seconds never look like a great day.
  const top = Math.max(60, best)
  const weekday = new Intl.DateTimeFormat(base === 'ta' ? 'ta-IN' : 'en-IN', { weekday: 'short', timeZone: 'UTC' })
  const name = (date: string) => weekday.format(new Date(`${date}T00:00:00Z`))
  const label = (day: { date: string; seconds: number }) =>
    tr('day_minutes', { day: name(day.date), n: minutes(day.seconds) })

  return (
    <figure class="card week-chart">
      <figcaption class="small">{tr('week_chart')}</figcaption>
      <div class="week">
        {days.map((day, i) => (
          <button key={day.date} aria-label={label(day)} aria-pressed={picked === i} onClick={() => setPicked(i)}>
            <span class="value">{day.seconds > 0 && (day.seconds === best || i === 6) ? minutes(day.seconds) : ''}</span>
            <span class="plot">
              <span class="bar" style={{ height: `${(day.seconds / top) * 100}%` }} />
            </span>
            <span class="day">{name(day.date)}</span>
          </button>
        ))}
      </div>
      <p class="small" role="status">
        {picked === null ? '' : label(days[picked])}
      </p>
    </figure>
  )
}
