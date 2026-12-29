import type { ScoreboardUser } from '@/types/contest'

export interface LeaderboardRow {
    /** Users with equally many solved problems share a rank. */
    rank: number
    user: ScoreboardUser
    /** Public problems solved, each counted once. */
    solved: number
}
