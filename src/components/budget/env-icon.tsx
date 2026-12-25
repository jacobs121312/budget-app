import {
  Baby, BookOpen, Bot, Car, CircleDollarSign, CreditCard, Dumbbell, FileText, Gift, HandHeart, HeartPulse, House, Lightbulb,
  PartyPopper, Pill, Plane, Receipt, Scissors, Shield, Shirt, ShoppingCart, Sparkles, Target, UtensilsCrossed, Wallet, Wifi,
  type LucideIcon,
} from 'lucide-react'
import type { Envelope, GroupId } from '@/lib/types'
import { cn } from '@/lib/utils'
import { groupFill } from './layout'

// One icon set instead of emoji: emoji look different on every phone and make the page look busy.
const BY_NAME: [RegExp, LucideIcon][] = [
  [/оренд|квартир|житл/i, House], [/комунал|світл|газ/i, Lightbulb], [/зв.?яз|інтернет|телефон/i, Wifi], [/агент|claude/i, Bot],
  [/алло|foxtrot|розстроч|кредит/i, CreditCard], [/їж|продукт|побут/i, ShoppingCart], [/транспорт|пальн|таксі/i, Car], [/аптек/i, Pill],
  [/лікар|здоров|обстеж|стомат/i, HeartPulse], [/одяг|взут/i, Shirt], [/подарун|непередбач/i, Gift], [/кишенькові/i, Wallet],
  [/стрижк|перукар/i, Scissors], [/манікюр|краса/i, Sparkles], [/кафе|розваг|ресторан/i, UtensilsCrossed], [/подушк/i, Shield],
  [/відпуст|подорож|велик/i, Plane], [/десятин/i, HandHeart], [/діт|дитин/i, Baby], [/спорт|зал/i, Dumbbell], [/навчан|курс/i, BookOpen],
]
const BY_GROUP: Record<GroupId, LucideIcon> = { fixed: FileText, debts: CreditCard, daily: Receipt, personal: PartyPopper, goals: Target }

export function iconFor(e: Pick<Envelope, 'name' | 'group'>): LucideIcon {
  return BY_NAME.find(([re]) => re.test(e.name || ''))?.[1] || BY_GROUP[e.group] || CircleDollarSign
}

/** A category's icon on the colour of its group, the same everywhere. */
export function EnvIcon({ e, className, size = 'md' }: { e?: Pick<Envelope, 'name' | 'group'> | null; className?: string; size?: 'sm' | 'md' }) {
  const Icon = e ? iconFor(e) : CircleDollarSign
  return (
    <span aria-hidden style={{ background: e ? groupFill[e.group] : 'var(--chart-4)' }} className={cn('flex shrink-0 items-center justify-center rounded-xl text-[#0b1b22]', size === 'sm' ? 'size-7 rounded-lg' : 'size-11', className)}>
      <Icon className={size === 'sm' ? 'size-4' : 'size-5'} />
    </span>
  )
}
