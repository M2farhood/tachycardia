import { localDateKey, addDays } from './dateKeys.js'

const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/**
 * This week (Mon–Sun) from the synced timeLog ({ 'YYYY-MM-DD': seconds }).
 * Returns { days: [{ key, label, minutes, isToday, isFuture }], total, best }.
 */
export function weekFromTimeLog(timeLog = {}, now = new Date()) {
    const todayKey = localDateKey(now)
    const monday = addDays(now, -((now.getDay() + 6) % 7))
    const days = NAMES.map((label, i) => {
        const key = localDateKey(addDays(monday, i))
        return {
            key, label,
            minutes: Math.round((Number(timeLog?.[key]) || 0) / 60),
            isToday: key === todayKey,
            isFuture: key > todayKey,
        }
    })
    const total = days.reduce((s, d) => s + d.minutes, 0)
    const best = total > 0 ? days.reduce((a, b) => (b.minutes > a.minutes ? b : a)) : null
    return { days, total, best }
}

export const formatMinutes = (m) => (m >= 60 ? (m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`) : `${m} min`)
