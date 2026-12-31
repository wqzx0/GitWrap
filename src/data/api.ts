import { validUser, validYear, type Activity, type Data, type Profile, type Repo } from './model'

const api = 'https://api.github.com'
export class GithubError extends Error {
  constructor(message: string, public code: number, public retryAt?: number) { super(message) }
}

async function request<T>(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
    headers: { Accept: 'application/vnd.github+json' } }).catch(error => {
    signal.throwIfAborted()
    throw new GithubError(error.name === 'TimeoutError' ? 'The request timed out. Try again.' :
      'Could not reach GitHub. Check your connection and try again.', 0)
  })
  if (!response.ok) {
    const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000
    const delay = Number(response.headers.get('retry-after')) * 1000
    if (response.status === 429 || (response.status === 403 && (response.headers.get('x-ratelimit-remaining') === '0' || delay))) {
      const retryAt = delay ? Date.now() + delay : reset
      throw new GithubError('GitHub rate limit reached.' + (retryAt ? ' Try again after ' + new Date(retryAt).toLocaleTimeString() + '.' : ' Try again later.'), 429, retryAt)
    }
    throw new GithubError(response.status === 404 ? 'GitHub account not found. Check the username.' :
      'GitHub could not complete the request (' + response.status + ').', response.status)
  }
  return { body: await response.json() as T, more: /rel="next"/.test(response.headers.get('link') ?? '') }
}

export async function fetchRecap(user: string, year: number, signal: AbortSignal, authenticated = false): Promise<Data> {
  if (!validUser(user) || !validYear(year)) throw new Error('Enter a valid GitHub username and year.')
  const base = api + '/users/' + encodeURIComponent(user)
  const { body: profile } = await request<Profile>(base, signal)
  if (Number(profile.created_at.slice(0, 4)) > year) {
    throw new Error('This account joined GitHub in ' + profile.created_at.slice(0, 4) + '. Choose a later year.')
  }
  const data: Data = { profile, year, repos: [], complete: true, notices: [] }
  const seen = new Set<string>()
  const warn = (error: unknown) => {
    signal.throwIfAborted()
    const message = error instanceof Error ? error.message : 'GitHub data is unavailable.'
    if (!data.notices.includes(message)) data.notices.push(message)
  }
  async function repositories() {
    try {
      for (let page = 1; page <= 50; page++) {
        const { body, more } = await request<Repo[]>(base + '/repos?type=owner&sort=created&direction=desc&per_page=100&page=' + page, signal)
        for (const repo of body) {
          if (!seen.has(repo.full_name)) { data.repos.push(repo); seen.add(repo.full_name) }
        }
        if (!more && body.length < 100) return
      }
      data.complete = false
      data.notices.push('Only the first 5,000 public repositories are included.')
    } catch (error) { data.complete = false; warn(error) }
  }
  async function search() {
    const queries = { pulls: 'is:pr created:', issues: 'is:issue created:', merged: 'is:pr merged:' } as const
    for (const key of Object.keys(queries) as (keyof typeof queries)[]) {
      const query = 'author:' + user + ' ' + queries[key] + year + '-01-01..' + year + '-12-31'
      try {
        const { body } = await request<{ total_count: number; incomplete_results: boolean }>(
          api + '/search/issues?per_page=1&q=' + encodeURIComponent(query), signal)
        if (!body.incomplete_results && Number.isSafeInteger(body.total_count)) data[key] = body.total_count
        else data.notices.push('GitHub returned incomplete search results for ' + key + '.')
      } catch (error) {
        warn(error)
        if (error instanceof GithubError && error.code === 429) break
      }
    }
  }
  async function contributions() {
    if (!authenticated) return
    try {
      data.activity = (await request<Activity>('/api/year?user=' + encodeURIComponent(user) + '&year=' + year, signal)).body
    } catch (error) { warn(error) }
  }
  await Promise.all([repositories(), search(), contributions()])
  return data
}
