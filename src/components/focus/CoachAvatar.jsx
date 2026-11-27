import { Heart } from 'lucide-react'

/**
 * Tachycardia's face: a heart in a soft orb that beats. Calm resting beat
 * normally, faster while thinking. `quiet` = no ring, for inline use.
 * Motion lives in .coach-avatar* (index.css) and stops for reduced motion.
 */
const CoachAvatar = ({ size = 40, busy = false, quiet = false }) => (
    <span
        className={`coach-avatar ${busy ? 'is-busy' : ''} ${quiet ? 'is-quiet' : ''}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
    >
        <Heart size={Math.round(size * 0.46)} fill="currentColor" strokeWidth={0} className="coach-avatar-heart" />
    </span>
)

export default CoachAvatar
