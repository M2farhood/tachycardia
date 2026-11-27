import { localDateKey, addDays } from './dateKeys.js'

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const SHORT = { sun: 0, mon: 1, tue: 2, tues: 2, wed: 3, thu: 4, thur: 4, thurs: 4, fri: 5, sat: 6 }

/**
 * "Read chapter 4 tomorrow" → { name: 'Read chapter 4', dueDate: '2026-11-29', label: 'Tomorrow' }.
 * Only a LAST word that is clearly a day is taken (today, tonight, tomorrow/tmrw, a weekday),
 * so a task like "Plan Friday party" keeps its words unless the day ends the line.
 */
export function parseQuickDay(text, now = new Date()) {
    const raw = String(text || '')
    const m = raw.match(/^(.*\S)\s+(?:on\s+)?(today|tonight|tomorrow|tmrw|tmr|[a-z]+)\s*$/i)
    if (!m) return { name: raw.trim(), dueDate: null, label: null }
    const word = m[2].toLowerCase()
    let offset = null
    let label = null
    if (word === 'today' || word === 'tonight') { offset = 0; label = 'Today' }
    else if (word === 'tomorrow' || word === 'tmrw' || word === 'tmr') { offset = 1; label = 'Tomorrow' }
    else {
        const idx = DAYS.indexOf(word) !== -1 ? DAYS.indexOf(word) : SHORT[word]
        if (idx === undefined || idx === -1) return { name: raw.trim(), dueDate: null, label: null }
        offset = (idx - now.getDay() + 7) % 7 || 7 // next such day, never today
        label = DAYS[idx][0].toUpperCase() + DAYS[idx].slice(1)
    }
    return { name: m[1].trim(), dueDate: localDateKey(addDays(now, offset)), label }
}
