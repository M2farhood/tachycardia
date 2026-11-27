import test from 'node:test'
import assert from 'node:assert/strict'
import { parseQuickDay } from '../src/utils/quickDay.js'

// Saturday 2026-11-28, noon local
const now = new Date(2026, 10, 28, 12)

test('today / tomorrow at the end set the day and leave the words', () => {
    assert.deepEqual(parseQuickDay('Read chapter 4 tomorrow', now), { name: 'Read chapter 4', dueDate: '2026-11-29', label: 'Tomorrow' })
    assert.equal(parseQuickDay('Call clinic today', now).dueDate, '2026-11-28')
    assert.equal(parseQuickDay('Revise tmrw', now).dueDate, '2026-11-29')
})

test('a weekday means the next one, never today', () => {
    assert.equal(parseQuickDay('Lab report monday', now).dueDate, '2026-11-30')
    assert.equal(parseQuickDay('Groceries on sat', now).dueDate, '2026-12-05')
    assert.equal(parseQuickDay('Exam Friday', now).name, 'Exam')
})

test('ordinary last words are left alone', () => {
    assert.deepEqual(parseQuickDay('Plan Friday party', now), { name: 'Plan Friday party', dueDate: null, label: null })
    assert.deepEqual(parseQuickDay('today', now), { name: 'today', dueDate: null, label: null })
    assert.equal(parseQuickDay('Read 10 pages', now).dueDate, null)
})
