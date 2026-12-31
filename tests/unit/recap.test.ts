import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchRecap } from '../../src/data/api'
import { calendar, currentYear, slides, summarize, validUser, validYear, type Profile, type Repo } from '../../src/data/model'

const profile: Profile = { login: 'test-user', name: null, bio: null, avatar_url: '', created_at: '2010-03-15T00:00:00Z',
  public_repos: 0, followers: 0, following: 0 }
const repo = (i: number): Repo => ({
  full_name: 'test-user/project' + i, name: 'project' + i, description: null, fork: false, language: 'TypeScript',
  created_at: '2024-01-03T00:00:00Z', stargazers_count: i, forks_count: 1, html_url: 'https://github.com/test-user/project' + i,
})
const signal = () => new AbortController().signal
const lookup = () => fetchRecap(profile.login, 2024, signal())
afterEach(() => vi.unstubAllGlobals())

describe('GitHub recap', () => {
  it('validates login and years before requesting data', async () => {
    expect(validUser('wqzx0')).toBe(true)
    for (const user of ['-foo', 'foo--bar', 'foo-', 'foo/x', 'a'.repeat(40), '']) expect(validUser(user)).toBe(false)
    expect(validYear(2007)).toBe(false)
    expect(validYear(currentYear() + 1)).toBe(false)
    await expect(fetchRecap('foo/bar', 2024, signal())).rejects.toThrow('valid')
  })
  it('skips unavailable slides for empty accounts', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json(url.includes('/repos?') ? [] :
      url.includes('/search/') ? { incomplete_results: true } : profile)))
    const data = await lookup()
    expect(slides(summarize(data, false))).toEqual(['Welcome', 'Summary', 'Export'])
    expect(data.activity).toBeUndefined()
    expect(data.pulls).toBeUndefined()
  })
  it('paginates without double counting and separates annual creation from current rankings', async () => {
    const repos = Array.from({ length: 101 }, (_, i) => repo(i))
    repos[0].created_at = '2023-12-31T23:59:59Z'
    repos[100].fork = true
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('/search/')) return Response.json({ total_count: 0, incomplete_results: false })
      if (url.includes('/repos?')) return url.endsWith('page=1')
        ? Response.json(repos.slice(0, 100), { headers: { link: '<url>; rel="next"' } })
        : Response.json(repos.slice(99))
      return Response.json(profile)
    }))
    const data = await lookup()
    expect(data.repos).toHaveLength(101)
    const result = summarize(data, false)
    expect(result.created).toHaveLength(99)
    expect(result.popular[0].name).toBe('project99')
    expect(result.languages[0].percent).toBe(100)
    expect(summarize(data, true).popular[0].name).toBe('project100')
  })
  it('rejects missing profiles and accounts that joined later', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }))
    await expect(lookup()).rejects.toThrow('not found')
    vi.stubGlobal('fetch', async () => Response.json({ ...profile, created_at: '2025-01-01' }))
    await expect(lookup()).rejects.toThrow('joined GitHub in 2025')
  })
  it('recognizes rate limits and prevents requests after cancellation', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 403, headers: { 'x-ratelimit-remaining': '0' } }))
    await expect(lookup()).rejects.toMatchObject({ code: 429 })
    vi.stubGlobal('fetch', async (_: string, init: RequestInit) => {
      init.signal!.throwIfAborted()
      return Response.json(profile)
    })
    await expect(fetchRecap(profile.login, 2024, AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' })
  })
  it('preserves partial data without inferring missing metrics', async () => {
    vi.stubGlobal('fetch', async (url: string) => url.includes('/repos?') || url.includes('/search/')
      ? new Response(null, { status: 429 }) : Response.json(profile))
    const result = await lookup()
    expect(result.complete).toBe(false)
    expect(result.issues).toBeUndefined()
    expect(result.notices[0]).toContain('rate limit')
  })
  it('calculates streaks through leap day and ignores dates outside the selected year', () => {
    const days = ['2023-12-31', '2024-02-28', '2024-02-29', '2024-03-01', '2024-03-04', '2025-01-01']
      .map(date => ({ date, contributionCount: 1 }))
    const result = calendar(days, 2024)
    expect(result.longest).toBe(3)
    expect(result.total).toBe(4)
    expect(result.month.month).toBe('Feb')
  })
})
