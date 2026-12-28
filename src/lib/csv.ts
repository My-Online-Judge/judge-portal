import { downloadBlob } from '@/lib/download'

/**
 * Rows as RFC 4180 CSV: records end in CRLF, a field holding a comma, a double quote or a line break is quoted,
 * and a quote inside a quoted field is doubled. A field that a spreadsheet would run as a formula (one starting
 * with =, +, -, @, a tab or a carriage return) gets a leading apostrophe, the spreadsheet's own "this is text"
 * mark: the values here are typed by users (a name) and the file is opened in Excel.
 */
export function toCsv(rows: string[][]): string {
    return rows.map((row) => row.map(field).join(',') + '\r\n').join('')
}

function field(value: string): string {
    const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * RFC 4180 CSV as records, blank lines left out. A header line with semicolons and no comma is read as
 * semicolon-separated: that is what Excel writes where the comma is the decimal mark, Vietnamese included.
 */
export function parseCsv(input: string): string[][] {
    const text = input.replace(/^\uFEFF/, '')
    const header = text.split(/\r?\n/, 1)[0]!
    const separator = header.includes(';') && !header.includes(',') ? ';' : ','
    const records: string[][] = []
    let record: string[] = []
    let value = ''
    let quoted = false
    const endRecord = () => {
        record.push(value)
        value = ''
        if (record.some((v) => v.trim())) records.push(record)
        record = []
    }
    for (let i = 0; i < text.length; i++) {
        const c = text[i]!
        if (quoted) {
            if (c !== '"') value += c
            else if (text[i + 1] === '"') { value += c; i++ }
            else quoted = false
        } else if (c === '"' && !value) quoted = true
        else if (c === separator) { record.push(value); value = '' }
        else if (c === '\n') endRecord()
        else if (c !== '\r') value += c
    }
    endRecord()
    return records
}

/** Save CSV text as a file. The byte order mark makes Excel read UTF-8 (Vietnamese names) as such. */
export function downloadCsv(filename: string, text: string): void {
    downloadBlob(filename, new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' }))
}
