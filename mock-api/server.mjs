import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

// A read-only, in-memory API for browsing the portal without starting the OJ service stack.
const root = fileURLToPath(new URL('../dist/', import.meta.url))
const port = Number(process.env.PORT || 4174)
const now = Date.now()
const iso = (ms) => new Date(ms).toISOString()
const base = (id, createdAt = iso(now - 86_400_000)) => ({ id, createdAt, updatedAt: createdAt, createdBy: 'demo', updatedBy: 'demo' })

const problems = [
    {
        ...base('p-001'), title: 'Tổng từ 1 đến N', problemSlug: 'tong-1-den-n', subject: 'Tính tổng các số nguyên từ 1 đến N.',
        description: '<p>Cho số nguyên dương <code>N</code>. Hãy tính tổng <code>1 + 2 + … + N</code>.</p>',
        inputDescription: '<p>Một số nguyên dương <code>N</code> (1 ≤ N ≤ 10<sup>9</sup>).</p>',
        outputDescription: '<p>In ra tổng cần tìm.</p>', sampleInput: '5', sampleOutput: '15', hint: 'Dùng công thức cấp số cộng.',
        timeLimit: 1000, memoryLimit: 256, hardnessLevel: 1, status: 1, totalSubmission: 126, acceptedSubmission: 98, tags: ['beginner', 'math'],
        statisticInfo: { totalSubmission: 126, acceptedSubmission: 98 },
    },
    {
        ...base('p-002'), title: 'Binary search', problemSlug: 'binary-search', subject: 'Find a value in a sorted array.',
        description: '<p>Given a sorted array of <code>N</code> integers and a target <code>X</code>, find the first index of <code>X</code>, or report <code>-1</code> if it does not exist.</p>',
        inputDescription: '<p>The first line contains <code>N</code> and <code>X</code>. The second line contains the sorted array.</p>',
        outputDescription: '<p>Print the zero-based index, or <code>-1</code>.</p>', sampleInput: '5 7\n1 3 5 7 9', sampleOutput: '3', hint: 'Maintain a half-open search interval.',
        timeLimit: 1000, memoryLimit: 256, hardnessLevel: 1, status: 1, totalSubmission: 84, acceptedSubmission: 61, tags: ['binary-search', 'array'],
        statisticInfo: { totalSubmission: 84, acceptedSubmission: 61 },
    },
    {
        ...base('p-003'), title: 'Đếm số nguyên tố', problemSlug: 'kiem-tra-so-nguyen-to', subject: 'Đếm các số nguyên tố không vượt quá N.',
        description: '<p>Cho số nguyên <code>N</code>. Hãy đếm số lượng số nguyên tố trong đoạn từ 1 đến <code>N</code>.</p>',
        inputDescription: '<p>Một số nguyên <code>N</code> (1 ≤ N ≤ 10<sup>6</sup>).</p>', outputDescription: '<p>In ra số lượng số nguyên tố.</p>',
        sampleInput: '10', sampleOutput: '4', hint: 'Sàng Eratosthenes có thể xử lý toàn bộ giới hạn.',
        timeLimit: 1500, memoryLimit: 256, hardnessLevel: 2, status: 1, totalSubmission: 43, acceptedSubmission: 27, tags: ['math', 'number-theory'],
        statisticInfo: { totalSubmission: 43, acceptedSubmission: 27 },
    },
    {
        ...base('p-004'), title: 'Longest increasing subsequence', problemSlug: 'longest-increasing-subsequence', subject: 'Find the length of the longest strictly increasing subsequence.',
        description: '<p>Given an integer array, return the length of its longest strictly increasing subsequence.</p>',
        inputDescription: '<p>The first line contains <code>N</code>. The next line contains <code>N</code> integers.</p>', outputDescription: '<p>Print one integer: the length of the subsequence.</p>',
        sampleInput: '6\n10 9 2 5 3 7', sampleOutput: '3', hint: 'Can you keep only the smallest tail for each length?',
        timeLimit: 2000, memoryLimit: 512, hardnessLevel: 3, status: 1, totalSubmission: 31, acceptedSubmission: 12, tags: ['dynamic-programming', 'binary-search'],
        statisticInfo: { totalSubmission: 31, acceptedSubmission: 12 },
    },
]

