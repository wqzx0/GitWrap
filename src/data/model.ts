import colors from './colors.json'

export type Profile = {
  login: string; name: string | null; bio: string | null; avatar_url: string
  created_at: string; public_repos: number; followers: number; following: number
}
export type Repo = {
  name: string; full_name: string; description: string | null; fork: boolean; created_at: string
  language: string | null; stargazers_count: number; forks_count: number; html_url: string
}
export type Day = { date: string; contributionCount: number }
export type Activity = {
  total: number; commits: number; reviews: number; days: Day[]
  repositories: { name: string; count: number }[]
  external: number; complete: boolean
}
export type Data = {
  profile: Profile; year: number; repos: Repo[]; complete: boolean; activity?: Activity
  pulls?: number; merged?: number; issues?: number; notices: string[]
}
export const validUser = (value: string) => /^(?!-)(?!.*--)[A-Za-z0-9-]{1,39}(?<!-)$/.test(value)
export const currentYear = () => new Date().getUTCFullYear()
export const validYear = (year: number) => Number.isInteger(year) && year >= 2008 && year <= currentYear()
export const number = (n: number) => n.toLocaleString('en-US')
export const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const colorFor = (language: string) => (colors as Record<string, string>)[language] ?? '#90909a'

export function calendar(days: Day[], year: number, now = new Date()) {
  const end = Math.min(now.getTime(), Date.UTC(year + 1, 0, 1) - 1)
  const calendar = days.filter(d => d.date.startsWith(year + '-') && Date.parse(d.date) <= end)
    .toSorted((a, b) => a.date.localeCompare(b.date))
  const monthly = months.map(month => ({ month, count: 0 }))
  const weekly = weekdays.map(day => ({ day, count: 0 }))
  let active = 0, streak = 0, longest = 0, total = 0, last = 0
  for (const day of calendar) {
    const date = new Date(day.date)
    const n = day.contributionCount
    if (!n) continue
    active++
    total += n
    streak = date.getTime() - last === 86400000 ? streak + 1 : 1
    longest = Math.max(longest, streak)
    last = date.getTime()
    monthly[date.getUTCMonth()].count += n
    weekly[date.getUTCDay()].count += n
  }
  const favorite = <T extends { count: number }>(list: T[]) => list.toSorted((a,b) => b.count - a.count)[0]
  return { calendar, monthly, weekly, active, longest, average: total / Math.max(1, calendar.length),
    month: favorite(monthly), weekday: favorite(weekly), total }
}

export function summarize(data: Data, forks: boolean) {
  const repos = data.repos.filter(r => forks || !r.fork)
  const created = repos.filter(r => r.created_at.startsWith(data.year + '-')).toSorted((a, b) => b.created_at.localeCompare(a.created_at))
  const rank = (key: 'stargazers_count' | 'forks_count') => repos.toSorted((a,b) => b[key] - a[key] || a.name.localeCompare(b.name))
  const stars = repos.reduce((sum, r) => sum + r.stargazers_count, 0)
  const forksCount = repos.reduce((sum, r) => sum + r.forks_count, 0)
  const counts = new Map<string, number>()
  for (const repo of repos) if (repo.language) counts.set(repo.language, (counts.get(repo.language) ?? 0) + 1)
  const total = [...counts.values()].reduce((a,b) => a+b, 0)
  const languages = [...counts].map(([name, count]) => ({ name, count, percent: count / total * 100, color: colorFor(name) }))
    .sort((a,b) => b.count - a.count || a.name.localeCompare(b.name))
  const days = data.activity && calendar(data.activity.days, data.year)
  const popular = rank('stargazers_count')
  const mostForked = rank('forks_count')[0]
  const activity = data.activity
  let personality: { title: string; reason: string } | undefined
  if (days && days.longest >= 14) personality = { title: 'The Consistent Builder', reason: 'A streak of at least 14 active days.' }
  else if (activity?.complete && activity.external >= 3) personality = { title: 'The Open Source Contributor', reason: 'Contributed to at least three repositories owned by others.' }
  else if (days && days.total && (days.weekly[0].count + days.weekly[6].count) > days.total / 2) {
    personality = { title: 'The Weekend Developer', reason: 'More than half your contributions fell on weekends.' }
  } else if (created.length >= 5) personality = { title: 'The Repository Collector', reason: 'Created at least five public repositories this year.' }
  else if (languages.length >= 5) personality = { title: 'The Polyglot', reason: 'Your current public projects span at least five primary languages.' }
  else if (data.pulls && data.pulls >= 3) personality = { title: 'The Code Explorer', reason: 'Opened at least three public pull requests this year.' }
  return { ...data, repos, stars, forksCount, created, languages, popular, mostForked, days, personality, forks }
}
export type Recap = ReturnType<typeof summarize>
export type Slide = 'Welcome' | 'Contributions' | 'Activity' | 'Consistency' | 'Languages' | 'Projects' | 'Most popular' | 'Open source' | 'Busiest month' | 'Personality' | 'Summary' | 'Export'
export function slides(r: Recap): Slide[] {
  const all: Slide[] = ['Welcome']
  if (r.activity) all.push('Contributions')
  if (r.days?.total) all.push('Activity', 'Consistency')
  if (r.languages.length) all.push('Languages')
  if (r.created.length) all.push('Projects')
  if (r.popular[0]?.stargazers_count) all.push('Most popular')
  if ([r.pulls, r.merged, r.issues, r.activity?.reviews].some(n => n !== undefined)) all.push('Open source')
  if (r.days?.total) all.push('Busiest month')
  if (r.personality) all.push('Personality')
  return [...all, 'Summary', 'Export']
}
