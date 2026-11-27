import test from 'node:test'
import assert from 'node:assert/strict'
import { weekFromTimeLog, formatMinutes } from '../src/utils/week.js'

// Saturday 2026-11-28 → week is Mon 23 … Sun 29
const now = new Date(2026, 10, 28, 12)

test('buckets this Mon–Sun week and ignores other weeks', () => {
    const w = weekFromTimeLog({ '2026-11-22': 9999, '2026-11-24': 3600, '2026-11-28': 1500, '2026-11-30': 600 }, now)
    assert.deepEqual(w.days.map(d => d.key), ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'])
    assert.deepEqual(w.days.map(d => d.minutes), [0, 60, 0, 0, 0, 25, 0])
    assert.equal(w.total, 85)
    assert.equal(w.best.label, 'Tue')
    assert.equal(w.days[5].isToday, true)
    assert.equal(w.days[6].isFuture, true)
})

test('empty week has no best day', () => {
    const w = weekFromTimeLog({}, now)
    assert.equal(w.total, 0)
    assert.equal(w.best, null)
})

test('formats minutes', () => {
    assert.equal(formatMinutes(45), '45 min')
    assert.equal(formatMinutes(200), '3h 20m')
    assert.equal(formatMinutes(60), '1h')
})
