import { describe, expect, it } from 'vitest'
import { parseCsv, toCsv } from '@/lib/csv'
import { generatePassword, parseUserImport } from '@/lib/userImport'
import { isValidPassword } from '@/lib/userValidators'

describe('parseCsv', () => {
    it('reads back what toCsv wrote, quotes and line breaks included', () => {
        const rows = [['username', 'name'], ['a', 'Lê, "Ê"'], ['b', 'two\nlines'], ['c', '']]
        expect(parseCsv('\uFEFF' + toCsv(rows))).toEqual(rows)
    })

    it("reads Excel's semicolons, LF endings, blank lines and a last line without an end", () => {
        expect(parseCsv('username;email\n\na;a@x.io\n  \nb;b,c@x.io')).toEqual([['username', 'email'], ['a', 'a@x.io'], ['b', 'b,c@x.io']])
    })
})

describe('parseUserImport', () => {
    it('fills a blank name with the username and a blank password with a valid one', () => {
        const { rows, errors, problem } = parseUserImport('Email,Username\na@x.io,alice\n')
        expect(problem).toBeUndefined()
        expect(errors).toEqual({})
        expect(rows[0]).toMatchObject({ username: 'alice', name: 'alice', email: 'a@x.io' })
        expect(isValidPassword(rows[0]!.password)).toBe(true)
    })

    it.each([
        ['', 'empty'],
        ['username,email\n', 'no users'],
        ['name,email\nA,a@x.io', 'username and email'],
        ['username,email,role\na,a@x.io,SYS_ROOT', 'Unknown column "role"'],
        ['username,email,email\na,a@x.io,b@x.io', 'twice'],
        ['username,email\n' + 'abc,a@x.io\n'.repeat(101), '101 users'],
    ])('refuses the file %j', (text, message) => {
        const parsed = parseUserImport(text)
        expect(parsed.problem).toContain(message)
        expect(parsed.rows).toEqual([])
    })

    it('names the wrong rows by number', () => {
        const { errors } = parseUserImport('username,email,password\nalice,a@x.io,Secret12\nb,b@x.io,\ncarol,nope,\ndave,d@x.io,short\nerin,e@x.io\n')
        expect(Object.keys(errors)).toEqual(['2', '3', '4', '5'])
        expect(errors['5']).toContain('number of columns')
    })
})

it('generated passwords pass the server rules and differ', () => {
    const made = Array.from({ length: 200 }, generatePassword)
    expect(made.every(isValidPassword)).toBe(true)
    expect(new Set(made).size).toBe(200)
})
