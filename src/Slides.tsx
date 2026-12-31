import { useState } from 'react'
import { motion, useReducedMotion, animate, useMotionValue, useTransform } from 'framer-motion'
import { useEffect } from 'react'
import { ArrowUpRight, Download, GitFork, Star } from 'lucide-react'
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { number, type Recap, type Slide, type Repo } from './data/model'
import { update, useUI } from './theme'
import { Card, publicLink } from './Card'

function tenure(created: string) {
  const start = new Date(created)
  const now = new Date()
  let years = now.getUTCFullYear() - start.getUTCFullYear()
  start.setUTCFullYear(now.getUTCFullYear())
  if (now < start) years--
  if (years < 1) return 'Less than a year on GitHub'
  return years + (years === 1 ? ' year' : ' years') + ' on GitHub'
}

function Count({ value }: { value: number }) {
  const count = useMotionValue(0)
  const text = useTransform(count, n => number(Math.round(n)))
  const reduced = useReducedMotion()
  useEffect(() => {
    if (reduced) { count.set(value); return }
    const animation = animate(count, value, { duration: 1.1, ease: 'easeOut' })
    return () => animation.stop()
  }, [value, count, reduced])
  return <motion.span className="counter">{text}</motion.span>
}

function Stats({ values }: { values: [string, string | number | undefined][] }) {
  return <div className="stats">{values.map(([label, value]) => <div key={label}>
    <strong>{typeof value === 'number' ? number(value) : value ?? 'Unavailable'}</strong>
    <span>{label}</span>
  </div>)}</div>
}

function RepoLink({ repo }: { repo: Repo }) {
  return <a className="repo" href={repo.html_url} target="_blank" rel="noreferrer">
    <strong>{repo.name}</strong><span>{repo.language ?? '—'}</span><span><Star />{number(repo.stargazers_count)}</span><ArrowUpRight />
  </a>
}

function Heatmap({ recap }: { recap: Recap }) {
  const { calendar } = recap.days!
  const [detail, set] = useState('Select a day to see its contribution count.')
  const start = new Date(calendar[0].date).getUTCDay()
  const max = Math.max(...calendar.map(day => day.contributionCount))
  return <>
    <h1>Activity calendar</h1>
    <div className="heat-scroll"><div className="heat">
      {Array.from({ length: start }, (_, i) => <span key={i} />)}
      {calendar.map(({ date, contributionCount: n }) => {
        const label = date + ' · ' + n + (n === 1 ? ' contribution' : ' contributions')
        return <button key={date} title={label} aria-label={label} onFocus={() => set(label)} onMouseEnter={() => set(label)}
          onClick={() => set(label)} style={{ background: n ? 'var(--accent)' : 'var(--card)', opacity: n ? .22 + .78 * Math.sqrt(n / max) : 1 }} />
      })}
    </div></div>
    <p>{detail}</p>
  </>
}

