import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import { themes, useUI } from './theme'

/** Decorative tiles only. This artwork is independent of contribution data. */
export function Wave() {
  const ref = useRef<HTMLCanvasElement>(null)
  const theme = useUI(s => s.theme)
  const reduced = useReducedMotion()
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const accent = themes[theme][6]
    const rgb = [1, 3, 5].map(i => parseInt(accent.slice(i, i + 2), 16))
    const color = (alpha: number) => 'rgba(' + rgb.join(',') + ',' + alpha + ')'
    let animation = 0, last = 0
    const draw = (timestamp: number) => {
      if (!reduced) animation = requestAnimationFrame(draw)
      if (timestamp && timestamp - last < 42) return
      last = timestamp
      const t = timestamp / 3800
      const w = canvas.clientWidth, h = canvas.clientHeight
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
      }
      ctx.setTransform(w * dpr / 1000, 0, 0, h * dpr / 300, 0, 0)
      ctx.clearRect(0, 0, 1000, 300)
      const glow = ctx.createRadialGradient(500, 140, 0, 500, 140, 410)
      glow.addColorStop(0, color(.11)); glow.addColorStop(1, color(0))
      ctx.fillStyle = glow; ctx.fillRect(0, 0, 1000, 300)
      const project = (i: number, j: number) => {
        const u = (i - 36) / 36, v = (j - 7) / 7
        const wave = u * 4.7 + t * .5
        const twist = Math.cos(wave) * .78 + .45
        const y = 145 + Math.sin(wave) * 55 + v * 52 * twist + Math.sin(v * 1.8 + wave) * 20
        return [500 + u * 490 + v * 54 * Math.sin(wave + .4), y] as const
      }
      for (let j = 0; j < 14; j++) for (let i = 0; i < 72; i++) {
        const seed = Math.sin(i * 19.31 + j * 349.29) * 43758.5453
        const grain = seed - Math.floor(seed)
        const edge = Math.pow(Math.sin(i / 72 * Math.PI), .75)
        const pulse = .5 + .5 * Math.cos(i * .145 - j * .18 - t)
        const intensity = edge * (.12 + grain * .5 + pulse * .45) * (.8 + .2 * Math.cos(j * .85))
        const a = project(i, j), b = project(i + .84, j), c = project(i + .84, j + .83), d = project(i, j + .83)
        ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...d); ctx.closePath()
        ctx.fillStyle = color(intensity); ctx.fill()
        if (intensity > .46) {
          ctx.strokeStyle = color(.24); ctx.lineWidth = .6; ctx.stroke()
        }
      }
    }
    const observer = new ResizeObserver(() => { if (reduced) draw(0) })
    observer.observe(canvas)
    draw(0)
    return () => { observer.disconnect(); cancelAnimationFrame(animation) }
  }, [theme, reduced])
  return <canvas aria-hidden="true" ref={ref} className="wave" />
}
