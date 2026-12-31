// Optional, same-origin OAuth service. The static site does not require this file.
import { createServer } from 'node:http'
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'

const { GITHUB_CLIENT_ID: client_id, GITHUB_CLIENT_SECRET: client_secret, APP_ORIGIN, PORT = '8787' } = process.env
if (!client_id || !client_secret || !APP_ORIGIN) throw Error('Set GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET and APP_ORIGIN.')
const origin = new URL(APP_ORIGIN)
if (origin.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(origin.hostname)) throw Error('Use HTTPS outside localhost.')
const redirect_uri = new URL('/api/callback', origin).href
const sessions = new Map()
const pending = new Map()
const random = () => randomBytes(32).toString('base64url')
const root = resolve('dist')
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.html': 'text/html' }
const cookie = (key, value, age) => key + '=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + age + (origin.protocol === 'https:' ? '; Secure' : '')
const query = `query Recap($login: String!, $start: DateTime!, $end: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $start, to: $end) {
      totalCommitContributions totalPullRequestReviewContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
      commitContributionsByRepository(maxRepositories: 100) { repository { nameWithOwner isPrivate } contributions { totalCount } }
      issueContributionsByRepository(maxRepositories: 100) { repository { nameWithOwner isPrivate } contributions { totalCount } }
      pullRequestContributionsByRepository(maxRepositories: 100) { repository { nameWithOwner isPrivate } contributions { totalCount } }
      pullRequestReviewContributionsByRepository(maxRepositories: 100) { repository { nameWithOwner isPrivate } contributions { totalCount } }
    }
  }
}`
setInterval(() => {
  for (const map of [pending, sessions]) for (const [id, value] of map) if (value.expires < Date.now()) map.delete(id)
}, 60000).unref()

async function yearData(token, login, year) {
  const start = year + '-01-01T00:00:00Z'
  const end = new Date(Math.min(Date.now(), Date.UTC(year + 1, 0, 1) - 1)).toISOString()
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { login, start, end } }), signal: AbortSignal.timeout(15000),
  })
  const json = await response.json()
  const c = json.data?.user?.contributionsCollection
  if (!response.ok || !c || json.errors) throw Error('Contribution data unavailable')
  const groups = [c.commitContributionsByRepository, c.issueContributionsByRepository,
    c.pullRequestContributionsByRepository, c.pullRequestReviewContributionsByRepository]
  const counts = new Map()
  for (const group of groups) for (const { repository, contributions } of group) {
    if (repository.isPrivate) continue
    const name = repository.nameWithOwner
    counts.set(name, (counts.get(name) ?? 0) + contributions.totalCount)
  }
  const repositories = [...counts].map(([name, count]) => ({ name, count })).sort((a,b) => b.count - a.count)
  return { total: c.contributionCalendar.totalContributions, commits: c.totalCommitContributions,
    reviews: c.totalPullRequestReviewContributions, days: c.contributionCalendar.weeks.flatMap(w => w.contributionDays),
    repositories, complete: groups.every(group => group.length < 100),
    external: repositories.filter(r => r.name.split('/')[0].toLowerCase() !== login.toLowerCase()).length }
}

async function serve(req, res) {
  const url = new URL(req.url, origin)
  const route = url.pathname
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }
  const json = (value, status = 200) => res.writeHead(status, { ...headers, 'Content-Type': 'application/json' }).end(JSON.stringify(value))
  const redirect = (to, value) => res.writeHead(302, { ...headers, Location: to, 'Set-Cookie': value }).end()
  const cookies = Object.fromEntries((req.headers.cookie ?? '').split('; ').map(s => s.split('=')))
  const session = sessions.get(cookies.gitwrap)
  const authenticated = session && session.expires > Date.now()
  if (route === '/api/logout' && req.method === 'POST' && req.headers.origin === origin.origin) {
    sessions.delete(cookies.gitwrap)
    return redirect('/', cookie('gitwrap', '', 0))
  }
  if (req.method !== 'GET') return json({ error: 'Method not permitted' }, 405)
  if (route === '/api/session') return json({ authenticated: !!authenticated })
  if (route === '/api/login') {
    if (pending.size > 2000) return json({ error: 'Too many requests' }, 429)
    const state = random(), verifier = random()
    pending.set(state, { verifier, expires: Date.now() + 600000 })
    const code_challenge = createHash('sha256').update(verifier).digest('base64url')
    const params = new URLSearchParams({ client_id, redirect_uri, state, code_challenge, code_challenge_method: 'S256' })
    return redirect('https://github.com/login/oauth/authorize?' + params, cookie('gitwrap_login', state, 600))
  }
  if (route === '/api/callback') {
    const state = url.searchParams.get('state') ?? ''
    const saved = pending.get(state)
    const stored = cookies.gitwrap_login ?? ''
    if (!saved || saved.expires < Date.now() || !url.searchParams.get('code') || Buffer.byteLength(state) !== Buffer.byteLength(stored) ||
        !timingSafeEqual(Buffer.from(state), Buffer.from(stored))) return json({ error: 'Invalid login session' }, 403)
    pending.delete(state)
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id, client_secret, code: url.searchParams.get('code'), redirect_uri, code_verifier: saved.verifier }),
      signal: AbortSignal.timeout(12000),
    })
    const result = await response.json()
    if (!result.access_token || result.scope) return json({ error: 'Authentication failed or excessive permissions granted.' }, 403)
    if (sessions.size >= 2000) return json({ error: 'Too many sessions' }, 429)
    const id = random()
    sessions.set(id, { token: result.access_token, expires: Date.now() + 3600000 })
    return redirect('/', [cookie('gitwrap_login', '', 0), cookie('gitwrap', id, 3600)])
  }
  if (route === '/api/year') {
    if (!authenticated) return json({ error: 'Sign in required' }, 401)
    const user = url.searchParams.get('user') ?? '', year = Number(url.searchParams.get('year'))
    if (!/^(?!-)(?!.*--)[a-zA-Z0-9-]{1,39}(?<!-)$/.test(user) || !Number.isInteger(year) || year < 2008 || year > new Date().getUTCFullYear()) {
      return json({ error: 'Invalid account or year' }, 400)
    }
    return json(await yearData(session.token, user, year))
  }
  const file = resolve(root, '.' + (route === '/' ? '/index.html' : route))
  if (!file.startsWith(root + sep) || !Object.hasOwn(mime, extname(file))) return json({ error: 'Not found' }, 404)
  let body = await readFile(file)
  if (route === '/' || route === '/index.html') {
    body = body.toString().replace('</head>', '<meta name="gitwrap-auth" content="enabled"></head>')
  }
  res.writeHead(200, { ...headers, 'Content-Type': mime[extname(file)] }).end(body)
}

createServer((req, res) => serve(req, res).catch(() => {
  if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end('{"error":"Service unavailable"}')
})).listen(Number(PORT), '127.0.0.1')
