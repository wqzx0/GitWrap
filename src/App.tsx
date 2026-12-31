import { useEffect, useRef, useState, lazy, Suspense, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, AtSign, CalendarDays, ChevronDown, Github, Maximize, Minimize, Palette, X, Download, Info } from 'lucide-react'
import { fetchRecap } from './data/api'
import { currentYear, slides, summarize, validUser, validYear, type Recap } from './data/model'
import { applyTheme, names, update, useUI, type Theme } from './theme'
import { Wave } from './Wave'
import { Export, publicLink } from './Card'

const SlideContent = lazy(() => import('./Slides').then(m => ({ default: m.SlideContent })))
const repository = 'https://github.com/wqzx0/GitWrap'
const years = Array.from({ length: currentYear() - 2007 }, (_, i) => currentYear() - i)
const params = new URLSearchParams(location.search)
const initial = { user: params.get('user') ?? '', year: Number(params.get('year') || currentYear()) }

function About({ authenticated, service }: { authenticated: boolean; service: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  const close = () => update({ show: null })
  return <dialog ref={ref} onCancel={close} aria-label="About GitWrap">
    <div className="dialog-head"><h2>About GitWrap</h2><button className="icon" aria-label="Close" onClick={close}><X /></button></div>
    <p>GitWrap builds a recap from your public GitHub profile, repositories and issue search results. The year applies to creation, merge and contribution dates. Stars, forks, followers and languages are current snapshots.</p>
    <p>Public mode cannot supply historical commit totals, reviews or contribution calendars. GitWrap skips slides that lack data. GitHub may limit or return incomplete searches.</p>
    <p>Requests go directly to GitHub. Results stay in memory and public links contain only a username and year. GitWrap is an independent project with no analytics or affiliation with GitHub.</p>
    {service ? authenticated ? <form action="/api/logout" method="post"><button className="button">Sign out</button></form>
      : <a className="button" href="/api/login"><Github />Connect GitHub for contribution data</a>
      : <p>Optional GitHub sign-in requires the OAuth service described in the repository.</p>}
    <a className="inline" href={repository} target="_blank" rel="noreferrer">View source on GitHub ↗</a>
  </dialog>
}

function Presentation({ recap, back }: { recap: Recap; back: () => void }) {
  const { slide, fullscreen, forks, show } = useUI()
  const deck = slides(recap)
  const index = Math.min(slide, deck.length - 1)
  const current = deck[index]
  const reduced = useReducedMotion()
  const touch = useRef(0)
  const move = (delta: number) => update({ slide: Math.max(0, Math.min(deck.length - 1, index + delta)) })
  function expand() {
    if (fullscreen) {
      if (document.fullscreenElement) void document.exitFullscreen()
      update({ fullscreen: false })
    } else {
      update({ fullscreen: true })
      void document.documentElement.requestFullscreen?.().catch(() => {})
    }
  }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (show || event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement) return
      if (event.key === 'ArrowRight') move(1)
      if (event.key === 'ArrowLeft') move(-1)
      if (event.key === 'Escape') { if (fullscreen) expand(); else back() }
    }
    const change = () => update({ fullscreen: !!document.fullscreenElement })
    window.addEventListener('keydown', key)
    document.addEventListener('fullscreenchange', change)
    return () => {
      window.removeEventListener('keydown', key)
      document.removeEventListener('fullscreenchange', change)
    }
  })
  return <div className="presentation">
    <div className="progress" aria-label="Slide progress">
      {deck.map((name, i) => <button key={name} title={name} aria-label={'Go to ' + name} aria-current={index === i}
        className={index >= i ? 'filled' : ''} onClick={() => update({ slide: i })} />)}
    </div>
    <div className="slide-tools">
      <button className="icon" title="Close recap" onClick={back}><X /></button>
      <span>@{recap.profile.login} · {recap.year}</span>
      <label className="forks"><input type="checkbox" checked={forks} onChange={e => update({ forks: e.target.checked, slide: 0 })} />Include forks</label>
      <button className="icon" title="Export card" onClick={() => update({ show: 'Export' })}><Download /></button>
      <button className="icon" title="Fullscreen" onClick={expand}>{fullscreen ? <Minimize /> : <Maximize />}</button>
    </div>
    <div className="screen" onTouchStart={e => { touch.current = e.touches[0].clientX }} onTouchEnd={e => {
      if ((e.target as Element).closest('.heat-scroll')) return
      const dx = e.changedTouches[0].clientX - touch.current
      if (Math.abs(dx) > 60) move(dx > 0 ? -1 : 1)
    }}>
      <AnimatePresence mode="wait">
        <motion.article key={current} initial={reduced ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }} exit={reduced ? undefined : { opacity: 0, y: -14 }} transition={{ duration: .22 }}>
          <div className="eyebrow">{current === 'Welcome' ? 'Your recap' : current}</div>
          <Suspense fallback={<div className="skeleton" />}><SlideContent recap={recap} slide={current} /></Suspense>
        </motion.article>
      </AnimatePresence>
    </div>
    <div className="slide-controls">
      <button className="button" disabled={!index} onClick={() => move(-1)}><ArrowLeft />Previous</button>
      <span>{String(index + 1).padStart(2, '0')} / {String(deck.length).padStart(2, '0')}</span>
      <button className="button primary" onClick={() => index === deck.length - 1 ? back() : move(1)}>
        {index === deck.length - 1 ? 'Done' : 'Next'}<ArrowRight />
      </button>
    </div>
    <button className="limitations" onClick={() => update({ show: 'About' })}>
      <Info />{recap.notices[0] ?? (recap.activity ? 'GitHub contribution data' : 'Public mode · Contribution history unavailable')}
    </button>
    {show === 'Export' && <Export recap={recap} current={current} slides={deck} />}
  </div>
}

