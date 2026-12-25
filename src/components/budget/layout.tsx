import type { GroupId } from '@/lib/types'
import { cn } from '@/lib/utils'

/**
 * Phones: one column (side cards, then main; a card can move itself with `order-last`).
 * Wide screens: a side column next to the main area.
 */
export function Columns({ side, main, stickySide = false, sideRight = false }: { side: React.ReactNode; main: React.ReactNode; stickySide?: boolean; sideRight?: boolean }) {
  return (
    <div className={cn('flex flex-col gap-4 lg:grid lg:items-start lg:gap-5', sideRight ? 'lg:grid-cols-[minmax(0,1fr)_400px]' : 'lg:grid-cols-[380px_minmax(0,1fr)]')}>
      <div className={cn('contents lg:flex lg:flex-col lg:gap-4', stickySide && 'lg:sticky lg:top-24', sideRight && 'lg:order-last')}>{side}</div>
      <div className="contents lg:block lg:min-w-0">{main}</div>
    </div>
  )
}

/** Short group names, for blocks on phones. */
export const groupShort: Record<GroupId, string> = { fixed: 'Обов’язкове', debts: 'Розстрочки', daily: 'Щоденне', personal: 'Особисте', goals: 'Накопичення' }

export const groupBar: Record<GroupId, string> = {
  fixed: '[&>[data-slot=progress-indicator]]:bg-[var(--g-fixed)]',
  debts: '[&>[data-slot=progress-indicator]]:bg-[var(--g-debts)]',
  daily: '[&>[data-slot=progress-indicator]]:bg-[var(--g-daily)]',
  personal: '[&>[data-slot=progress-indicator]]:bg-[var(--g-personal)]',
  goals: '[&>[data-slot=progress-indicator]]:bg-[var(--g-goals)]',
}

/** One colour per destination, the same on every screen. */
export const groupFill: Record<GroupId, string> = {
  fixed: 'var(--g-fixed)',
  debts: 'var(--g-debts)',
  daily: 'var(--g-daily)',
  personal: 'var(--g-personal)',
  goals: 'var(--g-goals)',
}
