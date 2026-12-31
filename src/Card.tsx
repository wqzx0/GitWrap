import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Download, Link, X } from 'lucide-react'
import { number, type Recap, type Slide } from './data/model'
import { names, themes, update, useUI, type Theme } from './theme'

type Metric = { label: string; value: string }
const metric = (label: string, value: number | undefined): Metric[] => value === undefined ? [] : [{ label, value: number(value) }]
function metrics(r: Recap, slide: Slide): Metric[] {
  const full = [...metric('Contributions', r.activity?.total), ...metric('Commits', r.activity?.commits),
    ...metric('Pull requests opened', r.pulls), ...metric('Issues opened', r.issues),
    ...metric('New repositories', r.complete ? r.created.length : undefined), ...metric('Active days', r.days?.active),
    ...metric('Longest streak', r.days?.longest), ...metric('Reviews', r.activity?.reviews)]
  switch (slide) {
    case 'Welcome': return [...metric('Public repositories', r.profile.public_repos), ...metric('Followers', r.profile.followers), ...metric('Following', r.profile.following)]
    case 'Contributions': return full.slice(0, 4)
    case 'Activity': return metric('Contributions', r.days?.total)
    case 'Consistency': return [...metric('Active days', r.days?.active), ...metric('Longest streak', r.days?.longest),
      { label: 'Daily average', value: r.days!.average.toFixed(1) }, { label: 'Most active day', value: r.days!.weekday.day }]
    case 'Languages': return r.languages.slice(0, 5).map(l => ({ label: l.name, value: l.percent.toFixed(1) + '%' }))
    case 'Projects': return r.created.slice(0, 6).map(repo => ({ label: repo.name, value: repo.language ?? '—' }))
    case 'Most popular': return [...metric('Stars', r.popular[0].stargazers_count), ...metric('Forks', r.popular[0].forks_count)]
    case 'Open source': return [...metric('Pull requests opened', r.pulls), ...metric('Merged in year', r.merged), ...metric('Issues opened', r.issues), ...metric('Reviews', r.activity?.reviews)]
    case 'Busiest month': return r.days!.monthly.filter(m => m.count).map(m => ({ label: m.month, value: number(m.count) }))
    case 'Personality': return [{ label: 'Developer title', value: r.personality!.title }]
    default: return full
  }
}

function title(r: Recap, slide: Slide) {
  switch (slide) {
    case 'Welcome': case 'Summary': case 'Export': return r.year + ' on GitHub'
    case 'Most popular': return r.popular[0].name
    case 'Busiest month': return r.days!.month.month + ' in focus'
    case 'Languages': return 'Primary languages'
    case 'Projects': return 'New projects'
    default: return slide
  }
}

