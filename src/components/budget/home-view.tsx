import { useState } from 'react'
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, CalendarClock, CheckCircle2, ChevronDown, Info, XCircle } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, XAxis, YAxis } from 'recharts'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Progress } from '@/components/ui/progress'
import type { Budget } from '@/hooks/use-budget'
import { bills, dailySpend, fmt, goalProgress, insights, monthKey, monthLabel, netWorth, paceSeries, spendingByPerson, spentBy, untilMonth } from '@/lib/budget'
import type { Envelope } from '@/lib/types'
import { TAP, goTo, tap } from '@/lib/nav'
import { cn } from '@/lib/utils'
import { EnvIcon } from './env-icon'
import { goalText } from './plan-view'

const paceConfig = {
  actual: { label: 'Витрачено', color: 'var(--chart-1)' },
  pace: { label: 'Рівний темп', color: 'var(--chart-4)' },
} satisfies ChartConfig
const weekConfig = { v: { label: 'Витрачено', color: 'var(--chart-3)' } } satisfies ChartConfig
const historyConfig = {
  plan: { label: 'План', color: 'var(--chart-3)' },
  spent: { label: 'Витрачено', color: 'var(--chart-1)' },
  saved: { label: 'Відкладено', color: 'var(--chart-5)' },
} satisfies ChartConfig

const short = (n: number) => (Math.abs(n) >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n)))
const WD = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
const flexible = (e: Envelope) => e.group === 'daily' || e.group === 'personal'
const REPORTS_KEY = 'family-budget-reports-open'

type View = 'month' | 'week' | 'calendar'

/**
 * Overview answers one question first — how much is free until the month ends — then what needs
 * attention, one spending chart and the categories. Everything else lives under «Звіти», folded.
 */
