import { useEffect, useState } from 'react'
import { ListChecks, PiggyBank, Plus, Receipt, Waves } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ConnectBanner, SyncButton, ThemeButton } from '@/components/budget/header-tools'
import { Footer } from '@/components/budget/footer'
import { HomeView } from '@/components/budget/home-view'
import { JarsView } from '@/components/budget/jars-view'
import { PlanView } from '@/components/budget/plan-view'
import { QuickAdd } from '@/components/budget/quick-add'
import { TrackView } from '@/components/budget/track-view'
import { useBudget } from '@/hooks/use-budget'
import { monthLabel } from '@/lib/budget'
import type { BudgetState } from '@/lib/types'
import { cn } from '@/lib/utils'

const TABS: { id: BudgetState['tab']; label: string; icon: typeof Waves }[] = [
  { id: 'home', label: 'Потік', icon: Waves },
  { id: 'track', label: 'Витрати', icon: Receipt },
  { id: 'jars', label: 'Банки', icon: PiggyBank },
  { id: 'plan', label: 'План', icon: ListChecks },
]

export default function App() {
  const b = useBudget()
  // Quick add: closed, open, or open with an envelope already picked.
  const [adding, setAdding] = useState<{ env?: string } | null>(null)
  const [connecting, setConnecting] = useState(false)
  const setTab = (t: string) => { b.setTab(t as BudgetState['tab']); window.scrollTo({ top: 0 }) }
  const tab = TABS.find((t) => t.id === b.state.tab) || TABS[0]

  // Keyboard: N or + — new expense; 1–4 — tabs. Ignored while typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target instanceof Element ? e.target : null
      if (e.metaKey || e.ctrlKey || e.altKey || el?.closest('input, textarea, select, [contenteditable], [role=dialog]')) return
      if (e.key === 'n' || e.key === 'т' || e.key === '+') { e.preventDefault(); setAdding({}) }
      const i = Number(e.key) - 1
      if (TABS[i]) { b.setTab(TABS[i].id); window.scrollTo({ top: 0 }) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [b])

  return (
    <TooltipProvider delayDuration={300}>
      <Tabs value={b.state.tab} onValueChange={setTab} className="min-h-svh gap-0">
        <header className="mx-auto flex h-16 w-full max-w-[1320px] items-center justify-between gap-3 px-4 sm:px-6 lg:h-20 lg:px-10">
          <span className="text-[17px] font-semibold lg:w-56">{monthLabel(b.state.month)}</span>
          <nav aria-label="Розділи" className="hidden gap-1 md:flex">
            {TABS.map((t, i) => (
              <button key={t.id} onClick={() => setTab(t.id)} title={`Клавіша ${i + 1}`} aria-current={b.state.tab === t.id ? 'page' : undefined}
                className={cn('h-10 rounded-full px-5 text-[15px] font-medium transition-colors', b.state.tab === t.id ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground')}>
                {t.label}
              </button>
            ))}
          </nav>
          <div className="flex items-center justify-end gap-1 lg:w-56">
            <SyncButton b={b} onConnect={() => setConnecting(true)} />
            <ThemeButton />
            <Button className="ml-1 hidden h-10 rounded-full px-4 md:inline-flex" title="Клавіша N" onClick={() => setAdding({})}><Plus /> Витрата</Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] px-4 pt-1 sm:px-6 lg:px-10">
          <ConnectBanner b={b} onConnect={() => setConnecting(true)} />
          {b.state.tab !== 'home' && <h1 className="mb-4 text-3xl font-semibold tracking-tight lg:mb-6 lg:text-4xl">{tab.label}</h1>}
          <TabsContent value="home"><HomeView b={b} onAdd={(env) => setAdding({ env })} /></TabsContent>
          <TabsContent value="plan"><PlanView b={b} /></TabsContent>
          <TabsContent value="track"><TrackView b={b} onAdd={() => setAdding({})} /></TabsContent>
          <TabsContent value="jars"><JarsView b={b} /></TabsContent>
          <Footer b={b} open={connecting} setOpen={setConnecting} />
        </main>

        {/* Phones: bottom navigation with the add button in the middle. */}
        <nav aria-label="Розділи" className="fixed inset-x-0 bottom-0 z-30 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
          <div className="mx-auto grid h-[4.5rem] max-w-md grid-cols-5 items-center px-2">
            {TABS.slice(0, 2).map((t) => <NavItem key={t.id} {...t} active={b.state.tab === t.id} onClick={() => setTab(t.id)} />)}
            <button onClick={() => setAdding({})} aria-label="Додати витрату"
              className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95">
              <Plus className="size-7" />
            </button>
            {TABS.slice(2).map((t) => <NavItem key={t.id} {...t} active={b.state.tab === t.id} onClick={() => setTab(t.id)} />)}
          </div>
        </nav>

        <QuickAdd b={b} open={!!adding} envId={adding?.env} onOpenChange={(v) => setAdding(v ? {} : null)} />
        <Toaster position="top-center" />
      </Tabs>
    </TooltipProvider>
  )
}

function NavItem({ label, icon: Icon, active, onClick }: { label: string; icon: typeof Waves; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-current={active ? 'page' : undefined} className={cn('flex h-full flex-col items-center justify-center gap-1 text-[13px] transition-colors', active ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
      <Icon className="size-6" strokeWidth={active ? 2.25 : 1.75} />
      {label}
    </button>
  )
}