const sizes = ['1200 × 630', '1280 × 640', '1920 × 1080', '1080 × 1080', '1080 × 1920', 'Custom']
export function Card({ recap, slide, theme, hidden = false, transparent = false, width = 1200, height = 630, excluded = [], avatar }:
  { recap: Recap; slide: Slide; theme: Theme; hidden?: boolean; transparent?: boolean; width?: number; height?: number; excluded?: string[]; avatar?: string }) {
  const [bg, surface, , line, fg, muted, accent] = themes[theme]
  const landscape = width / height > 1.25
  const side = landscape ? 1200 : 850
  const vertical = side * height / width
  const values = metrics(recap, slide).filter(m => !excluded.includes(m.label))
  const columns = landscape ? Math.min(4, Math.max(1, values.length)) : 2
  const rows = Math.max(1, Math.ceil(values.length / columns))
  const margin = 52
  const cell = (side - 2 * margin) / columns
  const body = Math.min(slide === 'Activity' ? 100 : 160, (vertical - 285) / rows)
  const peak = Math.max(1, ...(recap.days?.calendar.map(d => d.contributionCount) ?? []))
  const heading = title(recap, slide)
  const content = slide === 'Most popular' && hidden ? 'Most popular' : heading
  const role = ['Languages', 'Most popular', 'Welcome'].includes(slide) ? 'Current public data' : recap.year + ' · Public activity'
  return <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox={'0 0 ' + side + ' ' + vertical} role="img"
    aria-label="Recap card" fontFamily="Geist Variable, Arial, sans-serif">
    {!transparent && <rect width={side} height={vertical} fill={bg} />}
    <g fill={accent} transform={'translate(' + (side - 100) + ' 34) scale(1.3)'}>
      <path d="M5 8h20L12 20H2zM15 32l13-12h10L25 32z" />
      <path opacity=".6" d="M12 20 25 8h10L22 20zM5 32h10L28 20H18z" />
    </g>
    <text x={margin} y="67" fontSize="24" fontWeight="bold" fill={fg}>GitWrap</text>
    <text x={margin} y="119" fontSize="20" fill={accent}>{role}</text>
    <text x={margin} y="183" fontWeight="bold" fontSize={Math.min(58, (side - 120) / Math.max(1, content.length * .62))} fill={fg}>{content}</text>
    {values.map(({ label, value }, i) => {
      const x = margin + (i % columns) * cell, y = 206 + Math.floor(i / columns) * body
      const key = hidden && slide === 'Projects' ? 'Repository ' + (i + 1) : label
      return <g key={label} transform={'translate(' + x + ' ' + y + ')'}>
        <rect width={cell - 12} height={body - 12} rx={14} fill={surface} fillOpacity={transparent ? .35 : 1} stroke={line} />
        <text x="20" y={body * .32} fontSize={Math.min(18, (cell - 44) / (key.length * .6))} fill={muted}>{key}</text>
        <text x="20" y={body * .72} fontSize={Math.min(37, body * .33, (cell - 42) / (value.length * .62))}
          fontFamily="Geist Mono Variable, monospace" fill={fg} fontWeight="bold">{value}</text>
      </g>
    })}
    {slide === 'Activity' && values.length > 0 && recap.days && <g transform={'translate(52 ' + (206 + body) + ')'}>
      {recap.days.calendar.map(({ date, contributionCount: count }, i) => {
        const n = i + new Date(recap.days!.calendar[0].date).getUTCDay()
        const step = Math.min((side - 104) / 54, (vertical - 285 - body) / 7)
        return <rect key={date} x={Math.floor(n / 7) * step} y={n % 7 * step} width={step * .8} height={step * .8} rx={2}
          fill={count ? accent : line} opacity={count ? .25 + .75 * Math.sqrt(count / peak) : 1} />
      })}
    </g>}
    {!hidden && <>
      {avatar && <image x={margin} y={vertical - 60} width="36" height="36" href={avatar} />}
      <text x={margin + (avatar ? 48 : 0)} y={vertical - 35} fill={muted} fontSize="20">@{recap.profile.login}</text>
    </>}
    <text x={side - margin} y={vertical - 35} fill={muted} textAnchor="end" fontSize="18">{recap.year}</text>
  </svg>
}

async function png(svg: SVGSVGElement) {
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml;charset=utf-8' })
  const src = URL.createObjectURL(blob)
  const image = new Image()
  const canvas = document.createElement('canvas')
  try {
    image.src = src
    await image.decode()
    canvas.width = svg.width.baseVal.value
    canvas.height = svg.height.baseVal.value
    canvas.getContext('2d')!.drawImage(image, 0, 0)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(Error('Could not render PNG.'))))
  } finally { URL.revokeObjectURL(src); canvas.width = 0 }
}

export function publicLink(user: string, year: number) {
  const url = new URL(location.pathname, location.origin)
  url.searchParams.set('user', user)
  url.searchParams.set('year', String(year))
  return url.href
}

