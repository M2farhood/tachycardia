import { generateId } from '../utils/templates'
/**
 * Shared lists by 6-digit code (server/share.js).
 * Which sections are shared lives on THIS device only (localStorage), so the
 * synced document and the phone app are unchanged.
 */
const KEY = 'study_tracker_shares' // { [tabId]: { code, memberId, token, isOwner } }
export const SHARES_EVENT = 'study-tracker-shares'

export const readShares = () => {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch { return {} }
}
const writeShares = (map) => {
    try { localStorage.setItem(KEY, JSON.stringify(map)) } catch { /* private mode */ }
    window.dispatchEvent(new Event(SHARES_EVENT))
}
export const rememberShare = (tabId, info) => writeShares({ ...readShares(), [tabId]: info })
export const forgetShare = (tabId) => { const m = readShares(); delete m[tabId]; writeShares(m) }

async function post(path, body) {
    let res
    try {
        res = await fetch(`/api/share${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body || {}),
        })
    } catch {
        throw Object.assign(new Error('No connection. Try again.'), { code: 'NETWORK' })
    }
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw Object.assign(new Error(data.error || 'Sharing failed, try again'), { code: data.code, status: res.status })
    return data
}

const taskList = (tab) => (tab.topics || []).map(t => ({ id: t.id, name: t.name }))
const doneIds = (tab) => (tab.topics || []).filter(t => t.completed).map(t => t.id)

export const createShare = (tab, name) =>
    post('', { title: tab.title, name, tasks: taskList(tab), done: doneIds(tab) })

export const joinShare = (code, name) => post(`/${code}/join`, { name })

export const syncShare = (tab, info, name) => post(`/${info.code}/sync`, {
    memberId: info.memberId,
    token: info.token,
    name,
    done: doneIds(tab),
    ...(info.isOwner ? { tasks: taskList(tab), title: tab.title } : {}),
})

export const leaveShare = (info) => post(`/${info.code}/leave`, { memberId: info.memberId, token: info.token })

// helper for creating the friend's section from a join reply
export const sectionFromShare = (view, defaultDuration) => ({
    id: generateId(),
    title: view.title,
    emoji: '👥',
    subtitle: '',
    notes: '',
    topics: view.tasks.map(t => ({ id: t.id, name: t.name, category: '', completed: false, timeEstimate: defaultDuration, subtasks: [] })),
    updatedAt: new Date().toISOString(),
})