export default function App() {
  const { theme, show, forks, fullscreen } = useUI()
  const [user, setUser] = useState(initial.user)
  const [year, setYear] = useState(validYear(initial.year) ? initial.year : currentYear())
  const [inputError, error] = useState(initial.user && (!validUser(initial.user) || !validYear(initial.year)) ? 'Check the username and year in this link.' : '')
  const [target, setTarget] = useState(validUser(initial.user) && validYear(initial.year) ? initial : null)
  const service = document.querySelector('meta[name="gitwrap-auth"]') !== null
  const session = useQuery({ queryKey: ['session'], enabled: service, retry: false, staleTime: 300000, queryFn: async () => {
    const response = await fetch('/api/session', { headers: { Accept: 'application/json' } })
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return null
    return await response.json() as { authenticated: boolean }
  } })
  const authenticated = session.data?.authenticated === true
  const query = useQuery({
    queryKey: ['recap', target?.user.toLowerCase(), target?.year, authenticated],
    queryFn: ({ signal }) => fetchRecap(target!.user, target!.year, signal, authenticated),
    enabled: !!target && (!service || !session.isPending), retry: false, staleTime: 300000, gcTime: 900000,
    refetchOnWindowFocus: false,
  })
  useEffect(() => applyTheme(theme), [theme])
  useEffect(() => {
    const sync = () => {
      const url = new URLSearchParams(location.search)
      const user = url.get('user') ?? '', year = Number(url.get('year'))
      setUser(user)
      setYear(validYear(year) ? year : currentYear())
      setTarget(validUser(user) && validYear(year) ? { user, year } : null)
      update({ slide: 0, show: null })
    }
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])
  function submit(e: FormEvent) {
    e.preventDefault()
    const value = user.trim()
    if (!validUser(value)) return error('Enter a GitHub username using letters, numbers and single hyphens.')
    error('')
    history.pushState(null, '', publicLink(value, year))
    setTarget({ user: value, year })
    update({ slide: 0 })
  }
  const back = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    update({ slide: 0, fullscreen: false, show: null })
    history.replaceState(null, '', location.pathname)
    setTarget(null)
  }
  return <div className={'app' + (fullscreen ? ' full' : '')}>
    <header className="top">
      <button className="brand" onClick={back}><img src="./logo.svg" alt="" />GitWrap</button>
      <nav>
        <a className="icon" aria-label="GitHub repository" href={repository} target="_blank" rel="noreferrer"><Github /></a>
        <label className="theme"><Palette /><select aria-label="Theme" value={theme} onChange={e => update({ theme: e.target.value as Theme })}>
          {names.map(name => <option key={name}>{name}</option>)}
        </select><ChevronDown /></label>
        <button className="about" onClick={() => update({ show: 'About' })}>About</button>
      </nav>
    </header>
    <main>
      {!target ? <div className="landing">
        <Wave />
        <h1>Your year in code<span>.</span></h1>
        <p>Turn your GitHub activity into a personal, shareable recap.</p>
        <form className="lookup" onSubmit={submit}>
          <label className="username"><AtSign /><input aria-label="GitHub username" placeholder="GitHub username" autoComplete="off" autoCapitalize="none"
            value={user} onChange={e => { setUser(e.target.value); error('') }} /></label>
          <label className="year"><CalendarDays /><select aria-label="Year" value={year} onChange={e => setYear(+e.target.value)}>
            {years.map(y => <option key={y}>{y}</option>)}
          </select><ChevronDown /></label>
          <button type="submit" className="button primary">Generate Recap<ArrowRight /></button>
        </form>
        {inputError && <p role="alert">{inputError}</p>}
        <button className="example" onClick={() => { setUser('wqzx0'); setYear(currentYear()); error('') }}>
          Try <strong>@wqzx0</strong>
        </button>
      </div> : query.isError ? <div className="center"><h2>Couldn’t load this recap</h2>
        <p role="alert">{query.error.message}</p><button className="button" onClick={back}>Back to search</button>
      </div> : query.data ? <Presentation recap={summarize(query.data, forks)} back={back} /> :
        <div className="center"><div className="skeleton" /><h2>Building your recap</h2>
          <p>Fetching public GitHub activity for @{target.user}.</p><button className="button" onClick={back}>Cancel</button>
        </div>}
    </main>
    <footer>
      <span>Built by <a href="https://github.com/wqzx0" target="_blank" rel="noreferrer">WQZX</a></span>
      <span>Independent project · Not affiliated with GitHub</span>
      <div className="flex gap-4"><a href={repository} target="_blank" rel="noreferrer">GitHub</a>
        <button onClick={() => update({ show: 'About' })}>Privacy</button></div>
    </footer>
    {show === 'About' && <About authenticated={authenticated} service={service} />}
  </div>
}
