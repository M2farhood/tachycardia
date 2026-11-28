import { useState, useEffect } from 'react'
import { Clock } from 'lucide-react'
import PulseRing, { RollingTime } from './PulseRing'

const MAX_DAYS = 120

// Urgency: how close the exam is drives colour and how fast the clock "beats"
const urgencyOf = (ms) => {
    const days = ms / 86_400_000
    if (days < 1) return { level: 'today', color: 'var(--color-danger)', beat: '0.8s' }
    if (days <= 7) return { level: 'week', color: 'var(--color-danger)', beat: '1.2s' }
    if (days <= 30) return { level: 'month', color: 'var(--color-accent)', beat: '1.8s' }
    return { level: 'far', color: 'var(--text-secondary)', beat: '2.6s' }
}

// One unit in its own small ring: the ring shows how full the unit is,
// the seconds ring sweeps every second, digits roll when they change.
function Unit({ value, max, label, live, reduceMotion }) {
    const text = String(value).padStart(label === 'Days' ? 1 : 2, '0')
    // when a unit wraps (59 → 00) jump instead of sweeping backwards round the ring
    const wrap = value === max - 1
    return (
        <div className="countdown-unit" aria-hidden="true">
            <PulseRing fraction={Math.min(value / max, 1)} isRunning={live} size={56} stroke={3} reduceMotion={reduceMotion || wrap}>
                <span className="text-[17px] sm:text-[19px] font-bold tabular-nums leading-none text-[var(--text-primary)]">
                    <RollingTime text={text} reduceMotion={reduceMotion} />
                </span>
            </PulseRing>
            <span className="text-[12px] text-[var(--text-secondary)] leading-none">{label}</span>
        </div>
    )
}

const CountdownWidget = ({ targetDate, title = 'Exam', isEnabled, reduceMotion = false }) => {
    const [ms, setMs] = useState(null)

    useEffect(() => {
        if (!isEnabled || !targetDate) return undefined // render guard below hides the widget
        const calc = () => Math.max(0, +new Date(targetDate) - Date.now())
        const first = setTimeout(() => setMs(calc()), 0)
        const id = setInterval(() => setMs(calc()), 1000)
        return () => { clearTimeout(first); clearInterval(id) }
    }, [targetDate, isEnabled])

    if (!isEnabled || !ms) return null

    const days = Math.floor(ms / 86_400_000)
    const hours = Math.floor((ms / 3_600_000) % 24)
    const minutes = Math.floor((ms / 60_000) % 60)
    const seconds = Math.floor((ms / 1000) % 60)
    const u = urgencyOf(ms)
    const when = new Date(targetDate)
    const whenText = when.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) +
        ' · ' + when.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    // badge by calendar day, not by hours left (an exam at 6 AM tomorrow is "Tomorrow")
    const dayKey = (d) => d.toLocaleDateString('en-CA')
    const now = new Date()
    const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1)
    const lead = dayKey(when) === dayKey(now) ? 'Today' : dayKey(when) === dayKey(tomorrow) ? 'Tomorrow' : null

    return (
        <section
            className={`countdown animate-fade-in level-${u.level}`}
            style={{ '--cd-color': u.color, '--cd-beat': u.beat }}
            aria-label={`${title}: ${days} days ${hours} hours ${minutes} minutes left`}
        >
            <div className="flex items-center gap-3 min-w-0">
                <span className={`countdown-icon ${reduceMotion ? '' : 'is-beating'}`}>
                    <Clock size={18} />
                </span>
                <div className="min-w-0">
                    <p className="text-[16px] font-semibold text-[var(--text-primary)] truncate">
                        {lead && <span className="countdown-lead">{lead}</span>}
                        {title}
                    </p>
                    <p className="text-[13px] text-[var(--text-secondary)] tabular-nums truncate">{whenText}</p>
                </div>
            </div>

            <div className="flex items-start gap-2.5 sm:gap-4 flex-shrink-0">
                <Unit value={days} max={MAX_DAYS} label="Days" reduceMotion={reduceMotion} />
                <Unit value={hours} max={24} label="Hrs" reduceMotion={reduceMotion} />
                <Unit value={minutes} max={60} label="Mins" reduceMotion={reduceMotion} />
                <Unit value={seconds} max={60} label="Secs" live reduceMotion={reduceMotion} />
            </div>
        </section>
    )
}

export default CountdownWidget
