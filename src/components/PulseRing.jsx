import { useId } from 'react'

/**
 * The timer's living ring. A gradient arc drains as time passes, a glowing
 * "head" rides the end of the arc, and while running the whole ring breathes
 * like a slow heartbeat. Pure SVG + CSS (see .pulse-* in index.css), so it
 * costs nothing on the main thread. `fraction` = how much time is LEFT (1→0).
 */
const PulseRing = ({ fraction = 1, isRunning = false, size = 320, stroke = 10, reduceMotion = false, cssSize, children }) => {
    const id = useId().replace(/:/g, '')
    const f = Math.min(1, Math.max(0, fraction))
    const r = (size - stroke * 2) / 2
    const c = size / 2
    const circ = 2 * Math.PI * r
    const angle = -90 + 360 * f // head position, clockwise from 12 o'clock
    const hx = c + r * Math.cos((angle * Math.PI) / 180)
    const hy = c + r * Math.sin((angle * Math.PI) / 180)
    const tr = reduceMotion ? 'none' : 'stroke-dashoffset 1s linear'

    return (
        <div
            className={`pulse-ring ${isRunning && !reduceMotion ? 'is-running' : ''}`}
            style={{ width: cssSize || size, height: cssSize || size }}
        >
            <svg width="100%" height="100%" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
                <defs>
                    <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="var(--color-accent)" />
                        <stop offset="100%" stopColor="var(--color-accent-2)" />
                    </linearGradient>
                    <filter id={`b${id}`} x="-50%" y="-50%" width="200%" height="200%">
                        <feGaussianBlur stdDeviation={stroke * 0.9} />
                    </filter>
                </defs>
                {/* tick marks: one per minute-ish, 60 around */}
                {size >= 100 && <g className="pulse-ticks">
                    {Array.from({ length: 60 }, (_, i) => {
                        const a = (i / 60) * 2 * Math.PI - Math.PI / 2
                        const inner = r - stroke * 1.6 - (i % 5 === 0 ? 6 : 0)
                        const outer = r - stroke * 1.1
                        return (
                            <line key={i}
                                x1={c + inner * Math.cos(a)} y1={c + inner * Math.sin(a)}
                                x2={c + outer * Math.cos(a)} y2={c + outer * Math.sin(a)}
                                className={i / 60 < f ? 'on' : ''}
                            />
                        )
                    })}
                </g>}
                <circle cx={c} cy={c} r={r} fill="none" strokeWidth={stroke} className="pulse-track" />
                <g transform={`rotate(-90 ${c} ${c})`}>
                    {/* soft glow copy of the arc */}
                    <circle cx={c} cy={c} r={r} fill="none" strokeWidth={stroke} stroke={`url(#g${id})`}
                        strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - f)}
                        filter={`url(#b${id})`} className="pulse-glow" style={{ transition: tr }} />
                    <circle cx={c} cy={c} r={r} fill="none" strokeWidth={stroke} stroke={`url(#g${id})`}
                        strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - f)}
                        style={{ transition: tr }} />
                </g>
                {f > 0.002 && (
                    <g className="pulse-head" style={{ transform: `translate(${hx}px, ${hy}px)`, transition: reduceMotion ? 'none' : 'transform 1s linear' }}>
                        <circle r={stroke * 1.6} className="pulse-head-halo" />
                        <circle r={stroke * 0.55} className="pulse-head-dot" />
                    </g>
                )}
            </svg>
            <div className="pulse-center">{children}</div>
        </div>
    )
}

/** Clock digits that roll upward when they change. */
export const RollingTime = ({ text, reduceMotion = false }) => (
    <span className="rolling-time" aria-label={text}>
        {text.split('').map((ch, i) => (
            <span key={`${i}-${ch}`} className={`roll-char ${reduceMotion ? '' : 'roll-in'} ${ch === ':' ? 'roll-colon' : ''}`} aria-hidden="true">
                {ch}
            </span>
        ))}
    </span>
)

export default PulseRing