export function SlideContent({ recap: r, slide }: { recap: Recap; slide: Slide }) {
  const theme = useUI(s => s.theme)
  const profile = r.profile
  const days = r.days
  const [copied, setCopied] = useState('')
  const year = String(r.year)
  const scope = r.complete ? 'Current public repositories' : 'Loaded public repositories only'
  switch (slide) {
    case 'Welcome': return <>
      <img className="avatar" alt="" src={profile.avatar_url} referrerPolicy="no-referrer" />
      <h1>Your {year} on GitHub</h1>
      <h3>{profile.name || profile.login} <span>@{profile.login}</span></h3>
      {profile.bio && <p className="bio">{profile.bio}</p>}
      <Stats values={[[ 'Public repositories', profile.public_repos], ['Followers', profile.followers], ['Following', profile.following]]} />
      <p>Joined {new Date(profile.created_at).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' })} · {tenure(profile.created_at)}</p>
    </>
    case 'Contributions': return <>
      <Count value={r.activity!.total} /><h1>Contributions</h1>
      <Stats values={[[ 'Commits', r.activity!.commits], ['Reviews', r.activity!.reviews],
        ['Repositories contributed to', (r.activity!.complete ? '' : '≥') + r.activity!.repositories.length]]} />
      {r.activity!.repositories[0] && <p>Most active among {r.activity!.complete ? 'public' : 'listed'} repositories · {r.activity!.repositories[0].name}</p>}
    </>
    case 'Activity': return <Heatmap recap={r} />
    case 'Consistency': return <>
      <Count value={days!.longest} /><h1>Day streak</h1>
      <Stats values={[[ 'Active days', days!.active], ['Daily average', days!.average.toFixed(1)], ['Most active weekday', days!.weekday.day]]} />
    </>
    case 'Languages': return <>
      <h1>{r.languages[0].name} leads</h1>
      <p>{scope} · Share by primary language</p>
      <div className="language-bar">{r.languages.map(l => <span key={l.name} style={{ background: l.color, width: l.percent + '%' }} />)}</div>
      <div className="repo-list">{r.languages.slice(0, 5).map(l => <div className="repo" key={l.name}>
        <i style={{ background: l.color }} /><strong>{l.name}</strong><span>{l.count} repos</span><span>{l.percent.toFixed(1)}%</span>
      </div>)}</div>
      <details className="repo-list"><summary>Languages by repository</summary>
        {r.repos.map(repo => <RepoLink key={repo.full_name} repo={repo} />)}
      </details>
    </>
    case 'Projects': return <>
      <Count value={r.created.length} /><h1>New projects</h1>
      <p>Public repositories created in {year} · {r.forks ? 'Including forks' : 'Excluding forks'}{r.complete ? '' : ' · Partial list'}</p>
      <div className="repo-list">{r.created.map(repo => <RepoLink key={repo.full_name} repo={repo} />)}</div>
    </>
    case 'Most popular': return <>
      <h1>{r.popular[0].name}</h1>
      <p>{r.popular[0].description || scope}</p>
      <Stats values={[[ 'Stars today', r.popular[0].stargazers_count], ['Forks today', r.popular[0].forks_count], ['Most forked', r.mostForked.name]]} />
      <p>{scope} · {number(r.stars)} stars and {number(r.forksCount)} forks in total</p>
      <div className="repo-list">{r.popular.slice(0, 3).map(repo => <RepoLink key={repo.full_name} repo={repo} />)}</div>
    </>
    case 'Open source': return <>
      <h1>Open source</h1>
      <Stats values={[[ 'Pull requests opened', r.pulls], ['Pull requests merged', r.merged], ['Issues opened', r.issues],
        ['Code reviews', r.activity?.reviews], ['External repositories', r.activity?.complete ? r.activity.external : undefined]]} />
      <p>Public GitHub activity in {year}. Merges are counted by merge date.</p>
    </>
    case 'Busiest month': return <>
      <h1>{days!.month.month} was busiest</h1><p>{days!.month.count} contributions</p>
      <div className="chart"><ResponsiveContainer width="100%" height="100%">
        <BarChart data={days!.monthly}><XAxis dataKey="month" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ background: 'var(--surface)', borderColor: 'var(--line)' }} cursor={false} />
          <Bar dataKey="count" name="Contributions" radius={[6, 6, 0, 0]}>
            {days!.monthly.map(m => <Cell key={m.month} fill={m.month === days!.month.month ? 'var(--accent)' : 'var(--line)'} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer></div>
    </>
    case 'Personality': return <><h1>{r.personality!.title}</h1><p>{r.personality!.reason}</p></>
    case 'Summary': return <>
      <div className="summary"><Card recap={r} slide="Summary" theme={theme} /></div>
      <button className="button primary" onClick={() => update({ show: 'Export' })}><Download />Export summary</button>
    </>
    case 'Export': return <>
      <h1>Share your year.</h1>
      <p>Choose a card, adjust which statistics are visible, and download it.</p>
      <div className="actions">
        <button className="button primary" onClick={() => update({ show: 'Export' })}><Download />Export cards</button>
        <button className="button" onClick={async () => {
          const url = publicLink(profile.login, r.year)
          try { await navigator.clipboard.writeText(url); setCopied('Public recap link copied') }
          catch { setCopied(url) }
        }}><GitFork />Copy public link</button>
      </div>
      <p role="status">{copied}</p>
    </>
  }
}