const contestSummary = (slug, title, start, end, enrollment, problemCount) => ({
    slug, title, startsAt: iso(start), endsAt: iso(end), status: 'PUBLISHED',
    phase: now < start ? 'UPCOMING' : now < end ? 'RUNNING' : 'ENDED',
    problemCount, enrollment, enrolledCount: enrollment === 'REQUIRED' ? 24 : 0, enrolled: false,
})
const contests = [
    contestSummary('autumn-cup-demo', 'Autumn cup · practice', now - 45 * 60_000, now + 75 * 60_000, 'OPEN', 3),
    contestSummary('spring-cup-demo', 'Spring cup · warm-up', now + 2 * 86_400_000, now + 2 * 86_400_000 + 2 * 3_600_000, 'REQUIRED', 4),
    contestSummary('weekly-archive-demo', 'Weekly challenge · archive', now - 8 * 86_400_000, now - 8 * 86_400_000 + 90 * 60_000, 'OPEN', 2),
]
const contestProblems = (count) => problems.slice(0, count).map((p, i) => ({ label: String.fromCharCode(65 + i), problemSlug: p.problemSlug, title: p.title }))
const contestDetail = (summary) => ({
    ...summary, id: `demo-${summary.slug}`, virtualRun: null,
    description: 'A small read-only demo contest using sample problem data.',
    problems: summary.phase === 'UPCOMING' ? [] : contestProblems(summary.problemCount),
    myProgress: {}, serverTime: iso(now), membersOnly: false, freezeAt: null, frozen: false,
})

const languages = [
    { ...base('lang-cpp'), name: 'C++ 17', identifier: 'cpp17', extension: 'cpp', compileCommand: 'g++', runCommand: './main', seccompRule: '', srcName: 'main.cpp', exeName: 'main', compileMaxMemory: 1024, maxMemory: 256, editorFormat: 'cpp', disabled: false },
    { ...base('lang-python'), name: 'Python 3', identifier: 'python3', extension: 'py', compileCommand: '', runCommand: 'python3 main.py', seccompRule: '', srcName: 'main.py', exeName: '', compileMaxMemory: 512, maxMemory: 256, editorFormat: 'python', disabled: false },
    { ...base('lang-java'), name: 'Java 21', identifier: 'java21', extension: 'java', compileCommand: 'javac Main.java', runCommand: 'java Main', seccompRule: '', srcName: 'Main.java', exeName: 'Main', compileMaxMemory: 1024, maxMemory: 512, editorFormat: 'java', disabled: false },
]

const response = (data, pagination) => ({ status: 200, message: 'OK', data, ...(pagination ? { pagination } : {}), timestamp: iso(Date.now()) })
const json = (res, status, body) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    res.end(JSON.stringify(body))
}
const pagination = (page, size, total) => {
    const totalPages = Math.ceil(total / size)
    return { page, size, totalElements: total, totalPages, hasPrev: page > 0, hasNext: page + 1 < totalPages, prevPage: page > 0 ? page - 1 : null, nextPage: page + 1 < totalPages ? page + 1 : null }
}
const notFound = (res) => json(res, 404, { status: 404, message: 'Demo data not found', data: null, timestamp: iso(Date.now()) })

async function serveFile(pathname, res) {
    const safe = normalize(decodeURIComponent(pathname)).replace(/^([/\\]|\.\.(?:[/\\]|$))+/g, '')
    let file = join(root, safe || 'index.html')
    try {
        if ((await stat(file)).isDirectory()) file = join(file, 'index.html')
        const body = await readFile(file)
        const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon' }
        res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': extname(file) === '.html' ? 'no-store' : 'public, max-age=3600' })
        res.end(body)
    } catch {
        const body = await readFile(join(root, 'index.html'))
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
        res.end(body)
    }
}

