import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import type { Budget } from '@/hooks/use-budget'
import { amountOf, fmt, goalProgress, incomeFor, jarUah, num, spentBy, splitSalary } from '@/lib/budget'
import type { Owner } from '@/lib/types'
import { useMedia } from '@/lib/use-media'
import { cn } from '@/lib/utils'
import { Flow, type FlowNode } from './flow'
import { goalText } from './plan-view'

const n0 = (v: number) => fmt(v).replace(/\s*грн$/, '')

/** Payday: each salary as a stream into the jars; a tap on a jar opens it in monobank. */
export function JarsView({ b }: { b: Budget }) {
  const { state, c } = b
  const wide = useMedia('(min-width: 1024px)')
  const [who, setWho] = useState<Owner>('me')
  const people: Record<Owner, string> = { me: state.people[0] || 'Я', wife: state.people[1] || 'Дружина' }
  const incs = { me: incomeFor(state, 'me'), wife: incomeFor(state, 'wife') }
  const total = (o: Owner) => (incs[o] ? amountOf(state, incs[o], 0) : 0)
  const me = splitSalary(state, 'me', total('me'), {}, c)
  const split = { me, wife: splitSalary(state, 'wife', total('wife'), me.goals, c) }

  const nodes = (o: Owner): FlowNode[] => {
    const lines = split[o].lines
    const out: FlowNode[] = lines.filter((l) => l.jar).map((l, i) => ({
      id: `${o}-${i}`, label: l.label, value: l.amount, sub: `поповнити ${n0(l.amount)}`, fill: 1,
      color: l.goal ? 'var(--g-goals)' : /обов|платеж/i.test(l.label) ? 'var(--g-fixed)' : 'var(--g-daily)',
      onClick: () => window.open(l.jar!, '_blank', 'noopener'),
    }))
    const tithe = lines.filter((l) => !l.jar && state.firsts.some((f) => f.name === l.label)).reduce((s, l) => s + l.amount, 0)
    const card = lines.filter((l) => !l.jar).reduce((s, l) => s + l.amount, 0) - tithe
    if (tithe > 0) out.push({ id: `${o}-first`, label: state.firsts[0]?.name || 'Спершу', value: tithe, sub: `віддати ${n0(tithe)}`, fill: 1, color: 'var(--g-firsts)' })
    if (card > 0) out.push({ id: `${o}-card`, label: 'На картці', value: card, sub: `лишити ${n0(card)}`, fill: 1, color: 'var(--g-personal)' })
    return out
  }
  const owners = (['me', 'wife'] as Owner[]).filter((o) => total(o) > 0)
  const shown = wide ? owners : owners.includes(who) ? [who] : owners.slice(0, 1)

  // Every jar once, with its balance when the agent knows it.
  const spent = spentBy(state)
  const byUrl = new Map<string, { name: string; month: number; goal?: string }>()
  for (const o of owners) for (const l of split[o].lines) if (l.jar) {
    const j = byUrl.get(l.jar) || { name: l.label, month: 0, goal: l.goal }
    j.month += l.amount
    byUrl.set(l.jar, j)
  }
  const known = (state.jars || []).filter((j) => j.balance != null)
  const inJars = Math.round(known.reduce((s, j) => s + jarUah(state, j), 0))

  return (
    <div>
      {!wide && owners.length > 1 && (
        <div role="tablist" aria-label="Чия зарплата" className="mb-4 grid grid-cols-2 gap-1 rounded-full bg-secondary p-1">
          {owners.map((o) => (
            <button key={o} role="tab" aria-selected={shown[0] === o} onClick={() => setWho(o)}
              className={cn('h-11 rounded-full text-[15px] font-medium transition-colors', shown[0] === o ? 'bg-foreground text-background' : 'text-muted-foreground')}>{people[o]}</button>
          ))}
        </div>
      )}
      <div className="grid gap-12 lg:grid-cols-2">
        {shown.map((o) => {
          const list = nodes(o)
          return (
            <section key={o} aria-label={`Зарплата: ${people[o]}`}>
              <Flow animKey={o} source={[{ id: o, label: people[o], value: 1, text: n0(total(o)) }]} columns={[list]} min={[62]} height={Math.max(wide ? 440 : 380, list.length * 74)} />
              {split[o].shortfall > 0 && <p className="mt-3 font-medium text-destructive">Цієї зарплати не вистачає: бракує {fmt(split[o].shortfall)}.</p>}
            </section>
          )
        })}
      </div>

      <section className="mt-12">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-semibold">Що вже в банках</h2>
          {known.length > 0 && <span className="num text-xl font-semibold">{fmt(inJars)}</span>}
        </div>
        {!byUrl.size && !known.length && <p className="mt-2 text-muted-foreground">Банок ще немає. Додайте посилання на банку в Плані або підключіть агента.</p>}
        <ul className="mt-3 grid gap-x-12 lg:grid-cols-2">
          {[...byUrl.entries()].map(([url, j]) => {
            const key = url.replace(/\/+$/, '').split('/').pop() || '#'
            const live = known.find((x) => x.sendId && String(x.sendId).split('/').pop() === key)
            const env = j.goal ? state.envelopes.find((e) => e.id === j.goal) : null
            const g = env ? goalProgress(state, env, c, spent) : null
            return (
              <li key={url} className="border-b last:border-b-0">
                <a href={url} target="_blank" rel="noopener noreferrer" className="flex min-h-16 items-center gap-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{j.name}</span>
                    <span className="block text-sm text-muted-foreground">{(g?.hasTarget && goalText(g)) || `щомісяця ${fmt(j.month)}`}</span>
                  </span>
                  <span className="num font-semibold">{live ? (live.currency === 'USD' ? `$${Math.round(num(live.balance))}` : fmt(num(live.balance))) : ''}</span>
                  <ExternalLink className="size-4 shrink-0 text-muted-foreground" aria-label="Відкрити в monobank" />
                </a>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
