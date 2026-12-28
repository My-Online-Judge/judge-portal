// The kinds of contest registration, in one place: which of them have a participants list, and their names.
import type { ContestEnrollment } from '@/types/contest'

/** Whether a user must be registered to see the problems and submit while it runs. */
export const needsRegistration = (kind: ContestEnrollment): boolean => kind !== 'OPEN'

/** Whether strangers are kept out for good, after the end too. */
export const isPrivate = (kind: ContestEnrollment): boolean => kind === 'PASSWORD' || kind === 'INVITE'

/** For a table cell or a fact line. */
export const ENROLLMENT_NAMES: Record<ContestEnrollment, string> = {
    OPEN: 'Open to everyone',
    REQUIRED: 'Registration required',
    PASSWORD: 'Password required',
    INVITE: 'By invitation',
}
