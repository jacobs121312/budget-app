import { useState } from 'react'
import { ExternalLink, Plus, SlidersHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import type { Budget } from '@/hooks/use-budget'
import { fmt, goalProgress, num, spentBy } from '@/lib/budget'
import { goTo } from '@/lib/nav'
import type { Envelope } from '@/lib/types'
import { useMedia } from '@/lib/use-media'
import { iconFor } from './env-icon'
import { groupFill } from './layout'
import { goalText } from './plan-view'

const INK = '#0b1b22'

/** Everything about one envelope in one place: what is left, the last purchases, the limit. */
export function EnvelopeSheet({ b, id, daysLeft, onClose, onAdd, onCover }: { b: Budget; id: string | null; daysLeft: number; onClose: () => void; onAdd: (id: string) => void; onCover: (e: Envelope) => void }) {
  const wide = useMedia('(min-width: 768px)')
  const e = b.state.envelopes.find((x) => x.id === id)
  if (!e) return null
  const body = <Body key={e.id} b={b} e={e} daysLeft={daysLeft} onClose={onClose} onAdd={onAdd} onCover={onCover} T={wide ? DialogTitle : DrawerTitle} D={wide ? DialogDescription : DrawerDescription} />
  return wide ? (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-md">{body}</DialogContent>
    </Dialog>
  ) : (
    <Drawer open onOpenChange={(v) => !v && onClose()}>
      <DrawerContent className="overflow-hidden">{body}</DrawerContent>
    </Drawer>
  )
}

function Body({ b, e, daysLeft, onClose, onAdd, onCover, T, D }: { b: Budget; e: Envelope; daysLeft: number; onClose: () => void; onAdd: (id: string) => void; onCover: (e: Envelope) => void; T: typeof DialogTitle; D: typeof DialogDescription }) {
  const { state, c } = b
  const spentAll = spentBy(state)
  const plan = c.plan[e.id] || 0, spent = spentAll[e.id] || 0, left = plan - spent
  const alloc = Math.round(c.alloc[e.id] || 0)
  const [limit, setLimit] = useState(String(alloc))
  const goal = e.group === 'goals' ? goalProgress(state, e, c, spentAll) : null
  const flexible = e.group === 'daily' || e.group === 'personal'
  const last = state.expenses.filter((x) => x.env === e.id).sort((a, d) => (a.date < d.date ? 1 : -1)).slice(0, 4)
  const Icon = iconFor(e)
  const changed = e.type !== 'rest' && num(limit) > 0 && Math.round(num(limit)) !== alloc

  const head = goal
    ? { big: fmt(goal.saved), note: goalText(goal) || `цього місяця відкладено ${fmt(spent)} з ${fmt(plan)}` }
    : flexible
      ? { big: fmt(Math.abs(left)), note: left < 0 ? `перевитрата: пішло ${fmt(spent)} з ${fmt(plan)}` : daysLeft && left > 0 ? `лишилось, це ${fmt(left / daysLeft)} на день до кінця місяця` : `лишилось з ${fmt(plan)}` }
      : { big: fmt(plan), note: left <= 0.5 ? 'сплачено' : `до сплати ${fmt(left)}${e.payDay || e.debt?.day ? `, ${e.payDay || e.debt?.day} числа` : ''}` }

  const save = (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!changed) return
    b.update((d) => { const x = d.envelopes.find((y) => y.id === e.id); if (x) { x.type = 'uah'; x.value = Math.round(num(limit)) } })
    toast.success(`${e.name}: тепер ${fmt(Math.round(num(limit)))} на місяць`)
  }

  // Bills are paid and savings put aside in one tap; an overspent envelope is covered from another.
  const quick = !flexible && left > 0.5
    ? { text: goal ? `Відкласти ${fmt(left)}` : `Сплачено ${fmt(left)}`, run: () => { void b.addExpense(e.id, left, goal ? 'відкладено' : 'оплата'); onClose() } }
    : flexible && left < -0.5 ? { text: `Перекрити ${fmt(-left)}`, run: () => { onClose(); onCover(e) } } : null

  return (
    <>
      <div className="px-5 pb-6 pt-5" style={{ background: groupFill[e.group], color: INK }}>
        <T className="flex items-center gap-2 pr-8 text-base font-semibold" style={{ color: INK }}><Icon className="size-5 shrink-0" /> <span className="truncate">{e.name}</span></T>
        <div className="num mt-4 text-5xl font-semibold leading-none">{head.big}</div>
        <D className="mt-2 text-[15px] font-medium" style={{ color: INK }}>{head.note}</D>
      </div>
      <div className="space-y-5 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5">
        {last.length > 0 && (
          <ul className="space-y-3">
            {last.map((x) => (
              <li key={x.id} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate">{x.note || 'Без опису'} <span className="text-sm text-muted-foreground">{new Date(x.date).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })}</span></span>
                <span className="num font-semibold">{fmt(x.amount)}</span>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={save} className="flex items-center gap-3">
          <label htmlFor="env-limit" className="flex-1 text-[15px]">На місяць, грн</label>
          {e.type === 'rest'
            ? <span className="num text-right font-semibold">{fmt(alloc)} <span className="block text-sm font-normal text-muted-foreground">усе, що лишилось</span></span>
            : <Input id="env-limit" inputMode="decimal" value={limit} onChange={(ev) => setLimit(ev.target.value.replace(/[^\d.,]/g, '').replace(',', '.'))} className="num h-11 w-28 text-right text-base font-semibold" />}
          {changed && <Button type="submit" className="h-11">Зберегти</Button>}
        </form>
        <div className="grid gap-2">
          {quick && <Button size="lg" className="h-12 rounded-2xl text-base" onClick={quick.run}>{quick.text}</Button>}
          <Button size="lg" variant={quick ? 'secondary' : 'default'} className="h-12 rounded-2xl text-base" onClick={() => { onClose(); onAdd(e.id) }}><Plus /> Записати витрату</Button>
          <div className="flex gap-2">
            <Button variant="secondary" className="h-11 flex-1 rounded-2xl" onClick={() => { onClose(); goTo(b.setTab, 'plan', `plan-${e.group}`) }}><SlidersHorizontal /> Усі налаштування</Button>
            {e.jar && <Button asChild variant="secondary" className="h-11 flex-1 rounded-2xl"><a href={e.jar} target="_blank" rel="noopener noreferrer">Банка <ExternalLink /></a></Button>}
          </div>
        </div>
      </div>
    </>
  )
}
