import { useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { Budget } from '@/hooks/use-budget'
import type { Expense } from '@/lib/types'
import { EnvIcon } from './env-icon'
import { GROUPS, fmt, num } from '@/lib/budget'

/** Month's records grouped by day (Copilot-style), with search, filters and changing the envelope. */
export function ExpenseList({ b, expenses, title, action, readOnly = false }: { b: Budget; expenses?: Expense[]; title?: string; action?: React.ReactNode; readOnly?: boolean }) {
  const { state } = b
  const all = expenses ?? state.expenses
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')

  const [all10, setAll10] = useState(false)
  const days = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = [...all]
      .filter((x) => {
        if (filter === 'card' && x.source !== 'mono') return false
        if (filter === 'cash' && x.source === 'mono') return false
        if (filter.startsWith('who:') && x.who !== filter.slice(4)) return false
        if (!needle) return true
        const env = state.envelopes.find((e) => e.id === x.env)
        return `${x.note} ${env?.name || ''} ${x.who}`.toLowerCase().includes(needle)
      })
      .sort((a, b) => (a.date < b.date ? 1 : -1))
    const byDay = new Map<string, typeof list>()
    for (const x of list) {
      const key = new Date(x.date).toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' })
      byDay.set(key, [...(byDay.get(key) || []), x])
    }
    return [...byDay.entries()]
  }, [all, state.envelopes, q, filter])

  // Show about the ten latest records unless asked for all (or searching / filtering).
  const limited = !all10 && !q.trim() && filter === 'all'
  let shownDays = days
  let hidden = 0
  if (limited) {
    let n = 0
    shownDays = []
    for (const d of days) { if (n >= 10) { hidden += d[1].length; continue } shownDays.push(d); n += d[1].length }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title || 'Усі витрати місяця'}</CardTitle>
        <CardAction className="flex items-center gap-2 text-sm text-muted-foreground">{action}{all.length || ''}</CardAction>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="relative">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Пошук: магазин, стаття, коментар" value={q} onChange={(e) => setQ(e.target.value)} className="h-11 pl-8 md:h-9" />
        </div>
        <ToggleGroup type="single" variant="outline" value={filter} onValueChange={(v) => setFilter(v || 'all')} className="flex-wrap justify-start [&>*]:min-h-11 md:[&>*]:min-h-8">
          <ToggleGroupItem value="all">Усі</ToggleGroupItem>
          {state.people.map((p) => <ToggleGroupItem key={p} value={`who:${p}`}>{p}</ToggleGroupItem>)}
          <ToggleGroupItem value="card">💳 Картка</ToggleGroupItem>
          <ToggleGroupItem value="cash">✍️ Готівка</ToggleGroupItem>
        </ToggleGroup>

        {!days.length && <p className="py-2 text-sm text-muted-foreground">{all.length ? 'Нічого не знайдено.' : readOnly ? 'Немає записів за цей місяць.' : 'Поки немає записів. Записуйте кожну витрату — саме так видно, куди йдуть гроші.'}</p>}
        {shownDays.map(([day, list]) => (
          <div key={day}>
            <div className="flex items-baseline justify-between border-b pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <span>{day}</span><span className="tabular-nums">{fmt(list.reduce((s, x) => s + num(x.amount), 0))}</span>
            </div>
            {list.map((x) => {
              const env = state.envelopes.find((e) => e.id === x.env)
              return (
                <div key={x.id} className="flex items-center gap-3 py-2">
                  <EnvIcon e={env} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{x.note || env?.name || 'Витрата'}</div>
                    {readOnly ? <div className="truncate text-xs text-muted-foreground">{env?.name || 'Видалена стаття'}</div> : (
                    <Select value={x.env} onValueChange={(v) => void b.moveExpense(x.id, v)}>
                      <SelectTrigger size="sm" className="h-8 border-0 bg-transparent px-0 text-xs text-muted-foreground shadow-none dark:bg-transparent" aria-label="Стаття">
                        <SelectValue placeholder="Видалена стаття" />
                      </SelectTrigger>
                      <SelectContent>
                        {GROUPS.map((g) => {
                          const envs = state.envelopes.filter((e) => e.group === g.id)
                          return envs.length ? (
                            <SelectGroup key={g.id}>
                              <SelectLabel>{g.name}</SelectLabel>
                              {envs.map((e) => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                            </SelectGroup>
                          ) : null
                        })}
                      </SelectContent>
                    </Select>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="whitespace-nowrap font-semibold tabular-nums">−{fmt(x.amount)}</div>
                    <div className="text-xs text-muted-foreground">{x.source === 'mono' ? '💳' : x.source === 'receipt' ? '🧾' : '✍️'} {x.who}</div>
                  </div>
                  {!readOnly && (
                    <Button variant="ghost" size="icon" className="size-11 text-muted-foreground hover:text-destructive md:size-8" aria-label="Видалити запис" onClick={() => void b.deleteExpense(x.id)}>
                      <X className="size-4" />
                    </Button>
                  )}
                </div>
              )
            })}
          </div>
        ))}
        {hidden > 0 && (
          <Button variant="secondary" className="h-11 w-full rounded-xl md:h-9" onClick={() => setAll10(true)}>Показати ще {hidden}</Button>
        )}
      </CardContent>
    </Card>
  )
}
