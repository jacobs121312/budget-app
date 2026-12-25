import { useMemo, useState } from 'react'
import { Banknote, CreditCard, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { Budget } from '@/hooks/use-budget'
import type { Expense } from '@/lib/types'
import { EnvIcon } from './env-icon'
import { GROUPS, fmt, num } from '@/lib/budget'

/** Month's records grouped by day (Copilot-style), with search, filters and changing the envelope. */
export function ExpenseList({ b, expenses, month, onAdd, readOnly = false }: { b: Budget; expenses?: Expense[]; month?: React.ReactNode; onAdd?: () => void; readOnly?: boolean }) {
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
    <div className="space-y-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Пошук" placeholder="Знайти покупку" value={q} onChange={(e) => setQ(e.target.value)} className="h-11 rounded-full border-0 bg-secondary pl-10 text-base dark:bg-secondary" />
          </div>
          {month}
        </div>
        <ToggleGroup type="single" value={filter} onValueChange={(v) => setFilter(v || 'all')} spacing={1} className="flex-wrap justify-start [&>*]:h-11 [&>*]:rounded-full [&>*]:px-2.5 sm:[&>*]:px-3.5 [&>*]:text-[15px]">
          <ToggleGroupItem value="all">Усі</ToggleGroupItem>
          {state.people.map((p) => <ToggleGroupItem key={p} value={`who:${p}`}>{p}</ToggleGroupItem>)}
          <ToggleGroupItem value="card">Картка</ToggleGroupItem>
          <ToggleGroupItem value="cash">Готівка</ToggleGroupItem>
        </ToggleGroup>

        {!days.length && <p className="py-2 text-sm text-muted-foreground">{all.length ? 'Нічого не знайдено.' : readOnly ? 'Немає записів за цей місяць.' : 'Цього місяця ще немає покупок.'}{!all.length && !readOnly && onAdd && <Button variant="link" className="h-11 px-2 text-base" onClick={onAdd}>Записати першу</Button>}</p>}
        {shownDays.map(([day, list]) => (
          <div key={day}>
            <div className="mt-6 flex items-baseline justify-between text-[15px] text-muted-foreground">
              <span className="first-letter:uppercase">{day}</span><span className="tabular-nums">{fmt(list.reduce((s, x) => s + num(x.amount), 0))}</span>
            </div>
            {list.map((x) => {
              const env = state.envelopes.find((e) => e.id === x.env)
              return (
                <div key={x.id} className="flex items-center gap-3 py-2.5">
                  <EnvIcon e={env} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-base font-medium">{x.note || env?.name || 'Витрата'}</div>
                    {readOnly ? <div className="truncate text-sm text-muted-foreground">{env?.name || 'Видалена стаття'}</div> : (
                    <Select value={x.env} onValueChange={(v) => void b.moveExpense(x.id, v)}>
                      <SelectTrigger size="sm" className="relative h-7 border-0 bg-transparent px-0 text-sm after:absolute after:-inset-x-2 after:-inset-y-2 text-muted-foreground shadow-none dark:bg-transparent" aria-label="Стаття">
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
                    <div className="num whitespace-nowrap text-base font-semibold">{fmt(x.amount)}</div>
                    <div className="flex items-center justify-end gap-1 text-sm text-muted-foreground">{x.source === 'mono' ? <CreditCard className="size-3.5" aria-label="картка" /> : <Banknote className="size-3.5" aria-label="готівка" />} {x.who}</div>
                  </div>
                  {!readOnly && (
                    <Button variant="ghost" size="icon" className="-ml-2 -mr-3 size-11 text-muted-foreground hover:text-destructive" aria-label="Видалити запис" onClick={() => void b.deleteExpense(x.id)}>
                      <X className="size-4" />
                    </Button>
                  )}
                </div>
              )
            })}
          </div>
        ))}
        {hidden > 0 && (
          <Button variant="secondary" className="h-11 w-full rounded-full" onClick={() => setAll10(true)}>Показати ще {hidden}</Button>
        )}
    </div>
  )
}
