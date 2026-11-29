/**
 * Study Tracker API server
 * --------------------------------------------------------------------------
 * Holds AI provider keys server-side and exposes /api/ai/* to the web and phone
 * apps, so secrets never ship in a bundle. Every AI route needs a signed-in
 * user and respects the daily caps (see guard.js). On the VPS this single
 * process also serves the built frontend (SERVE_STATIC=true).
 */

import 'dotenv/config'
import express from 'express'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { chat, focus, generateSteps, isConfigured } from './ai.js'
import { requireUser, withinLimits, recordUsage, usageSummary } from './guard.js'
import { createShare, joinShare, syncShare, leaveShare, ShareError } from './share.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const app = express()
const PORT = process.env.PORT || 8787

app.disable('x-powered-by')
app.set('trust proxy', 'loopback')
app.use(express.json({ limit: '200kb' }))

// Optional CORS — only needed if the API is served from a different origin than
// the web app. The phone app is native, so it never needs CORS.
const CORS_ORIGIN = process.env.CORS_ORIGIN
if (CORS_ORIGIN) {
    app.use((req, res, next) => {
        res.setHeader('Access-Control-Allow-Origin', CORS_ORIGIN)
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        if (req.method === 'OPTIONS') return res.sendStatus(204)
        next()
    })
}

// --- Health & status -------------------------------------------------------

app.get('/api/health', (req, res) => res.json({ ok: true }))

app.get('/api/ai/status', (req, res) => {
    const u = usageSummary()
    res.json({ isConfigured: isConfigured(), resting: u.costUsd >= u.budgetUsd })
})

// --- AI endpoints ----------------------------------------------------------

const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
const ai = [requireUser, withinLimits]

app.post('/api/ai/chat', ai, asyncRoute(async (req, res) => {
    const { messages, context } = req.body || {}
    if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: 'messages array is required' })
    }
    const result = await chat({ messages, context })
    recordUsage(req.uid, result.costUsd)
    res.json({ reply: result.reply, toolCalls: result.toolCalls })
}))

app.post('/api/ai/focus', ai, asyncRoute(async (req, res) => {
    const { messages, context } = req.body || {}
    if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: 'messages array is required' })
    }
    const result = await focus({ messages, context })
    recordUsage(req.uid, result.costUsd)
    res.json({ reply: result.reply, toolCalls: result.toolCalls })
}))

app.post('/api/ai/steps', ai, asyncRoute(async (req, res) => {
    const { taskName, context } = req.body || {}
    if (!taskName || typeof taskName !== 'string') {
        return res.status(400).json({ error: 'taskName is required' })
    }
    const { steps, costUsd } = await generateSteps({ taskName, context })
    recordUsage(req.uid, costUsd)
    res.json({ steps })
}))

// --- Public legal pages (store listings link here) ---------------------------
// /privacy and /delete-account. The contact line comes from SUPPORT_EMAIL in
// the server .env so the publisher can set it without a code change.

const PAGES_DIR = join(__dirname, 'pages')
const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const renderPage = (name) => {
    const style = readFileSync(join(PAGES_DIR, '_style.html'), 'utf8')
    const email = (process.env.SUPPORT_EMAIL || '').trim()
    const contact = email
        ? `Questions or requests: <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`
        : 'A support email address will be listed here by the app’s publisher.'
    return readFileSync(join(PAGES_DIR, `${name}.html`), 'utf8')
        .replace('{{STYLE}}', style)
        .replaceAll('{{CONTACT}}', contact)
        .replaceAll('{{UPDATED}}', '30 September 2026')
}
for (const name of ['privacy', 'delete-account']) {
    app.get(`/${name}`, (req, res) => {
        res.setHeader('Cache-Control', 'no-cache')
        res.type('html').send(renderPage(name))
    })
}

// --- Static frontend (single-process VPS deploys) --------------------------

if (process.env.SERVE_STATIC === 'true') {
    const distDir = join(__dirname, '..', 'dist')
    if (existsSync(distDir)) {
        app.use(express.static(distDir, { index: false, maxAge: '1h' }))
        app.get(/^(?!\/api).*/, (req, res) => {
            res.setHeader('Cache-Control', 'no-cache')
            // `root` keeps the path check relative to dist/, so a hidden folder
            // higher up the path (e.g. a .claude/ worktree) can't 404 the app.
            res.sendFile('index.html', { root: distDir })
        })
        console.log(`📦 Serving static frontend from ${distDir}`)
    } else {
        console.warn('⚠️  SERVE_STATIC=true but dist/ not found. Run `npm run build` first.')
    }
}

// --- Shared lists (6-digit code) ------------------------------------------
const shareRoute = (fn) => (req, res) => {
    try { res.json(fn(req)) } catch (err) {
        if (err instanceof ShareError) return res.status(err.status).json({ error: err.message, code: err.code })
        console.error('[share] error:', err.message)
        res.status(500).json({ error: 'Sharing failed, try again' })
    }
}
app.post('/api/share', shareRoute(req => createShare(req.body, req.ip)))
app.post('/api/share/:code/join', shareRoute(req => joinShare(req.params.code, req.body, req.ip)))
app.post('/api/share/:code/sync', shareRoute(req => syncShare(req.params.code, req.body, req.ip)))
app.post('/api/share/:code/leave', shareRoute(req => leaveShare(req.params.code, req.body)))

// --- Error handling --------------------------------------------------------

// Four arguments are what marks this as Express's error handler.
app.use((err, req, res, _next) => {
    const status = err.status || err.statusCode
    if (status && status < 500) {
        return res.status(status).json({ error: status === 404 ? 'Not found' : 'Bad request' })
    }
    console.error('[api] error:', err.message)
    if (err.code === 'NO_PROVIDER') {
        return res.status(503).json({ error: 'AI is not configured on the server.' })
    }
    res.status(502).json({ error: 'Tachycardia could not answer just now. Try again in a moment.' })
})

app.listen(PORT, '127.0.0.1', () => {
    console.log(`💓 Study Tracker API listening on 127.0.0.1:${PORT}`)
    console.log(`   AI configured: ${isConfigured()}`)
})
