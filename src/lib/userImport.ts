import { parseCsv } from '@/lib/csv'
import { isValidEmail, isValidPassword, isValidUsername } from '@/lib/userValidators'
import type { ImportUserRow } from '@/types/user'

/** The server's limit for one import. */
export const MAX_IMPORT_ROWS = 100

const COLUMNS = ['username', 'name', 'email', 'password'] as const
type Column = (typeof COLUMNS)[number]

export interface ParsedImport {
    rows: ImportUserRow[]
    /** Why the file as a whole cannot be imported. */
    problem?: string
    /** Row number (from 1, the header not counted) to what is wrong with it. */
    errors: Record<string, string>
}

// 32 characters, so each one takes 5 bits of a random byte. No i, l or o, which read as 1 or 0.
const PASSWORD_CHARS = 'abcdefghjkmnpqrstuvwxyz123456789'

export function generatePassword(): string {
    for (;;) {
        const bytes = crypto.getRandomValues(new Uint8Array(12))
        const password = Array.from(bytes, (b) => PASSWORD_CHARS[b & 31]).join('')
        if (isValidPassword(password)) return password
    }
}

/** Reads a users file: username and email columns required, name and password optional. The server checks again. */
export function parseUserImport(text: string): ParsedImport {
    const refuse = (problem: string): ParsedImport => ({ rows: [], errors: {}, problem })
    const [header, ...records] = parseCsv(text)
    if (!header) return refuse('The file is empty.')
    const columns = header.map((h) => h.trim().toLowerCase())
    const unknown = columns.filter((c) => !COLUMNS.includes(c as Column))
    if (unknown.length) return refuse(`Unknown column "${unknown[0]}". Use username, name, email and password.`)
    if (new Set(columns).size !== columns.length) return refuse('A column appears twice.')
    if (!columns.includes('username') || !columns.includes('email')) return refuse('The first line must name the columns username and email.')
    if (!records.length) return refuse('The file has no users under the header line.')
    if (records.length > MAX_IMPORT_ROWS) return refuse(`The file has ${records.length} users. Import at most ${MAX_IMPORT_ROWS} at a time.`)

    const errors: Record<string, string> = {}
    const rows = records.map((record, i) => {
        const cell = (column: Column) => record[columns.indexOf(column)] ?? ''
        const username = cell('username').trim()
        const row = {
            username,
            name: cell('name').trim() || username,
            email: cell('email').trim(),
            password: cell('password') || generatePassword(),
        }
        const error = record.length !== columns.length ? 'Has a different number of columns than the header' : rowError(row)
        if (error) errors[i + 1] = error
        return row
    })
    return { rows, errors }
}

function rowError(row: ImportUserRow): string | undefined {
    if (!isValidUsername(row.username)) return 'Username must be 3 to 32 letters, digits or underscores'
    if (!isValidEmail(row.email)) return 'Email is not valid'
    if (!isValidPassword(row.password)) return 'Password needs 8 characters with letters and digits'
    return undefined
}