export function Export({ recap, current, slides }: { recap: Recap; current: Slide; slides: Slide[] }) {
  const initial = useUI(s => s.theme)
  const [theme, choose] = useState(initial)
  const [slide, select] = useState<Slide>(current === 'Export' ? 'Summary' : current)
  const [size, setSize] = useState(sizes[0])
  const [custom, change] = useState([1200, 630])
  const [transparent, toggle] = useState(false)
  const [hidden, hide] = useState(false)
  const [excluded, exclude] = useState<string[]>([])
  const [status, message] = useState('')
  const [avatar, setAvatar] = useState<string>()
  const [busy, working] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [width, height] = size === 'Custom' ? custom : size.split(' × ').map(Number)
  const valid = Number.isInteger(width) && Number.isInteger(height) && width >= 320 && height >= 320 && width <= 4096 && height <= 4096 && width / height >= .4 && width / height <= 2.5
  const fields = useMemo(() => metrics(recap, slide), [recap, slide])
  const close = () => update({ show: null })
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    fetch(recap.profile.avatar_url, { signal: controller.signal }).then(r => {
      if (!r.ok || !/^image\/(png|jpeg|webp|gif)$/.test(r.headers.get('content-type') ?? '')) throw Error('Avatar unavailable')
      return r.blob()
    }).then(blob => {
      const reader = new FileReader()
      reader.onload = () => setAvatar(String(reader.result))
      reader.readAsDataURL(blob)
    }).catch(() => {})
    return () => controller.abort()
  }, [recap.profile.avatar_url])
  async function save(format: 'png' | 'svg' | 'copy') {
    working(true)
    const svg = ref.current!.querySelector('svg')!
    try {
      if (format === 'copy') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png(svg) })])
        message('Image copied')
      } else {
        const blob = format === 'svg' ? new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }) : await png(svg)
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download = 'GitWrap-' + recap.year + '-' + slide.toLowerCase().replaceAll(' ', '-') + '.' + format
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(link.href), 2000)
        message('Download ready')
      }
    } catch { message('Could not complete this action. Try downloading the PNG.') }
    finally { working(false) }
  }
  return <dialog ref={dialog} onCancel={close} className="export-dialog" aria-label="Export recap">
    <div className="dialog-head"><h2>Export card</h2><button className="icon" aria-label="Close" onClick={close}><X /></button></div>
    <div className="export-grid">
      <div className="card-preview" ref={ref}>
        {valid ? <Card {...{ recap, slide, theme, hidden, transparent, width, height, excluded, avatar }} /> : <p>Use 320–4096 px and an aspect ratio between 2:5 and 5:2.</p>}
      </div>
      <div className="settings">
        <label>Card<select value={slide} onChange={e => { select(e.target.value as Slide); exclude([]) }}>
          {slides.filter(s => s !== 'Export').map(s => <option key={s}>{s}</option>)}
        </select></label>
        <label>Theme<select value={theme} onChange={e => choose(e.target.value as Theme)}>{names.map(n => <option key={n}>{n}</option>)}</select></label>
        <label>Resolution<select value={size} onChange={e => setSize(e.target.value)}>{sizes.map(s => <option key={s}>{s}</option>)}</select></label>
        {size === 'Custom' && <div className="flex gap-2">{['Width', 'Height'].map((name, i) => <input key={name}
          aria-label={name} type="number" value={custom[i]} min="320" max="4096" onChange={e => change(custom.with(i, +e.target.value))} />)}</div>}
        <label><input type="checkbox" checked={hidden} onChange={e => hide(e.target.checked)} />Hide personal information</label>
        <label><input type="checkbox" checked={transparent} onChange={e => toggle(e.target.checked)} />Transparent background</label>
        <details><summary>Visible statistics</summary>{fields.map(({ label }) => <label key={label}>
          <input type="checkbox" checked={!excluded.includes(label)} onChange={e => exclude(e.target.checked ? excluded.filter(s => s !== label) : [...excluded, label])} />
          {label}
        </label>)}</details>
      </div>
    </div>
    <div className="actions">
      <button className="button primary" disabled={!valid || busy} onClick={() => save('png')}><Download />PNG</button>
      <button className="button" disabled={!valid || busy} onClick={() => save('svg')}>SVG</button>
      <button className="button" disabled={!valid || busy} onClick={() => save('copy')}><Copy />Copy image</button>
      <button className="button" onClick={async () => {
        const url = publicLink(recap.profile.login, recap.year)
        try { await navigator.clipboard.writeText(url); message('Public link copied') }
        catch { message(url) }
      }}><Link />Copy link</button>
    </div>
    {status && <p role="status" className="status"><Check />{status}</p>}
  </dialog>
}
