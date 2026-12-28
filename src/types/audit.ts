/** Each service keeps its own log of what admins did in it. */
export type AuditService = 'identity' | 'problem' | 'submission'

export interface AuditEntry {
    id: string
    createdAt: string
    userId: string | null
    username: string | null
    ip: string | null
    method: string
    path: string
    /** The HTTP status the action was answered with. */
    status: number
}
