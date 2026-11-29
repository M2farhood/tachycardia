import { useEffect, useRef, useState, useCallback } from 'react'
import { Users, Copy, Check, LogOut } from 'lucide-react'
import { readShares, rememberShare, forgetShare, syncShare, leaveShare, SHARES_EVENT } from '../services/shareService'

/**
 * Shown under the section band when this section is shared by code.
 * Keeps progress in sync and shows everyone's "done of total".
 * A friend also receives tasks the owner adds later (once each — a task the
 * friend deletes is not sent back again).
 */
const SharedStrip = ({ tab, userName, defaultDuration, onTopicAdd }) => {
    const [map, setMap] = useState(readShares)
    const info = map[tab.id]
    const [state, setState] = useState(null) // last server view
    const [error, setError] = useState('')
    const [copied, setCopied] = useState(false)
    const [confirmLeave, setConfirmLeave] = useState(false)
    const timer = useRef(null)

    useEffect(() => {
        const on = () => setMap(readShares())
        window.addEventListener(SHARES_EVENT, on)
        return () => window.removeEventListener(SHARES_EVENT, on)
    }, [])

    const doSync = useCallback(async () => {
        if (!info) return
        try {
            const view = await syncShare(tab, info, userName)
            setState(view)
            setError('')
            if (!info.isOwner) {
                const seen = new Set(info.seen || [])
                const have = new Set((tab.topics || []).map(t => t.id))
                const fresh = view.tasks.filter(t => !have.has(t.id) && !seen.has(t.id))
                fresh.forEach(t => onTopicAdd(tab.id, {
                    id: t.id, name: t.name, category: '', completed: false,
                    timeEstimate: defaultDuration, subtasks: [],
                }))
                const allSeen = [...new Set([...seen, ...view.tasks.map(t => t.id)])]
                if (allSeen.length !== seen.size) rememberShare(tab.id, { ...info, seen: allSeen })
            }
        } catch (err) {
            if (err.code === 'NO_SUCH_CODE' || err.code === 'NOT_MEMBER') {
                setError(info.isOwner ? 'This list is no longer shared.' : 'The owner stopped sharing this list.')
            } else setError(err.message)
        }
    }, [info, tab, userName, defaultDuration, onTopicAdd])

    // sync when the tasks change (debounced), every 15 s, and when the tab comes back into view
    const topicsKey = (tab.topics || []).map(t => `${t.id}:${t.completed ? 1 : 0}:${t.name}`).join('|')
    useEffect(() => {
        if (!info) return undefined
        clearTimeout(timer.current)
        timer.current = setTimeout(doSync, 800)
        return () => clearTimeout(timer.current)
    }, [topicsKey, info?.code]) // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        if (!info) return undefined
        const id = setInterval(doSync, 15_000)
        const onVis = () => document.visibilityState === 'visible' && doSync()
        document.addEventListener('visibilitychange', onVis)
        return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis) }
    }, [info, doSync])

    if (!info) return null

    const copy = async () => {
        try { await navigator.clipboard.writeText(info.code) } catch { /* no clipboard */ }
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
    }
    const leave = async () => {
        try { await leaveShare(info) } catch { /* already gone */ }
        forgetShare(tab.id)
        setConfirmLeave(false)
    }

    const members = (state?.members || []).slice().sort((a, b) => (b.isYou - a.isYou) || (b.isOwner - a.isOwner))
    const spaced = `${info.code.slice(0, 3)} ${info.code.slice(3)}`

    return (
        <section className="shared-strip mx-6 mb-5 no-print" aria-label="Shared list">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-[15px] font-semibold">
                    <Users size={16} className="text-accent" />
                    {info.isOwner ? 'You shared this list' : 'Shared with you'}
                </p>
                <div className="flex items-center gap-2">
                    <button type="button" onClick={copy} className="share-code" title="Copy the code">
                        <span className="tabular-nums tracking-[0.12em]">{spaced}</span>
                        {copied ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                    {!confirmLeave ? (
                        <button type="button" onClick={() => setConfirmLeave(true)} className="text-[13px] text-[var(--text-tertiary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1" title={info.isOwner ? 'Stop sharing' : 'Leave'}>
                            <LogOut size={14} /> {info.isOwner ? 'Stop' : 'Leave'}
                        </button>
                    ) : (
                        <span className="text-[13px] flex items-center gap-2">
                            {info.isOwner ? 'Stop sharing for everyone?' : 'Leave this list?'}
                            <button type="button" onClick={leave} className="font-semibold text-[var(--color-danger)]">Yes</button>
                            <button type="button" onClick={() => setConfirmLeave(false)} className="text-[var(--text-tertiary)]">No</button>
                        </span>
                    )}
                </div>
            </div>

            {members.length > 0 && (
                <ul className="mt-3 flex flex-col gap-2">
                    {members.map(m => {
                        const pct = m.total ? Math.round((m.done / m.total) * 100) : 0
                        return (
                            <li key={m.id} className="grid grid-cols-[minmax(0,8rem)_1fr_auto] items-center gap-3 text-[14px]">
                                <span className="truncate font-medium">{m.isYou ? 'You' : m.name}{m.isOwner && !m.isYou ? ' (owner)' : ''}</span>
                                <span className="share-bar"><span style={{ width: `${pct}%` }} className={m.isYou ? 'is-you' : ''} /></span>
                                <span className="tabular-nums text-[var(--text-secondary)]">{m.done}/{m.total}</span>
                            </li>
                        )
                    })}
                </ul>
            )}
            {members.length === 1 && info.isOwner && (
                <p className="mt-2 text-[13px] text-[var(--text-tertiary)]">Send the code to a friend. They enter it in Settings → Join a shared list.</p>
            )}
            {error && <p className="mt-2 text-[13px] text-[var(--color-danger)]" role="alert">{error}</p>}
        </section>
    )
}

export default SharedStrip

