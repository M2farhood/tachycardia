import { Play, CalendarDays } from 'lucide-react'
import { localDateKey } from '../utils/dateKeys'

/**
 * "Today" — only appears when something is due today (or overdue) in any
 * section. One line per task, and one button: start the next one.
 * Nothing new is stored; it reads the existing dueDate field.
 */
const TodayStrip = ({ tabs = [], onStart, onOpenTab }) => {
    const today = localDateKey()
    const items = tabs.flatMap(tab => (tab.topics || [])
        .filter(t => !t.completed && t.dueDate && t.dueDate <= today)
        .map(t => ({ ...t, tabId: tab.id, section: tab.title, overdue: t.dueDate < today })))
    if (items.length === 0) return null
    const next = items[0]

    return (
        <section className="today-strip mx-6 mb-5 no-print" aria-label="Today">
            <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                    <CalendarDays size={16} className="text-accent" /> Today
                    <span className="font-normal text-[var(--text-tertiary)] tabular-nums">{items.length}</span>
                </h2>
                <button type="button" onClick={() => onStart(next.tabId, next.id)} className="start-orb inline-flex items-center gap-2 min-h-10 px-4 !rounded-full text-on-accent text-[14px] font-semibold">
                    <Play size={15} /> Start next
                </button>
            </div>
            <ul className="mt-3 flex flex-col gap-1.5">
                {items.slice(0, 4).map(t => (
                    <li key={t.id} className="flex items-baseline gap-2 min-w-0 text-[15px]">
                        <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 translate-y-[-2px] ${t.overdue ? 'bg-[var(--color-danger)]' : 'bg-[var(--color-accent)]'}`} aria-hidden="true" />
                        <button type="button" onClick={() => { onOpenTab?.(t.tabId); onStart(t.tabId, t.id) }} className="truncate text-left hover:underline underline-offset-2" title="Start this one">{t.name}</button>
                        <span className="flex-shrink-0 text-[13px] text-[var(--text-tertiary)]">{t.overdue ? 'overdue' : t.section}</span>
                    </li>
                ))}
                {items.length > 4 && <li className="text-[13px] text-[var(--text-tertiary)] pl-3.5">+{items.length - 4} more</li>}
            </ul>
        </section>
    )
}

export default TodayStrip
