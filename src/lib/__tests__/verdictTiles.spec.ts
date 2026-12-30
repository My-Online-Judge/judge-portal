import { describe, expect, it } from 'vitest'
import { clipForDisplay, firstDiffLine, firstFailingOrSample, groupTests, passedCount, sortTests, tileLabel } from '../verdictTiles'
import type { TestCaseResult } from '@/types/submission'

const row = (name: string, result = 0, sample = false): TestCaseResult => ({
    name, result, sample, cpuTime: 1, realTime: 1, memory: 1,
})

describe('verdictTiles', () => {
    it('tileLabelUsesCodes', () => {
        const m: [number, string][] = [[0, 'AC'], [-1, 'WA'], [1, 'TLE'], [2, 'TLE'], [3, 'MLE'], [4, 'RE'], [5, 'SE'], [9, '?']]
        for (const [c, l] of m) expect(tileLabel(c)).toBe(l)
    })
    it('firstDiffLineCases', () => {
        expect(firstDiffLine('4', '4')).toBeNull()
        expect(firstDiffLine('4\n', '4')).toBeNull()
        expect(firstDiffLine('1\n2', '1\n3')).toBe(2)
        expect(firstDiffLine('1', '1\n2')).toBe(2)
        expect(firstDiffLine('a  \nb', 'a\nb')).toBeNull()
    })
    it('sortsNumerically', () => {
        const names = sortTests(['10', 'b', '2', 'a', '1'].map((n) => row(n))).map((r) => r.name)
        expect(names).toEqual(['1', '2', '10', 'a', 'b'])
    })
    it('firstFailingOrSampleOpensTheFirstFailureHiddenOrNot', () => {
        expect(firstFailingOrSample([row('1', 0, true), row('3', -1, false), row('2', -1, false)])).toBe('2')
    })
    it('firstFailingOrSampleFallsBackToTheFirstSample', () => {
        expect(firstFailingOrSample([row('3', 0, false), row('2', 0, true), row('1', 0, true)])).toBe('1')
    })
    it('firstFailingOrSampleWithoutSamplesTakesTheFirstTest', () => {
        expect(firstFailingOrSample([row('2', 0, false), row('1', 0, false)])).toBe('1')
        expect(firstFailingOrSample([])).toBeNull()
    })
    const scored = (name: string, points: number, subtask: number | null, result = 0, sample = false): TestCaseResult => ({
        ...row(name, result, sample), points, subtask,
    })
    const titles = (rows: TestCaseResult[]) => groupTests(rows).map((g) => [g.title, g.rows.map((r) => r.name)])
    it('groupsSamplesThenHiddenTestsWithoutPoints', () => {
        expect(titles([row('1', 0, true), row('2', -1)])).toEqual([['Samples', ['1']], ['Hidden tests', ['2']]])
        expect(titles([row('2')])).toEqual([['Hidden tests', ['2']]])
        expect(groupTests([])).toEqual([])
    })
    it('aSubtaskEarnsItsPointsOnlyWhenEveryTestInItPassed', () => {
        expect(titles([
            scored('1', 0, null, 0, true), scored('2', 10, null), scored('3', 20, null, -1),
            scored('4', 30, 10), scored('5', 5, 2), scored('6', 5, 2, 1), scored('7', 0, 10, 0, true),
        ])).toEqual([
            ['Samples', ['1']],
            ['Hidden tests · 10 / 30 points', ['2', '3']],
            ['Subtask 2 · 0 / 10 points', ['5', '6']],
            ['Subtask 10 · 30 / 30 points', ['4', '7']],
        ])
    })
    it('clipsAt16384', () => {
        const r = clipForDisplay('a'.repeat(20000))
        expect(r.shown.length).toBe(16384)
        expect(r.clipped).toBe(true)
        expect(r.totalChars).toBe(20000)
        expect(clipForDisplay('abc').clipped).toBe(false)
    })
    it('clipsAt200Lines', () => {
        const text = Array.from({ length: 300 }, (_, i) => `l${i}`).join('\n')
        const r = clipForDisplay(text)
        expect(r.shown.split('\n')).toHaveLength(200)
        expect(r.clipped).toBe(true)
    })
    it('passedCount', () => {
        expect(passedCount([row('1', 0), row('2', -1)])).toBe(1)
    })
})