const server = createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
    const path = url.pathname.replace(/^\/api\/v1/, '')
    if (req.method === 'GET' && url.pathname.startsWith('/api/v1/')) {
        if (path === '/auth/me') return json(res, 200, response(null))
        if (path === '/languages') return json(res, 200, response(languages))
        if (path === '/problems/tags') {
            const counts = new Map()
            for (const problem of problems) for (const tag of problem.tags || []) counts.set(tag, (counts.get(tag) || 0) + 1)
            return json(res, 200, response([...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))))
        }
        if (path === '/problems') {
            const search = (url.searchParams.get('search') || '').toLowerCase()
            const hardness = Number(url.searchParams.get('hardnessLevel'))
            const tag = url.searchParams.get('tag')
            const page = Math.max(0, Number(url.searchParams.get('page') || 0))
            const size = Math.max(1, Math.min(100, Number(url.searchParams.get('size') || 10)))
            const found = problems.filter((p) => (!search || `${p.title} ${p.problemSlug}`.toLowerCase().includes(search))
                && (!hardness || p.hardnessLevel === hardness) && (!tag || p.tags.includes(tag)))
            return json(res, 200, response(found.slice(page * size, (page + 1) * size), pagination(page, size, found.length)))
        }
        if (path.startsWith('/problems/')) {
            const slug = decodeURIComponent(path.slice('/problems/'.length))
            const problem = problems.find((p) => p.problemSlug === slug)
            return problem ? json(res, 200, response(problem)) : notFound(res)
        }
        if (path === '/leaderboard') {
            return json(res, 200, response([
                { rank: 1, user: { id: 'demo-u1', username: 'mika', name: 'Mika Sato' }, solved: 5 },
                { rank: 2, user: { id: 'demo-u2', username: 'ren', name: 'Ren Ito' }, solved: 3 },
                { rank: 2, user: { id: 'demo-u3', username: 'yui', name: 'Yui Tanaka' }, solved: 3 },
            ], pagination(0, 20, 3)))
        }
        if (path === '/contests') {
            return json(res, 200, response({
                running: contests.filter((c) => c.phase === 'RUNNING'),
                upcoming: contests.filter((c) => c.phase === 'UPCOMING'),
                past: contests.filter((c) => c.phase === 'ENDED'),
                serverTime: iso(now),
            }))
        }
        if (path.startsWith('/contests/') && path.endsWith('/scoreboard')) {
            const slug = decodeURIComponent(path.split('/')[2] || '')
            const contest = contests.find((c) => c.slug === slug)
            if (!contest) return notFound(res)
            const labels = contestProblems(contest.problemCount).map((p) => p.label)
            return json(res, 200, response({ labels, rows: [
                { rank: 1, virtual: false, user: { id: 'demo-u1', username: 'mika', name: 'Mika Sato' }, solved: Math.min(2, labels.length), penalty: 86, problems: { A: { solved: true, attempts: 1, minutes: 24, pending: 0 }, B: { solved: true, attempts: 2, minutes: 42, pending: 0 } } },
                { rank: 2, virtual: false, user: { id: 'demo-u2', username: 'ren', name: 'Ren Ito' }, solved: 1, penalty: 51, problems: { A: { solved: true, attempts: 1, minutes: 51, pending: 0 } } },
                { rank: 3, virtual: false, user: { id: 'demo-u3', username: 'yui', name: 'Yui Tanaka' }, solved: 0, penalty: 0, problems: { A: { solved: false, attempts: 2, minutes: null, pending: 0 } } },
            ], frozen: false }))
        }
        if (path.startsWith('/contests/') && path.endsWith('/messages')) {
            return json(res, 200, response({ announcements: [{ id: 'demo-a1', body: 'Welcome to the demo contest.', createdAt: iso(now) }], questions: [], canAsk: false }))
        }
        if (path.startsWith('/contests/')) {
            const parts = path.split('/').filter(Boolean)
            const slug = decodeURIComponent(parts[1] || '')
            const summary = contests.find((c) => c.slug === slug)
            if (!summary) return notFound(res)
            if (parts.length === 4 && parts[2] === 'problems') {
                const item = contestProblems(summary.problemCount).find((p) => p.label === decodeURIComponent(parts[3]))
                const problem = problems.find((p) => p.problemSlug === item?.problemSlug)
                return problem && summary.phase !== 'UPCOMING' ? json(res, 200, response(problem)) : notFound(res)
            }
            return json(res, 200, response(contestDetail(summary)))
        }
        return notFound(res)
    }
    if (req.method === 'GET' && url.pathname.startsWith('/api/')) return notFound(res)
    if (req.method !== 'GET' && url.pathname.startsWith('/api/')) return json(res, 501, { status: 501, message: 'The demo API is read-only', data: null, timestamp: iso(Date.now()) })
    return serveFile(url.pathname, res)
})

server.listen(port, '127.0.0.1', () => {
    console.log(`My OJ demo UI + read-only API: http://localhost:${port}`)
    console.log('Demo data is local, in-memory and resets when the server stops. Code submissions and admin writes are disabled.')
})
