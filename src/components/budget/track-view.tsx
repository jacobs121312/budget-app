import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Budget } from '@/hooks/use-budget'
import { fmt, monthKey, monthLabel, spentBy } from '@/lib/budget'
import type { Expense } from '@/lib/types'
import { ExpenseList } from './expense-list'

/** The stream of purchases, and the months before. What is left per envelope lives in the flow. */
export function TrackView({ b, onAdd }: { b: Budget; onAdd: () => void }) {
  const { state, c, loadArchive } = b
  // A closed month picked in the list: its expenses come from the archive.
  const [past, setPast] = useState<string | null>(null)
  const [pastList, setPastList] = useState<Expense[] | null>(null)
  useEffect(() => {
    if (!past) return
    let live = true
    setPastList(null)
    void loadArchive(past).then((x) => { if (live) setPastList(x) })
    return () => { live = false }
  }, [past, loadArchive])

  const spent = spentBy(state)
  const spending = state.envelopes.filter((e) => e.group !== 'goals')
  const total = spending.reduce((s, e) => s + (spent[e.id] || 0), 0)
  const plan = spending.reduce((s, e) => s + (c.plan[e.id] || 0), 0)
  const over = state.month < monthKey(new Date())
  const closeMonth = () => {
    if (window.confirm(`Закрити ${monthLabel(state.month)}? Підсумок збережеться в історії, а список витрат очиститься.`)) void b.closeMonth()
  }

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-16">
      <div className="min-w-0">
        {over && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-primary px-4 py-3 text-primary-foreground">
            <span className="font-medium">{monthLabel(state.month)} вже минув</span>
            <Button variant="secondary" className="h-11 rounded-full" onClick={closeMonth}>Закрити місяць</Button>
          </div>
        )}
        <p className="mb-5 text-[17px]"><span className="num text-2xl font-semibold">{fmt(total)}</span> <span className="text-muted-foreground">пішло з <span className="num">{fmt(plan)}</span></span></p>
        <ExpenseList b={b} onAdd={onAdd} expenses={past ? pastList ?? [] : undefined} readOnly={!!past}
          month={(
            <select aria-label="Місяць" value={past || ''} onChange={(ev) => setPast(ev.target.value || null)} className="h-11 rounded-full bg-secondary px-4 text-[15px] font-medium">
              <option value="">{monthLabel(state.month)}</option>
              {[...state.history].reverse().map((h) => <option key={h.month} value={h.month}>{monthLabel(h.month)}</option>)}
            </select>
          )} />
      </div>

      <aside id="track-history" className="mt-12 lg:mt-0">
        <h2 className="text-xl font-semibold">Минулі місяці</h2>
        {!state.history.length && <p className="mt-2 text-[15px] text-muted-foreground">Тут з’являться підсумки закритих місяців.</p>}
        <ul className="mt-4 space-y-5">
          {[...state.history].reverse().map((h) => (
            <li key={h.month}>
              <div className="flex justify-between gap-3 font-medium"><span>{monthLabel(h.month)}</span><span className="num">{fmt(h.spent)}</span></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${Math.min(100, (h.spent / Math.max(1, h.plan)) * 100)}%`, background: h.spent > h.plan ? 'var(--destructive)' : 'var(--g-goals)' }} /></div>
              <div className="mt-1.5 text-sm text-muted-foreground">{h.spent > h.plan ? `понад план ${fmt(h.spent - h.plan)}` : `зекономили ${fmt(h.plan - h.spent)}`}, відклали {fmt(h.saved)}</div>
            </li>
          ))}
        </ul>
        {!over && <Button variant="secondary" className="mt-6 h-11 rounded-full" onClick={closeMonth}>Закрити місяць раніше</Button>}
      </aside>
    </div>
  )
}