export function HomeView({ b }: { b: Budget; onAdd?: () => void }) {
  const { state, c } = b
  const go = (tab: Parameters<typeof goTo>[1], id?: string) => goTo(b.setTab, tab, id)
  const [view, setView] = useState<View>('month')
  const [reports, setReports] = useState(() => { try { return localStorage.getItem(REPORTS_KEY) === '1' } catch { return false } })
  const toggleReports = () => { const v = !reports; setReports(v); try { localStorage.setItem(REPORTS_KEY, v ? '1' : '0') } catch { /* private mode */ } }

  const spent = spentBy(state)
  const pace = paceSeries(state, c)
  const now = new Date()
  const isCurrent = state.month === monthKey(now)
  const [y, m] = state.month.split('-').map(Number)
  const dim = new Date(y, m, 0).getDate()
  const today = isCurrent ? now.getDate() : dim
  const ahead = pace.spentPaced - pace.expectedNow
  const perDay = pace.daysLeft ? Math.max(0, pace.freeToSpend) / pace.daysLeft : 0

  // What needs attention: the next unpaid bill and at most two warnings.
  const nextBill = bills(state, c).filter((x) => x.left > 0.5).sort((a, b2) => a.inDays - b2.inDays)[0]
  const warnings = insights(state, c).filter((t) => t.tone === 'bad' || t.tone === 'warn').slice(0, 2)

  // Spending views.
  const flexDays = dailySpend(state, flexible)
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = today - 6 + i
    return { d, label: d >= 1 ? WD[new Date(y, m - 1, d).getDay()] : '', v: d >= 1 ? Math.round(flexDays[d] || 0) : 0, today: d === today && isCurrent }
  })
  const weekTotal = week.reduce((s, x) => s + x.v, 0)
  const allDays = dailySpend(state)
  const maxDay = Math.max(1, ...allDays.slice(1, today + 1))
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7

  // Categories: the flexible ones, biggest first.
  const cats = state.envelopes
    .filter((e) => flexible(e) && (c.plan[e.id] || 0) > 0)
    .map((e) => ({ e, p: c.plan[e.id] || 0, s: spent[e.id] || 0 }))
    .sort((a, b2) => b2.p - a.p)
  const elapsed = pace.daysLeft ? (dim - pace.daysLeft + 1) / dim : 1

  // Reports.
  const worth = netWorth(state)
  const worthSeries = [
    ...state.history.filter((h) => typeof h.netWorth === 'number').slice(-11).map((h) => ({ m: monthLabel(h.month).split(' ')[0].slice(0, 3), v: h.netWorth! })),
    { m: 'зараз', v: worth.total },
  ]
  const people = spendingByPerson(state)
  const peopleTotal = Object.values(people).reduce((s, v) => s + v, 0)
  const history = state.history.slice(-6).map((h) => ({ month: monthLabel(h.month).split(' ')[0].slice(0, 3), spent: h.spent, plan: h.plan, saved: h.saved }))
  const goals = state.envelopes.filter((e) => e.group === 'goals')

  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
      {/* 1. The answer */}
      <Card className="lg:col-span-7">
        <CardContent className="space-y-3">
          <div className="text-sm text-muted-foreground">Вільно до кінця місяця</div>
          <div className={cn('num text-5xl font-semibold leading-none', pace.freeToSpend < 0 && 'text-destructive')}>{fmt(pace.freeToSpend)}</div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            {pace.daysLeft ? <span>≈ <b className="num font-semibold text-foreground">{fmt(perDay)}</b> на день · {pace.daysLeft} дн. до кінця {untilMonth(state.month)}</span> : <span>{monthLabel(state.month)}</span>}
            <span className={cn('num inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium',
              ahead > 0 ? 'bg-destructive/12 text-destructive' : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400')}>
              {ahead > 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
              {ahead > 0 ? `${fmt(ahead)} понад темп` : `${fmt(-ahead)} в запасі`}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* 2. What needs attention */}
      <Card className="lg:col-span-5">
        <CardHeader><CardTitle>Що важливо</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {nextBill && (
            <button onClick={() => go('track', 'track-fixed')} className="flex min-h-11 w-full items-center gap-3 rounded-xl bg-muted/60 px-3 py-2 text-left transition-colors hover:bg-muted">
              <CalendarClock className={cn('size-4 shrink-0', nextBill.inDays <= 3 ? 'text-primary' : 'text-muted-foreground')} />
              <span className="min-w-0 flex-1 text-sm">
                <span className="font-medium">{nextBill.env.name}</span>
                <span className="text-muted-foreground"> · {nextBill.inDays >= 99 ? `${nextBill.day}-го` : nextBill.inDays < 0 ? 'дата минула' : nextBill.inDays === 0 ? 'сьогодні' : `через ${nextBill.inDays} дн.`}</span>
              </span>
              <span className="num text-sm font-semibold">{fmt(nextBill.left)}</span>
            </button>
          )}
          {warnings.map((t, i) => {
            const Icon = t.tone === 'bad' ? XCircle : AlertTriangle
            return (
              <div key={i} className="flex gap-3 rounded-xl bg-muted/60 px-3 py-2.5 text-sm">
                <Icon className={cn('mt-0.5 size-4 shrink-0', t.tone === 'bad' ? 'text-destructive' : 'text-primary')} />
                <span>{t.text}</span>
              </div>
            )
          })}
          {!nextBill && !warnings.length && (
            <div className="flex items-center gap-3 rounded-xl bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="size-4 shrink-0" /> Усе йде за планом
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. One spending chart, three ways to look at it */}
      <Card className="lg:col-span-7">
        <CardHeader>
          <CardDescription>{view === 'month' ? 'Щоденне й особисте за місяць' : view === 'week' ? 'Останні 7 днів' : 'По днях місяця'}</CardDescription>
          <CardTitle className="num text-2xl font-semibold">
            {view === 'week' ? fmt(weekTotal) : fmt(pace.spentPaced)}
            {view === 'month' && <span className="whitespace-nowrap text-base font-normal text-muted-foreground"> з {fmt(pace.planPaced)}</span>}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div role="tablist" aria-label="Як показати витрати" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
            {([['month', 'Місяць'], ['week', 'Тиждень'], ['calendar', 'Календар']] as const).map(([k, label]) => (
              <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)}
                className={cn('h-11 rounded-lg text-sm transition-colors md:h-9', view === k ? 'bg-card font-medium text-foreground shadow-sm ring-1 ring-border' : 'text-muted-foreground')}>
                {label}
              </button>
            ))}
          </div>
          {view === 'month' && (
            <ChartContainer config={paceConfig} className="aspect-auto h-48 w-full">
              <AreaChart data={pace.series} margin={{ left: 0, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="fillActual" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-actual)" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="var(--color-actual)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="2 4" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} interval={4} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} width={38} tickFormatter={short} />
                <ChartTooltip content={<ChartTooltipContent labelFormatter={(_, p) => `${p?.[0]?.payload?.day} число`} formatter={(v, name) => (
                  <div className="flex w-full justify-between gap-4"><span className="text-muted-foreground">{paceConfig[name as keyof typeof paceConfig]?.label}</span><span className="font-mono tabular-nums">{fmt(Number(v))}</span></div>
                )} />} />
                <Line dataKey="pace" type="linear" stroke="var(--color-pace)" strokeDasharray="4 4" strokeWidth={1.25} dot={false} />
                <Area dataKey="actual" type="monotone" stroke="var(--color-actual)" strokeWidth={2.25} fill="url(#fillActual)" connectNulls={false} />
              </AreaChart>
            </ChartContainer>
          )}
          {view === 'week' && (
            <ChartContainer config={weekConfig} className="aspect-auto h-48 w-full">
              <BarChart data={week} margin={{ top: 8, left: 0, right: 0 }}>
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator labelFormatter={(_, p) => `${p?.[0]?.payload?.d} число`} formatter={(v) => <span className="font-mono tabular-nums">{fmt(Number(v))}</span>} />} />
                <Bar dataKey="v" radius={8} background={{ fill: 'var(--muted)', radius: 8 }}>
                  {week.map((x) => <Cell key={x.d} fill={x.today ? 'var(--chart-1)' : 'var(--chart-4)'} fillOpacity={x.today ? 1 : 0.55} />)}
                </Bar>
              </BarChart>
            </ChartContainer>
          )}
          {view === 'calendar' && (
            <div className="grid grid-cols-7 gap-1.5 text-center text-xs text-muted-foreground">
              {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map((d) => <div key={d}>{d}</div>)}
              {Array.from({ length: lead }, (_, i) => <div key={`l${i}`} />)}
              {Array.from({ length: dim }, (_, i) => {
                const d = i + 1, v = allDays[d] || 0, future = d > today
                const k = v ? 18 + Math.round((v / maxDay) * 82) : 0
                return (
                  <div key={d} title={future ? `${d} число` : `${d} число: ${fmt(v)}`}
                    className={cn('num flex aspect-square items-center justify-center rounded-md text-xs font-medium',
                      future ? 'border border-dashed text-muted-foreground/50' : v ? (k > 60 ? 'text-primary-foreground' : 'text-foreground') : 'bg-muted',
                      d === today && isCurrent && 'ring-2 ring-foreground/70 ring-offset-1 ring-offset-card')}
                    style={!future && v ? { background: `color-mix(in srgb, var(--primary) ${k}%, var(--muted))` } : undefined}>
                    {d}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 4. Categories: one compact row each */}
      <Card className="lg:col-span-5">
        <CardHeader>
          <CardTitle>Статті</CardTitle>
          <CardAction>
            <button onClick={() => go('track')} className="flex min-h-11 items-center gap-1 px-1 text-sm text-muted-foreground hover:text-foreground">Усі <ArrowRight className="size-4" /></button>
          </CardAction>
        </CardHeader>
        <CardContent className="space-y-1">
          {cats.slice(0, 6).map(({ e, p, s }) => {
            const over = s > p + 0.5
            // Used up, or spending faster than the month goes: the accent; overspent: red.
            const fast = !over && (s / p >= 0.999 || s / p > elapsed + 0.1)
            return (
              <button key={e.id} onClick={() => go('track', `track-env-${e.id}`)} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-1 py-1.5 text-left transition-colors hover:bg-muted/60">
                <EnvIcon e={e} size="sm" />
                <span className="min-w-0 flex-1 space-y-1.5">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm">{e.name}</span>
                    <span className={cn('num whitespace-nowrap text-sm font-semibold', over && 'text-destructive')}>{over ? `−${fmt(s - p)}` : fmt(p - s)}</span>
                  </span>
                  <Progress value={Math.min(100, (s / p) * 100)} className={cn('h-1.5', over ? '[&>[data-slot=progress-indicator]]:bg-destructive' : fast ? '[&>[data-slot=progress-indicator]]:bg-primary' : '[&>[data-slot=progress-indicator]]:bg-[var(--chart-5)]')} />
                </span>
              </button>
            )
          })}
        </CardContent>
      </Card>

      {/* 5. Reports, folded */}
      <section className="lg:col-span-12">
        <button onClick={toggleReports} aria-expanded={reports}
          className="flex min-h-12 w-full items-center justify-between rounded-2xl border bg-card px-4 text-left transition-colors hover:bg-muted/40">
          <span>
            <span className="font-medium">Звіти</span>
            <span className="ml-2 text-sm text-muted-foreground">капітал, цілі, хто витрачає, останні місяці</span>
          </span>
          <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', reports && 'rotate-180')} />
        </button>

        {reports && (
          <div className="mt-4 grid gap-4 lg:grid-cols-12 lg:gap-5">
            <Card {...tap(() => go('jars'))} className={cn('lg:col-span-6', TAP)}>
              <CardHeader>
                <CardDescription>Капітал · банки + готівка + накопичення − борги</CardDescription>
                <CardTitle className={cn('num text-2xl font-semibold', worth.total < 0 && 'text-destructive')}>{fmt(worth.total)}</CardTitle>
              </CardHeader>
              <CardContent>
                {worthSeries.length > 1 ? (
                  <ChartContainer config={{ v: { label: 'Капітал', color: 'var(--chart-5)' } }} className="aspect-auto h-32 w-full">
                    <AreaChart data={worthSeries} margin={{ left: 0, right: 8, top: 8 }}>
                      <XAxis dataKey="m" tickLine={false} axisLine={false} tickMargin={8} />
                      <ChartTooltip content={<ChartTooltipContent formatter={(v) => <span className="font-mono tabular-nums">{fmt(Number(v))}</span>} />} />
                      <Area dataKey="v" type="monotone" stroke="var(--color-v)" strokeWidth={2} fill="var(--color-v)" fillOpacity={0.12} />
                    </AreaChart>
                  </ChartContainer>
                ) : (
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    {[['У банках', worth.jars], ['Готівкою $', worth.cash], ['Накопичення', worth.savings], ['Борги', -worth.debts]].map(([t, v]) => (
                      <div key={t as string} className="rounded-xl bg-muted/60 px-3 py-2">
                        <div className="text-xs text-muted-foreground">{t}</div>
                        <div className={cn('num font-semibold', (v as number) < 0 && 'text-destructive')}>{(v as number) < 0 ? '−' : ''}{fmt(Math.abs(v as number))}</div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card {...tap(() => go('plan', 'plan-goals'))} className={cn('lg:col-span-6', TAP)}>
              <CardHeader><CardTitle>Цілі</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {goals.map((e) => {
                  const g = goalProgress(state, e, c, spent)
                  const pct = g.hasTarget ? Math.min(100, (g.saved / g.amount!) * 100) : 0
                  return (
                    <div key={e.id} className="flex items-center gap-3">
                      <EnvIcon e={e} size="sm" />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex justify-between gap-2 text-sm"><span className="truncate">{e.name}</span><span className="num font-semibold">{g.hasTarget ? `${Math.round(pct)}%` : fmt(g.saved)}</span></div>
                        {g.hasTarget ? <Progress value={pct} className="h-1.5 [&>[data-slot=progress-indicator]]:bg-[var(--chart-5)]" /> : <div className="text-xs text-muted-foreground">{goalText(g) || 'ціль не задано'}</div>}
                      </div>
                    </div>
                  )
                })}
              </CardContent>
            </Card>

            <Card className="lg:col-span-4">
              <CardHeader><CardTitle>Хто витрачає</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {!peopleTotal && <p className="text-sm text-muted-foreground">Ще немає витрат.</p>}
                {Object.entries(people).sort((a, b2) => b2[1] - a[1]).map(([who, v], i) => (
                  <div key={who} className="flex items-center gap-2 text-sm">
                    <span className="size-2.5 rounded-full" style={{ background: i === 0 ? 'var(--chart-1)' : 'var(--chart-4)' }} />
                    <span className="flex-1">{who}</span>
                    <span className="num font-semibold">{fmt(v)}</span>
                    <span className="num w-10 text-right text-muted-foreground">{Math.round((v / peopleTotal) * 100)}%</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="lg:col-span-8">
              <CardHeader><CardTitle>Останні місяці</CardTitle></CardHeader>
              <CardContent>
                {history.length ? (
                  <ChartContainer config={historyConfig} className="aspect-auto h-44 w-full">
                    <BarChart data={history}>
                      <CartesianGrid vertical={false} strokeDasharray="2 4" />
                      <XAxis dataKey="month" tickLine={false} axisLine={false} />
                      <YAxis tickLine={false} axisLine={false} width={38} tickFormatter={short} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar dataKey="plan" fill="var(--color-plan)" radius={6} />
                      <Bar dataKey="spent" fill="var(--color-spent)" radius={6} />
                      <Bar dataKey="saved" fill="var(--color-saved)" radius={6} />
                    </BarChart>
                  </ChartContainer>
                ) : <p className="text-sm text-muted-foreground">З’явиться після закриття першого місяця.</p>}
              </CardContent>
            </Card>

            {insights(state, c).filter((t) => t.tone === 'good' || t.tone === 'info').map((t, i) => (
              <div key={i} className="flex gap-3 rounded-xl border bg-card px-4 py-3 text-sm lg:col-span-6">
                <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><span>{t.text}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
