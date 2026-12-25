import { lazy, Suspense, useState } from 'react'
import { AlertTriangle, CalendarClock, ChevronDown, ChevronLeft } from 'lucide-react'
import type { Budget } from '@/hooks/use-budget'
import { amountOf, bills, dailySpend, fmt, insights, monthKey, monthLabel, paceSeries, spentBy, untilMonth } from '@/lib/budget'
import { goTo } from '@/lib/nav'
import type { Envelope, GroupId } from '@/lib/types'
import { useMedia } from '@/lib/use-media'
import { cn } from '@/lib/utils'
import { CoverDialog } from './cover-dialog'
import { EnvelopeSheet } from './envelope-sheet'
import { Flow, type FlowNode } from './flow'
import { groupFill, groupShort } from './layout'

const Reports = lazy(() => import('./reports').then((m) => ({ default: m.Reports })))

const ORDER: GroupId[] = ['daily', 'personal', 'fixed', 'debts', 'goals']
const flexible = (e: Envelope) => e.group === 'daily' || e.group === 'personal'
/** The first sentence, without the leading emoji. */
const brief = (t: string) => t.replace(/^[^\p{L}«\d]+/u, '').split(/\. (?=[А-ЯІЇЄҐ])/)[0].replace(/[.!]$/, '')
const n0 = (v: number) => fmt(v).replace(/\s*грн$/, '')

/**
 * Home: one number for today, then the whole budget as a stream of money — both salaries run
 * into the envelopes. Phones show two levels at a time and open a group on tap; wide screens
 * show all three.
 */
