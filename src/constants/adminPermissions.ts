export const CONTEST_ANY = ['contest:create', 'contest:update', 'contest:delete']

/** Holding any of these shows the Admin link and opens the dashboard. */
export const ADMIN_ANY = [
    'problem:create', 'problem:update', 'problem:delete', 'submission:read_any', ...CONTEST_ANY,
    'judgeserver:read', 'language:update', 'role:read', 'user:read', 'audit:read',
]
