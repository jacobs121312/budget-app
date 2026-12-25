import { useEffect, useState } from 'react'
import { ChevronDown, ExternalLink, PiggyBank, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import type { Budget } from '@/hooks/use-budget'
import { GROUPS, amountOf, fmt, goalProgress, monthLabel, num, payoffOf, spentBy, uid, untilMonth, type GoalProgress } from '@/lib/budget'
import type { Envelope, GroupId } from '@/lib/types'
import { REVEAL } from '@/lib/nav'
import { cn } from '@/lib/utils'
import { EditRow, MiniField } from './edit-row'
import { EnvIcon } from './env-icon'
import { Columns, groupBar, groupFill, groupShort } from './layout'

export function goalText(g: GoalProgress) {
  const cash = g.cash ? ` (з них $${g.cash.usd} готівкою ≈ ${fmt(g.cash.uah)})` : ''
  if (!g.hasTarget) return g.saved ? `накопичено ${fmt(g.saved)}${cash}` : ''
  const pct = Math.min(100, Math.round((g.saved / g.amount!) * 100))
  const head = `накопичено ${fmt(g.saved)} з ${fmt(g.amount!)} (${pct}%)${cash}`
  if (g.done) return `${head} · ✓ зібрано`
  if (!g.date) return head + (g.byPlan ? ` · за планом — ${monthLabel(g.byPlan).toLowerCase()}` : '')
  if (g.onTrack) return `${head} · встигаєте до ${untilMonth(g.date)}`
  return `${head} · щоб встигнути, треба ${fmt(g.neededPerMonth!)}/міс`
}

export function PlanView({ b }: { b: Budget }) {
  const { state, c, update } = b
  const u = Math.round(c.unallocated)
  const pct = (v: number) => (c.avail > 0 ? Math.round((v / c.avail) * 100) : 0)
  const kinds = { needs: 0, wants: 0, savings: 0 }
  for (const g of GROUPS) kinds[g.kind] += c.groups[g.id] || 0

  const status = u < 0
    ? { label: 'Розподілено більше, ніж є', hint: 'Зменшіть якісь статті', tone: 'text-destructive' }
    : u > 0
      ? { label: 'Нерозподілено', hint: 'Ці гроші без призначення', tone: 'text-primary' }
      : { label: 'Усе розподілено', hint: c.restEnv ? `Залишок → «${c.restEnv.name || 'решта'}»` : 'Кожна гривня має призначення', tone: 'text-emerald-600 dark:text-emerald-400' }

  const toSavings = () => update((d) => {
    const cc = c
    let goal = d.envelopes.find((e) => e.group === 'goals')
    if (!goal) { d.envelopes.push({ id: uid(), group: 'goals', name: 'Накопичення', type: 'rest', value: 0 }); return }
    if (goal.type === 'uah') goal.value = Math.round(num(goal.value) + cc.unallocated)
    else { goal.value = Math.round((cc.alloc[goal.id] || 0) + cc.unallocated); goal.type = 'uah' }
  })

  const side = (
    <>
      <FoldCard id="plan-income" title="Доходи сім'ї" summary={fmt(c.income)}>
        <div>
          {state.incomes.map((i, idx) => (
            <EditRow key={i.id} name={i.name} type={i.type} value={i.value} types={['uah', 'usd']}
              hint={i.type === 'usd' ? `= ${fmt(amountOf(state, i, 0))}` : undefined}
              onName={(v) => update((d) => { d.incomes[idx].name = v })}
              onType={(t) => update((d) => { d.incomes[idx].type = t as 'uah' | 'usd' })}
              onValue={(v) => update((d) => { d.incomes[idx].value = v })}
              onRemove={() => update((d) => { d.incomes.splice(idx, 1) })} />
          ))}
          <Button variant="ghost" size="sm" className="mt-1 h-11 text-primary md:h-8" onClick={() => update((d) => { d.incomes.push({ id: uid(), name: '', type: 'uah', value: 0 }) })}>
            <Plus /> Додати дохід
          </Button>
          <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2">
            <span className="text-sm text-muted-foreground">Курс, грн/$</span>
            <Input type="number" step="0.01" inputMode="decimal" value={state.rate} className="h-8 w-24 bg-background text-right tabular-nums"
              onChange={(e) => update((d) => { d.rate = num(e.target.value) })} />
            <a className="flex items-center gap-1 text-xs font-medium text-primary" href="https://bank.gov.ua/ua/markets/exchangerates" target="_blank" rel="noopener">НБУ <ExternalLink className="size-3" /></a>
          </div>
          <Separator className="my-3" />
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium">Спільний бюджет</span>
            <span className="text-2xl font-bold tabular-nums">{fmt(c.income)}</span>
          </div>
        </div>
      </FoldCard>

      <FoldCard id="plan-firsts" fill="var(--g-firsts)" title="Спершу (десятина)" summary={c.firsts ? '−' + fmt(c.firsts) : '0 грн'}>
        <div>
          {state.firsts.map((f, idx) => (
            <EditRow key={f.id} name={f.name} type={f.type} value={f.value} types={['percent', 'uah', 'usd']}
              hint={f.type !== 'uah' ? `= ${fmt(amountOf(state, f, c.income))}` : undefined}
              onName={(v) => update((d) => { d.firsts[idx].name = v })}
              onType={(t) => update((d) => { d.firsts[idx].type = t as 'percent' | 'uah' | 'usd' })}
              onValue={(v) => update((d) => { d.firsts[idx].value = v })}
              onRemove={() => update((d) => { d.firsts.splice(idx, 1) })} />
          ))}
          <Button variant="ghost" size="sm" className="mt-1 h-11 text-primary md:h-8" onClick={() => update((d) => { d.firsts.push({ id: uid(), name: '', type: 'percent', value: 0 }) })}>
            <Plus /> Додати
          </Button>
          <Separator className="my-3" />
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium">До розподілу</span>
            <span className="text-xl font-bold tabular-nums">{fmt(c.avail)}</span>
          </div>
        </div>
      </FoldCard>
      <FoldCard id="plan-503020" className="order-last lg:order-none" title="50/30/20" summary={`${pct(kinds.needs)} / ${pct(kinds.wants)} / ${pct(kinds.savings)}%`}>
        <div className="grid grid-cols-3 gap-2">
          {([
            ['Необхідне', pct(kinds.needs), 'ціль ≤ 50%', pct(kinds.needs) > 50, 'bg-muted text-muted-foreground'],
            ['Бажання', pct(kinds.wants), 'ціль ≤ 30%', pct(kinds.wants) > 30, 'bg-muted text-muted-foreground'],
            ['Накопичення', pct(kinds.savings), 'ціль ≥ 20%', pct(kinds.savings) < 20, 'bg-muted text-muted-foreground'],
          ] as const).map(([t, v, g, off, cls]) => (
            <div key={t} className={cn('rounded-lg p-3 text-center', cls)}>
              <div className="text-xs font-semibold">{t}</div>
              <div className="text-2xl font-bold tabular-nums text-foreground">{v}%</div>
              <div className={cn('text-xs', off ? 'text-destructive' : 'text-muted-foreground')}>{g}</div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Частка від суми «до розподілу». Орієнтир, не правило.</p>
      </FoldCard>
    </>
  )

  const main = (
    <div className="space-y-2">
      {GROUPS.map((g) => <GroupCard key={g.id} b={b} group={g.id} />)}
    </div>
  )

  return (
    <>
      <p className="mb-5 flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2 text-[17px]">
        <span className={cn('font-medium', u !== 0 && status.tone)}>{status.label}{u !== 0 && <span className="num"> {fmt(Math.abs(u))}</span>}</span>
        {u === 0 && <span className="text-muted-foreground">Торкніться групи, щоб змінити суми.</span>}
        {u > 0 && <Button className="h-11 rounded-full" onClick={toSavings}><PiggyBank /> У накопичення</Button>}
      </p>
      <Columns side={side} main={main} />
    </>
  )
}

// Sections of the plan are folded by default: the plan is read often and changed rarely.
const OPEN_KEY = 'family-budget-open'
const readOpen = (): string[] => { try { return JSON.parse(localStorage.getItem(OPEN_KEY) || '[]') } catch { return [] } }
function useOpen(id: string): [boolean, (v: boolean) => void] {
  const [open, setOpenState] = useState(() => readOpen().includes(id))
  const setOpen = (v: boolean) => {
    setOpenState(v)
    try { const s = new Set(readOpen()); if (v) s.add(id); else s.delete(id); localStorage.setItem(OPEN_KEY, JSON.stringify([...s])) } catch { /* private mode */ }
  }
  return [open, setOpen]
}

/** A card whose header shows the summary and opens the editor below it. */
function FoldCard({ id, title, summary, children, className, fill }: { fill?: string; id: string; title: string; summary: React.ReactNode; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useOpen(id)
  useEffect(() => {
    const on = (e: Event) => { if ((e as CustomEvent).detail === id) setOpen(true) }
    window.addEventListener(REVEAL, on)
    return () => window.removeEventListener(REVEAL, on)
  })
  return (
    <Card id={id} className={cn('scroll-mt-6 gap-0 py-0 sm:py-0', className)}>
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-16 w-full items-center gap-3 px-5 text-left" style={fill ? { background: fill, color: '#0b1b22' } : undefined}>
          <CardTitle className="min-w-0 flex-1 truncate text-[17px] font-semibold">{title}</CardTitle>
          <span className="num text-[17px] font-semibold">{summary}</span>
          <ChevronDown className={cn('size-5 shrink-0 transition-transform', open && 'rotate-180')} />
        </button>
      {open && <CardContent className="py-4">{children}</CardContent>}
    </Card>
  )
}

function GroupCard({ b, group }: { b: Budget; group: GroupId }) {
  const { state, c, update } = b
  const [open, setOpen] = useOpen('plan-' + group)
  const setOpenState = setOpen
  // Opened from a link elsewhere (overview chips, dashboard widgets).
  useEffect(() => {
    const on = (e: Event) => { if ((e as CustomEvent).detail === `plan-${group}`) setOpenState(true) }
    window.addEventListener(REVEAL, on)
    return () => window.removeEventListener(REVEAL, on)
  }, [group])
  const envs = state.envelopes.filter((e) => e.group === group)
  const spent = spentBy(state)
  const edit = (id: string, fn: (e: Envelope) => void) => update((d) => { const e = d.envelopes.find((x) => x.id === id); if (e) fn(e) })

  const setType = (e: Envelope, t: string) => update((d) => {
    const cur = d.envelopes.find((x) => x.id === e.id)!
    if (t === 'rest') {
      for (const o of d.envelopes) if (o.id !== e.id && o.type === 'rest') { o.type = 'uah'; o.value = Math.round(c.alloc[o.id] || 0) }
    } else if (cur.type === 'rest') cur.value = Math.round(c.alloc[cur.id] || 0)
    cur.type = t as Envelope['type']
  })

  const remove = (e: Envelope) => {
    const has = state.expenses.filter((x) => x.env === e.id)
    if (has.length && !window.confirm('У цій статті вже є витрати цього місяця. Видалити разом з ними?')) return
    for (const x of has) void b.deleteExpense(x.id)
    update((d) => { d.envelopes = d.envelopes.filter((x) => x.id !== e.id) })
  }

  // Debt summary: when money frees up as installments end.
  let debtSummary: React.ReactNode = null
  if (group === 'debts') {
    const ends = new Map<string, { names: string[]; freed: number }>()
    let totalLeft = 0, monthly = 0
    for (const e of envs) {
      const po = payoffOf(state, e, c)
      totalLeft += Math.max(0, num(e.debt?.left)); monthly += c.plan[e.id] || 0
      if (po.last) { const x = ends.get(po.last) || { names: [], freed: 0 }; x.names.push(e.name); x.freed += amountOf(state, e, c.avail); ends.set(po.last, x) }
    }
    let freed = 0
    debtSummary = totalLeft > 0 && (
      <div className="mt-3 space-y-1.5 rounded-xl bg-muted/60 p-3 text-sm">
        <div>Загальний борг: <b className="tabular-nums">{fmt(totalLeft)}</b> · щомісяця {fmt(monthly)}</div>
        {[...ends.keys()].sort().map((k) => { const x = ends.get(k)!; freed += x.freed; return (
          <div key={k} className="flex gap-2 text-muted-foreground"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[var(--chart-5)]" /><span>{monthLabel(k)} — останній платіж: {x.names.join(', ')}. Далі <b className="num font-semibold text-foreground">+{fmt(freed)}/міс</b></span></div>
        ) })}
      </div>
    )
  }

  const share = c.avail > 0 ? Math.round(((c.groups[group] || 0) / c.avail) * 100) : 0
  return (
    <Card id={`plan-${group}`} className="scroll-mt-6 gap-0 py-0 sm:py-0">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-[4.5rem] w-full items-center gap-3 px-5 text-left" style={{ background: groupFill[group], color: '#0b1b22' }}>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-semibold">{groupShort[group]}</span>
          <span className="block text-sm">{share}% бюджету</span>
        </span>
        <span className="num text-xl font-semibold">{fmt(c.groups[group] || 0)}</span>
        <ChevronDown className={cn('size-5 shrink-0 transition-transform', open && 'rotate-180')} />
      </button>
      <CardContent className={cn('py-4', !open && 'hidden')}>
        {envs.map((e) => {
          const gp = group === 'goals' ? goalProgress(state, e, c, spent) : null
          const po = e.debt ? payoffOf(state, e, c) : null
          return (
            <EditRow key={e.id} name={e.name} type={e.type} value={e.value} types={['uah', 'usd', 'percent', 'rest']}
              hint={e.type === 'rest' ? `= ${fmt(c.alloc[e.id] || 0)}` : e.type !== 'uah' ? `= ${fmt(c.alloc[e.id] || 0)}` : undefined}
              hintTone={e.type === 'rest' ? 'good' : 'muted'}
              jar={!!e.jar}
              icon={<EnvIcon e={e} size="sm" />}
              onName={(v) => edit(e.id, (x) => { x.name = v })}
              onType={(t) => setType(e, t)}
              onValue={(v) => edit(e.id, (x) => { x.value = v })}
              onRemove={() => remove(e)}
              detailsOpen={!!e.debt && !num(e.debt.left)}
              details={group === 'fixed' ? (
                <MiniField label="день оплати" width="@lg:w-16" placeholder="?" value={e.payDay ?? ''} onChange={(v) => edit(e.id, (x) => { const d = Math.round(num(v)); x.payDay = d >= 1 ? Math.min(31, d) : null })} />
              ) : e.debt ? (
                <>
                  <MiniField label="залишок боргу" value={e.debt.left} onChange={(v) => edit(e.id, (x) => { x.debt!.left = num(v) })} />
                  <MiniField label="день платежу" width="@lg:w-16" placeholder="?" value={e.debt.day ?? ''} onChange={(v) => edit(e.id, (x) => { const d = Math.round(num(v)); x.debt!.day = d >= 1 ? Math.min(31, d) : null })} />
                </>
              ) : group === 'goals' ? (
                <>
                  <MiniField label="ціль, грн" placeholder="—" value={e.goal?.amount || ''} onChange={(v) => edit(e.id, (x) => {
                    const n = Math.round(num(v)); if (n > 0) x.goal = { ...x.goal, amount: n }; else if (x.goal) { delete x.goal.amount; if (!x.goal.date) delete x.goal }
                  })} />
                  <MiniField label="до" type="month" width="@lg:w-36" value={e.goal?.date || ''} onChange={(v) => edit(e.id, (x) => { x.goal = { ...x.goal, date: /^\d{4}-\d{2}$/.test(v) ? v : null } })} />
                  {gp?.fromJar
                    ? <span className="col-span-2 text-xs text-muted-foreground">вже є: <b className="num font-semibold text-foreground">{fmt(gp.saved - (gp.cash?.uah || 0))}</b> — з банки «{gp.fromJar}», оновлюється само</span>
                    : <MiniField label="вже є, грн" placeholder="0" value={Math.round(num(e.balance) + (spent[e.id] || 0)) || ''} onChange={(v) => edit(e.id, (x) => { x.balance = Math.max(0, Math.round(num(v)) - Math.round(spent[e.id] || 0)) })} />}
                  <MiniField label="готівкою $" width="@lg:w-20" placeholder="0" value={e.cashUsd || ''} onChange={(v) => edit(e.id, (x) => { const n = Math.round(num(v) * 100) / 100; if (n > 0) x.cashUsd = n; else delete x.cashUsd })} />
                </>
              ) : undefined}>
              {group === 'fixed' && e.payDay && <span className="text-xs text-muted-foreground">оплата {e.payDay}-го</span>}
              {(group === 'daily' || group === 'personal') && (
                <button type="button" onClick={() => edit(e.id, (x) => { if (x.rollover) { delete x.rollover; delete x.carry } else x.rollover = true })}
                  title="Невитрачене переходить у наступний місяць (для нерегулярних витрат)"
                  className={cn('inline-flex min-h-11 items-center rounded-md px-2 text-xs font-medium transition-colors md:min-h-0 md:py-0.5', e.rollover ? 'bg-primary/12 text-primary' : 'text-muted-foreground/70 hover:text-foreground')}>
                  ↻ {e.rollover ? 'залишок переходить' : 'переносити залишок'}
                </button>
              )}
              {e.rollover && c.carry[e.id] ? <span className={cn('num text-xs', c.carry[e.id] < 0 ? 'text-destructive' : 'text-emerald-600 dark:text-emerald-400')}>{c.carry[e.id] > 0 ? '+' : '−'}{fmt(Math.abs(c.carry[e.id]))} з минулих місяців</span> : null}
              {e.debt && (
                <span className={cn('text-xs', po?.done ? 'font-semibold text-emerald-600' : 'text-muted-foreground')}>
                  {po?.done ? '✓ закрито' : po?.last ? `борг ${fmt(num(e.debt.left))} · останній платіж ${monthLabel(po.last).toLowerCase()} · ще ${po.n} плат.${e.debt.day ? ` · ${e.debt.day}-го` : ''}` : 'вкажіть залишок боргу й платіж'}
                </span>
              )}
              {gp && goalText(gp) && (
                <div className="w-full space-y-1">
                  {gp.hasTarget && <Progress value={Math.min(100, (gp.saved / gp.amount!) * 100)} className={cn('h-1.5', groupBar.goals)} />}
                  <div className={cn('text-xs', gp.done ? 'font-semibold text-emerald-600' : gp.hasTarget && !gp.onTrack ? 'font-semibold text-primary' : 'text-muted-foreground')}>{goalText(gp)}</div>
                </div>
              )}
            </EditRow>
          )
        })}
        <Button variant="ghost" size="sm" className="mt-1 h-11 text-primary md:h-8" onClick={() => update((d) => {
          d.envelopes.push({ id: uid(), group, name: '', type: 'uah', value: 0, ...(group === 'debts' ? { debt: { left: 0, day: null } } : {}) })
        })}>
          <Plus /> {group === 'debts' ? 'Додати розстрочку' : 'Додати статтю'}
        </Button>
        {debtSummary}
      </CardContent>
    </Card>
  )
}
