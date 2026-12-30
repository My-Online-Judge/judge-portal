import type { Submission } from '@/types/submission'

export const formatMs = (v: number | null | undefined): string => (v == null ? '-' : `${v} ms`)
export const formatMem = (v: number | null | undefined): string =>
    v == null ? '-' : `${(v / (1024 * 1024)).toFixed(1)} MB`
/** "40 / 100", or null when the problem has no points or the submission has no verdict yet. */
export const formatScore = ({ score, maxScore }: Pick<Submission, 'score' | 'maxScore'>): string | null =>
    maxScore == null ? null : `${score ?? 0} / ${maxScore}`
