import { useId, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export interface FlowNode {
  id: string
  label: string
  value: number
  /** Second line: what is left / paid / saved. */
  sub: string
  /** Planned amount, shown next to the name. */
  amount?: string
  color: string
  /** How full the block is, 0–1: the bright part is what is still there. */
  fill: number
  /** Id of the node in the previous column this one is fed from (the source when missing). */
  from?: string
  alert?: boolean
  onClick?: () => void
}
export interface FlowPart { id: string; label: string; value: number; text: string }

const INK = '#0b1b22'
interface Box { y: number; h: number }

/** Heights: everyone gets a readable minimum, the rest is shared in proportion to the money. */
function stack(nodes: { value: number }[], height: number, min: number, gap: number): Box[] {
  const total = nodes.reduce((s, n) => s + n.value, 0) || 1
  const spare = Math.max(0, height - gap * (nodes.length - 1) - min * nodes.length)
  let y = 0
  return nodes.map((n) => { const h = min + (spare * n.value) / total; const b = { y, h }; y += h + gap; return b })
}

/** A stream between two vertical edges. */
function ribbon(x0: number, a0: number, b0: number, x1: number, a1: number, b1: number) {
  const m = (x0 + x1) / 2
  return `M${x0} ${a0}C${m} ${a0} ${m} ${a1} ${x1} ${a1}V${b1}C${m} ${b1} ${m} ${b0} ${x0} ${b0}Z`
}

/**
 * Money flow, left to right: the source, then one or two columns of destinations. The thickness
 * of a stream is the amount. Blocks are real buttons, so the picture also works as a list.
 */
export function Flow({ source, sourceColor, columns, height, min, animKey }: {
  source: FlowPart[]; sourceColor?: string; columns: FlowNode[][]; height: number; min: number[]; animKey: string
}) {
  const uid = useId().replace(/:/g, '')
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  // Measured before the first paint, so the picture never waits for a resize event.
  useLayoutEffect(() => {
    if (ref.current) setW(ref.current.clientWidth)
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    if (ref.current) ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])

  const wide = columns.length > 1
  const srcW = wide ? 160 : Math.min(100, w * 0.27)
  const colW = wide ? Math.min(330, w * 0.28) : w * 0.54
  const space = (w - srcW - colW * columns.length) / columns.length
  const xs = columns.map((_, i) => srcW + space + i * (colW + space))
  const boxes = columns.map((c, i) => stack(c, height, min[i], wide ? 6 : 6))
  const parts = stack(source, height, 64, 2)

  // Streams: each destination takes its share of the block it is fed from.
  const streams = columns.flatMap((col, ci) => {
    const used: Record<string, number> = {}
    const sums: Record<string, number> = {}
    for (const n of col) sums[n.from || ''] = (sums[n.from || ''] || 0) + n.value
    return col.map((n, i) => {
      const key = n.from || ''
      const pi = ci ? columns[ci - 1].findIndex((p) => p.id === key) : -1
      const feed: Box = ci ? boxes[ci - 1][pi] || { y: 0, h: 0 } : { y: 0, h: height }
      const y0 = feed.y + (used[key] || 0)
      const h0 = (feed.h * n.value) / (sums[key] || 1)
      used[key] = (used[key] || 0) + h0
      const x0 = ci ? xs[ci - 1] + colW : srcW
      const { y, h } = boxes[ci][i]
      const x1 = xs[ci], m = (x0 + x1) / 2
      const lines = (h0 > 44 ? [0.2, 0.5, 0.8] : h0 > 14 ? [0.5] : []).map((f) => `M${x0} ${y0 + h0 * f}C${m} ${y0 + h0 * f} ${m} ${y + h * f} ${x1} ${y + h * f}`)
      return { id: n.id, color: n.color, x0, x1, d: ribbon(x0, y0, y0 + h0, x1, y, y + h), lines, i }
    })
  })

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {w > 0 && (
        <div key={animKey} className="contents">
          <svg aria-hidden width={w} height={height} className="flow-open absolute inset-0">
            <defs>
              {streams.map((s) => (
                <linearGradient key={s.id} id={`${uid}-${s.id}`} gradientUnits="userSpaceOnUse" x1={s.x0} x2={s.x1}>
                  <stop offset="0" stopColor={s.color} stopOpacity={0.08} />
                  <stop offset="1" stopColor={s.color} stopOpacity={0.5} />
                </linearGradient>
              ))}
            </defs>
            {streams.map((s) => <path key={s.id} d={s.d} fill={`url(#${uid}-${s.id})`} />)}
            {streams.map((s) => s.lines.map((d, k) => (
              <path key={s.id + k} d={d} className="flow-run" fill="none" stroke={s.color} strokeLinecap="round" strokeWidth={2} style={{ animationDelay: `${-(s.i * 0.9 + k * 1.7)}s` }} />
            )))}
          </svg>

          {source.map((p, i) => (
            <div key={p.id} className="absolute left-0 overflow-hidden p-3"
              style={{
                top: parts[i].y, height: parts[i].h, width: srcW, background: sourceColor || 'var(--secondary)', color: sourceColor ? INK : undefined,
                borderRadius: `${i === 0 ? 20 : 4}px 4px 4px ${i === source.length - 1 ? 20 : 4}px`,
              }}>
              <div className="text-sm font-medium leading-tight">{p.label}</div>
              <div className="num text-lg font-semibold leading-tight">{p.text}</div>
            </div>
          ))}

          {columns.map((col, ci) => col.map((n, i) => {
            const { y, h } = boxes[ci][i]
            const line = h < 52
            const text = (
              <span className={cn('flex h-full px-3', line ? 'items-center justify-between gap-2' : 'flex-col justify-center gap-0.5')}>
                <span className="flex min-w-0 items-baseline justify-between gap-2">
                  <span className={cn('truncate font-semibold', wide && !line ? 'text-lg' : 'text-[15px]')}>{n.label}</span>
                  {n.amount && !line && <span className="num shrink-0 text-sm">{n.amount}</span>}
                </span>
                <span className={cn('num truncate text-sm', line && 'shrink-0', n.alert && 'font-bold')}>{n.sub}</span>
              </span>
            )
            return (
              <button key={n.id} onClick={n.onClick} disabled={!n.onClick} aria-label={`${n.label}: ${n.sub}${n.amount ? `, план ${n.amount}` : ''}`}
                className="flow-in absolute overflow-hidden text-left outline-offset-2 transition-[filter] enabled:hover:brightness-110 enabled:active:brightness-95"
                style={{ left: xs[ci], top: y, width: colW, height: h, borderRadius: ci === columns.length - 1 ? '4px 18px 18px 4px' : 4, background: `color-mix(in srgb, ${n.color} 26%, var(--drain))`, animationDelay: `${120 + ci * 160 + i * 35}ms` }}>
                <span aria-hidden className="absolute inset-0">{text}</span>
                <span aria-hidden className="absolute inset-0 transition-[clip-path] duration-500" style={{ background: n.color, color: INK, clipPath: `inset(0 ${100 - Math.max(0, Math.min(1, n.fill)) * 100}% 0 0)` }}>{text}</span>
              </button>
            )
          }))}
        </div>
      )}
    </div>
  )
}
