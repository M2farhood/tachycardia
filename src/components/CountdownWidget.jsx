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
                {/* one ring: sweeps with the seconds around a beating clock */}
                <span className="countdown-dial">
                    <PulseRing fraction={seconds / 60} isRunning size={52} stroke={3} reduceMotion={reduceMotion || seconds === 59}>
                        <span className={`countdown-icon ${reduceMotion ? '' : 'is-beating'}`}><Clock size={18} /></span>
                    </PulseRing>
                </span>
                <div className="min-w-0">
                    <p className="text-[16px] font-semibold text-[var(--text-primary)] truncate">
                        {lead && <span className="countdown-lead">{lead}</span>}
                        {title}
                    </p>
                    <p className="text-[13px] text-[var(--text-secondary)] tabular-nums truncate">{whenText}</p>
                </div>
            </div>

            {/* read in one glance: only the units that matter, big; seconds small */}
            <p className="countdown-read" aria-hidden="true">
                {days > 0 && <><RollingTime text={String(days)} reduceMotion={reduceMotion} /><small>{days === 1 ? 'day' : 'days'}</small></>}
                {(days > 0 || hours > 0) && <><RollingTime text={String(hours)} reduceMotion={reduceMotion} /><small>h</small></>}
                {days === 0 && <><RollingTime text={String(minutes).padStart(hours > 0 ? 2 : 1, '0')} reduceMotion={reduceMotion} /><small>min</small></>}
                <span className="countdown-secs"><RollingTime text={String(seconds).padStart(2, '0')} reduceMotion={reduceMotion} />s</span>
            </p>
        </section>
    )
}

export default CountdownWidget
