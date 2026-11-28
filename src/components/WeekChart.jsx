import { weekFromTimeLog, formatMinutes } from '../utils/week'

/** This week's focus, Mon–Sun, read from the synced timeLog. Lives in Settings, not the dashboard. */
const WeekChart = ({ timeLog }) => {
    const { days, total, best } = weekFromTimeLog(timeLog)
    const max = Math.max(...days.map(d => d.minutes), 1)

    return (
        <div className="week-chart mt-4" aria-label={`This week: ${formatMinutes(total)} focused`}>
            <div className={`flex items-end gap-2 ${total > 0 ? "h-24" : "h-4"}`}>
                {days.map((d, i) => (
                    <div key={d.key} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5" title={`${d.label}: ${formatMinutes(d.minutes)}`}>
                        {d.minutes > 0 && <span className="text-[11px] tabular-nums text-[var(--text-tertiary)]">{d.minutes}</span>}
                        <span
                            className={`week-bar ${d.isToday ? 'is-today' : ''} ${d.minutes === 0 ? 'is-empty' : ''} ${d.isFuture ? 'is-future' : ''}`}
                            style={{ height: d.minutes ? `${Math.max(8, (d.minutes / max) * 100)}%` : undefined, animationDelay: `${i * 50}ms` }}
                        />
                    </div>
                ))}
            </div>
            <div className="flex gap-2 mt-1.5">
                {days.map(d => (
                    <span key={d.key} className={`flex-1 text-center text-[12px] ${d.isToday ? 'text-[var(--text-primary)] font-semibold' : 'text-[var(--text-tertiary)]'}`}>{d.label}</span>
                ))}
            </div>
            <p className="mt-3 text-[14px] text-[var(--text-secondary)]">
                {total > 0
                    ? <>This week <span className="font-semibold text-[var(--text-primary)]">{formatMinutes(total)}</span>{best ? ` · best day ${best.label}` : ''}</>
                    : 'Your focus time shows up here as you use the timer.'}
            </p>
        </div>
    )
}

export default WeekChart