export function HomeView({ b, onAdd }: { b: Budget; onAdd: (envId?: string) => void }) {
  const { state, c } = b
  const wide = useMedia('(min-width: 1024px)')
  const [group, setGroup] = useState<GroupId | null>(null)
  const [env, setEnv] = useState<string | null>(null)
  const [covering, setCovering] = useState<Envelope | null>(null)
  const [reports, setReports] = useState(false)
  const spent = spentBy(state)
  const pace = paceSeries(state, c)
  const now = new Date()
  const current = state.month === monthKey(now)

  // Today's allowance: what was free this morning, shared over the days left, minus today's spending.
  const todaySpent = current ? dailySpend(state, flexible)[now.getDate()] || 0 : 0
  const today = pace.daysLeft ? (pace.freeToSpend + todaySpent) / pace.daysLeft - todaySpent : 0
  const overToday = current && today < 0

  const envs = ORDER.flatMap((g) => state.envelopes.filter((e) => e.group === g && (c.alloc[e.id] || 0) > 0.5))
  const describe = (g: GroupId, plan: number, sp: number) => {
    const left = plan - sp
    if (g === 'goals') return { sub: sp > 0.5 ? `відкладено ${n0(sp)}` : 'ще не відкладено', fill: plan ? sp / plan : 0, alert: false }
    if (g === 'fixed' || g === 'debts') return { sub: left <= 0.5 ? 'сплачено' : `до сплати ${n0(left)}`, fill: plan ? left / plan : 0, alert: false }
    if (left < -0.5) return { sub: `понад план ${n0(-left)}`, fill: 0, alert: true }
    return { sub: left <= 0.5 ? 'використано' : `лишилось ${n0(left)}`, fill: plan ? left / plan : 0, alert: false }
  }
  const envNode = (e: Envelope): FlowNode => ({
    id: e.id, label: e.name || 'Без назви', value: c.alloc[e.id] || 0, color: groupFill[e.group], from: e.group, onClick: () => setEnv(e.id),
    ...describe(e.group, c.plan[e.id] || 0, spent[e.id] || 0),
  })
  const groupNodes: FlowNode[] = ORDER.flatMap((g) => {
    const list = envs.filter((e) => e.group === g)
    if (!list.length) return []
    const plan = list.reduce((s, e) => s + (c.plan[e.id] || 0), 0), sp = list.reduce((s, e) => s + (spent[e.id] || 0), 0)
    return [{ id: g, label: groupShort[g], value: list.reduce((s, e) => s + (c.alloc[e.id] || 0), 0), amount: n0(c.groups[g] || 0), color: groupFill[g], ...describe(g, plan, sp), onClick: wide ? () => goTo(b.setTab, 'plan', `plan-${g}`) : () => setGroup(g) }]
  })
  if (c.firsts > 0) groupNodes.push({ id: 'firsts', label: state.firsts.length === 1 ? state.firsts[0].name || 'Спершу' : 'Спершу', value: c.firsts, amount: n0(c.firsts), sub: 'віддаємо першою', color: 'var(--g-firsts)', fill: 1, onClick: () => goTo(b.setTab, 'plan', 'plan-firsts') })
  if (c.unallocated > 0.5) groupNodes.push({ id: 'free', label: 'Без місця', value: c.unallocated, amount: n0(c.unallocated), sub: 'розподіліть у Плані', color: 'var(--chart-4)', fill: 1, onClick: () => goTo(b.setTab, 'plan') })

  const source = state.incomes.map((i, k) => ({ id: i.id, label: state.incomes.length === 2 ? state.people[i.owner === 'wife' ? 1 : i.owner === 'me' ? 0 : k] || i.name : i.name || 'Дохід', value: amountOf(state, i, 0), text: n0(amountOf(state, i, 0)) })).filter((i) => i.value > 0)
  const opened = !wide && group ? groupNodes.find((g) => g.id === group) : null
  const inGroup = envs.filter((e) => e.group === group)

  // One thing worth attention, and a tap that leads straight to it.
  const over = envs.filter(flexible).map((e) => ({ e, x: (spent[e.id] || 0) - (c.plan[e.id] || 0) })).filter((o) => o.x > 0.5).sort((p, q) => q.x - p.x)[0]
  const bill = bills(state, c).filter((x) => x.left > 0.5 && x.inDays <= 7).sort((p, q) => p.inDays - q.inDays)[0]
  const tip = insights(state, c).find((t) => t.tone === 'warn')
  const note: { text: string; warn: boolean; go?: () => void } | null = state.month < monthKey(now)
    ? { text: 'Місяць минув, закрийте його', warn: true, go: () => goTo(b.setTab, 'track') }
    : over ? { text: `${over.e.name}: перевитрата ${fmt(over.x)}`, warn: true, go: () => setEnv(over.e.id) }
      : bill ? { text: `${bill.env.name}: ${fmt(bill.left)} ${bill.inDays < 0 ? 'ще не сплачено' : bill.inDays === 0 ? 'сьогодні' : `через ${bill.inDays} дн.`}`, warn: bill.inDays <= 0, go: () => setEnv(bill.env.id) }
        : tip ? { text: brief(tip.text), warn: true } : null

  return (
    <div>
      <section className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[17px] font-medium">{!current ? `Лишилось, ${monthLabel(state.month).toLowerCase()}` : overToday ? 'На сьогодні вже понад норму' : 'Сьогодні можна витратити'}</h1>
          <div className={cn('num text-[3.5rem] font-semibold leading-[1.05] lg:text-7xl', (overToday || pace.freeToSpend < 0) && 'text-destructive')}>{n0(current ? Math.abs(today) : pace.freeToSpend)}<span className="ml-2 text-2xl font-medium tracking-normal">грн</span></div>
          {current && <p className="text-[15px] text-muted-foreground"><span className="num">{fmt(pace.freeToSpend)}</span> до кінця {untilMonth(state.month).split(' ')[0]}, {pace.daysLeft} дн.</p>}
        </div>
        {note && (
          <button disabled={!note.go} onClick={note.go} className="-ml-1 flex min-h-11 items-center gap-2.5 rounded-xl px-1 text-left text-[15px] font-medium lg:max-w-md">
            {note.warn ? <AlertTriangle className="size-5 shrink-0 text-primary" /> : <CalendarClock className="size-5 shrink-0 text-muted-foreground" />}
            <span className="line-clamp-2 text-balance">{note.text}</span>
          </button>
        )}
      </section>

      <section className="mt-4 lg:mt-7" aria-label="Куди йдуть гроші">
        {!wide && (
          <div className="flex h-11 items-center">
            {opened
              ? <button onClick={() => setGroup(null)} className="-ml-2 flex h-11 items-center gap-1 rounded-xl px-2 font-medium"><ChevronLeft className="size-5" /> Усі гроші</button>
              : <h2 className="font-medium">Куди йдуть гроші</h2>}
          </div>
        )}
        {source.length ? (
          opened
            ? <Flow animKey={`g-${group}`} height={Math.max(420, inGroup.length * 60)} min={[52]} sourceColor={opened.color}
                source={[{ id: opened.id, label: opened.label, value: 1, text: n0(c.groups[group!] || 0) }]} columns={[inGroup.map((e) => ({ ...envNode(e), from: undefined }))]} />
            : <Flow animKey={wide ? 'wide' : 'all'} height={wide ? Math.max(600, envs.length * 41) : Math.max(420, groupNodes.length * 72)} min={wide ? [56, 34] : [58]}
                source={source} columns={wide ? [groupNodes, envs.map(envNode)] : [groupNodes]} />
        ) : <button onClick={() => goTo(b.setTab, 'plan', 'plan-income')} className="font-medium text-primary underline underline-offset-4">Додайте доходи, і тут з’явиться потік</button>}
      </section>

      <section className="mt-8">
        <button onClick={() => setReports(!reports)} aria-expanded={reports} className="flex min-h-11 items-center gap-2 text-[17px] font-medium">
          Графіки й капітал <ChevronDown className={cn('size-5 transition-transform', reports && 'rotate-180')} />
        </button>
        {reports && <Suspense fallback={<div className="h-64" />}><div className="mt-3"><Reports b={b} /></div></Suspense>}
      </section>

      <EnvelopeSheet b={b} id={env} daysLeft={pace.daysLeft} onClose={() => setEnv(null)} onAdd={onAdd} onCover={setCovering} />
      <CoverDialog b={b} target={covering} onClose={() => setCovering(null)} />
    </div>
  )
}
