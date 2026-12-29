// Contests as problem-service serves them (/api/v1/contests). Times are ISO instants at whole seconds.

export type ContestStatus = 'DRAFT' | 'PUBLISHED'

/** Where a contest is in time; it runs over the half-open window [startsAt, endsAt). */
export type ContestPhase = 'UPCOMING' | 'RUNNING' | 'ENDED'

/**
 * Who may take part while it runs: everyone signed in, or only the users who registered first: freely (REQUIRED), with
 * the contest's password, or by an admin's invite. The last two are private: strangers read no more than the title and
 * the times (PASSWORD), or nothing at all (INVITE).
 */
export type ContestEnrollment = 'OPEN' | 'REQUIRED' | 'PASSWORD' | 'INVITE'

export interface ContestSummary {
    slug: string
    title: string
    startsAt: string
    endsAt: string
    status: ContestStatus
    phase: ContestPhase
    problemCount: number
    enrollment: ContestEnrollment
    /** How many users registered (0 for an open contest). */
    enrolledCount: number
    /** Whether the viewer registered; false when anonymous. */
    enrolled: boolean
}

export interface ContestList {
    running: ContestSummary[]
    upcoming: ContestSummary[]
    past: ContestSummary[]
    /** The server's clock when it answered: countdowns correct the browser's clock by it. */
    serverTime: string
}

export interface ContestProblemView {
    label: string
    problemSlug: string
    title: string
}

/** `attempts` counts the accepted try too: one wrong answer, then accepted, is 2. */
export interface ProblemProgress {
    solved: boolean
    attempts: number
}

/** The viewer's latest virtual contest: the finished contest taken against their own clock. */
export interface VirtualRun {
    startedAt: string
    endsAt: string
}

export interface ContestDetail {
    id: string
    slug: string
    title: string
    description: string | null
    startsAt: string
    endsAt: string
    status: ContestStatus
    phase: ContestPhase
    /** Empty before the start (and for a draft), except for problem editors. */
    problems: ContestProblemView[]
    /** How many there are, shown or not. */
    problemCount: number
    /** The caller's progress by label, for tried problems only; empty when anonymous or the token lapsed. */
    myProgress: Record<string, ProblemProgress>
    serverTime: string
    enrollment: ContestEnrollment
    enrolledCount: number
    enrolled: boolean
    /** A private contest the caller has not joined: no description, problems, scoreboard or messages. */
    membersOnly: boolean
    /** When the scoreboard freezes; null when it never does. */
    freezeAt: string | null
    /** Whether contestants see a frozen scoreboard now. */
    frozen: boolean
    /** Going on or finished; null when the viewer has none, or the contest is not over. */
    virtualRun: VirtualRun | null
}

/** The answer to a register or withdraw. */
export interface EnrollmentState {
    enrolled: boolean
    enrolledCount: number
}

/** The answer to an admin's invite. */
export interface InviteResult {
    added: number
    alreadyIn: number
}

/** One registered user, as the admin's participants list shows them. */
export interface EnrollmentRow {
    user: ScoreboardUser
    enrolledAt: string
}

export interface ScoreboardCell {
    solved: boolean
    /** Counts the accepted try too; compile and system errors never count. */
    attempts: number
    /** Whole minutes from the start to the first accepted submit; null while unsolved. */
    minutes: number | null
    /** Tries since the freeze, result unknown; 0 when not frozen and for contest editors. */
    pending: number
}

export interface ScoreboardUser {
    id: string
    /** Null when identity does not know the user or is down. */
    username: string | null
    name: string | null
}

export interface ScoreboardRow {
    /** Rows with equal solved and penalty share a rank. */
    rank: number
    user: ScoreboardUser
    solved: number
    /** Minutes: the solve times plus 20 per wrong try before each accept. */
    penalty: number
    /** A cell per label the contestant has something counted on. */
    problems: Record<string, ScoreboardCell>
    /** The viewer's virtual contest, on their own virtual standings only. */
    virtual: boolean
}

export interface Scoreboard {
    /** The contest's labels in contest order. Before the start there are labels and no rows. */
    labels: string[]
    rows: ScoreboardRow[]
    /** Contestants see it as it stood at the freeze; contest editors always get the real scores. */
    frozen: boolean
}

export interface ContestAnnouncement {
    id: string
    body: string
    createdAt: string
}

export interface ContestQuestion {
    id: string
    /** Null when it is about the contest as a whole. */
    problemLabel: string | null
    body: string
    askedAt: string
    answer: string | null
    answeredAt: string | null
    /** Whether every contestant reads the question and its answer. */
    published: boolean
    mine: boolean
    /** For contest editors only. */
    askedBy: ScoreboardUser | null
}

/** Newest first. Plain text: always shown as text, never as HTML. */
export interface ContestMessages {
    announcements: ContestAnnouncement[]
    questions: ContestQuestion[]
    canAsk: boolean
}

/** Create or update body. `slug` is ignored on update; send `startsAt`/`endsAt` back as returned. */
export interface ContestPayload {
    slug?: string
    title: string
    description: string
    startsAt: string
    endsAt: string
    status: ContestStatus
    /** Required on create. Left out on update, the list stays as it is. */
    problemSlugs?: string[]
    /** Required on create. Left out on update, the kind stays as it is. */
    enrollment?: ContestEnrollment
    /** For a PASSWORD contest. Left out on update, the password stays; it is never sent back. */
    password?: string
    /** The scoreboard freezes this long before the end; 0 never. Left out on update, it stays. */
    freezeMinutes?: number
}
