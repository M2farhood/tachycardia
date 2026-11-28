// A light-theme colour variant chosen on THIS device only (not synced), so the
// shared `settings.theme` stays 'dark' | 'light' and the phone app is unaffected.
const KEY = 'study_tracker_light_palette'
export const PALETTE_EVENT = 'study-tracker-palette'

export const getPalette = () => {
    try { return localStorage.getItem(KEY) || 'default' } catch { return 'default' }
}

export const setPalette = (name) => {
    try {
        if (name && name !== 'default') localStorage.setItem(KEY, name)
        else localStorage.removeItem(KEY)
    } catch { /* private mode: this tab only */ }
    window.dispatchEvent(new Event(PALETTE_EVENT))
}
