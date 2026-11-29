/**
 * Shared lists: share one section with friends by a 6-digit code.
 * --------------------------------------------------------------------------
 * - The owner creates a share (title + tasks) and gets a code.
 * - A friend joins with the code and gets a copy of the tasks.
 * - Everyone "syncs" which of the shared tasks they have finished; the reply
 *   carries everyone's progress (name + done count), never anyone's token.
 * - Only the owner can change the task list (new tasks reach friends).
 *
 * Storage is one JSON file in server/data (same pattern as the AI usage file).
 * No sign-in needed; each member gets a random token that proves "this is me".
 * Join attempts are rate-limited per IP so codes can't be guessed in bulk.
 */
import { randomBytes, randomInt } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const FILE = join(__dirname, 'data', 'shares.json')

const MAX_SHARES = 20000
const MAX_TASKS = 200
const MAX_MEMBERS = 30
const MAX_NAME = 200

let shares = {}
try { shares = JSON.parse(readFileSync(FILE, 'utf8')) } catch { shares = {} }

let saveTimer = null
const save = () => {
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
        try {
            if (!existsSync(dirname(FILE))) mkdirSync(dirname(FILE), { recursive: true })
            writeFileSync(FILE + '.tmp', JSON.stringify(shares))
            renameSync(FILE + '.tmp', FILE)
        } catch (err) { console.error('[share] save failed', err.message) }
    }, 300)
}

// --- small helpers ----------------------------------------------------------
class ShareError extends Error {
    constructor(status, code, message) { super(message); this.status = status; this.code = code }
}
const clean = (s, max = MAX_NAME) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const cleanTasks = (tasks) => (Array.isArray(tasks) ? tasks : [])
    .slice(0, MAX_TASKS)
    .map(t => ({ id: clean(t?.id, 64), name: clean(t?.name) }))
    .filter(t => t.id && t.name)
const cleanCode = (c) => String(c ?? '').replace(/\D/g, '')

const newCode = () => {
    for (let i = 0; i < 50; i++) {
        const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
        if (!shares[code]) return code
    }
    throw new ShareError(503, 'BUSY', 'Could not make a code, try again')
}
const newMember = (name, isOwner) => ({
    id: randomBytes(8).toString('hex'),
    token: randomBytes(18).toString('base64url'),
    name: clean(name, 40) || 'Friend',
    isOwner,
    done: [],
    at: new Date().toISOString(),
})

// Per-IP limits (in memory): joins are the guessable path, keep them tight.
const hits = new Map()
const limit = (ip, kind, max, windowMs = 60_000) => {
    const key = `${kind}:${ip}`
    const now = Date.now()
    const list = (hits.get(key) || []).filter(t => now - t < windowMs)
    if (list.length >= max) throw new ShareError(429, 'RATE_LIMIT', 'Too many tries, wait a minute')
    list.push(now)
    hits.set(key, list)
}

const view = (share, me) => ({
    code: share.code,
    title: share.title,
    tasks: share.tasks,
    members: Object.values(share.members).map(m => ({
        id: m.id,
        name: m.name,
        isOwner: m.isOwner,
        isYou: m.id === me,
        done: m.done.filter(id => share.tasks.some(t => t.id === id)).length,
        total: share.tasks.length,
        at: m.at,
    })),
})

const auth = (share, memberId, token) => {
    const m = share.members[String(memberId || '')]
    if (!m || m.token !== String(token || '')) throw new ShareError(403, 'NOT_MEMBER', 'This device is not part of that list')
    return m
}

// --- actions ----------------------------------------------------------------
export function createShare(body, ip) {
    limit(ip, 'create', 10)
    if (Object.keys(shares).length >= MAX_SHARES) throw new ShareError(503, 'FULL', 'Sharing is full right now')
    const tasks = cleanTasks(body?.tasks)
    const code = newCode()
    const owner = newMember(body?.name, true)
    shares[code] = {
        code,
        title: clean(body?.title, 60) || 'Shared list',
        tasks,
        members: { [owner.id]: { ...owner, done: (body?.done || []).map(String) } },
        createdAt: new Date().toISOString(),
    }
    save()
    return { ...view(shares[code], owner.id), memberId: owner.id, token: owner.token }
}

export function joinShare(rawCode, body, ip) {
    limit(ip, 'join', 15)
    const share = shares[cleanCode(rawCode)]
    if (!share) throw new ShareError(404, 'NO_SUCH_CODE', 'No list has that code')
    if (Object.keys(share.members).length >= MAX_MEMBERS) throw new ShareError(409, 'FULL', 'That list is full')
    const m = newMember(body?.name, false)
    share.members[m.id] = m
    save()
    return { ...view(share, m.id), memberId: m.id, token: m.token }
}

export function syncShare(rawCode, body, ip) {
    limit(ip, 'sync', 120)
    const share = shares[cleanCode(rawCode)]
    if (!share) throw new ShareError(404, 'NO_SUCH_CODE', 'That list no longer exists')
    const m = auth(share, body?.memberId, body?.token)
    if (body?.name) m.name = clean(body.name, 40) || m.name
    if (Array.isArray(body?.done)) m.done = body.done.slice(0, MAX_TASKS).map(String)
    if (m.isOwner && Array.isArray(body?.tasks)) {
        share.tasks = cleanTasks(body.tasks)
        if (body.title) share.title = clean(body.title, 60) || share.title
    }
    m.at = new Date().toISOString()
    save()
    return view(share, m.id)
}

export function leaveShare(rawCode, body) {
    const share = shares[cleanCode(rawCode)]
    if (!share) return { ok: true }
    const m = auth(share, body?.memberId, body?.token)
    if (m.isOwner) delete shares[share.code] // owner stops sharing → code is gone
    else delete share.members[m.id]
    save()
    return { ok: true }
}

export { ShareError }
