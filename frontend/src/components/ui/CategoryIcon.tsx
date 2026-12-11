import {
  Baby, Briefcase, Bus, Car, Coffee, Dog, Dumbbell, Film, Gamepad2, Gift, GraduationCap, HeartPulse, House,
  Landmark, Laptop, Music, PiggyBank, Plane, Receipt, Shirt, ShoppingCart, Smartphone, Tag, TrendingUp,
  Utensils, Wallet, Wrench, Zap, type LucideIcon,
} from 'lucide-react'
import { cn } from '@/utils/cn'

/** Ícones disponíveis para categorias (o backend guarda o nome em kebab-case). */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  utensils: Utensils,
  car: Car,
  home: House,
  'graduation-cap': GraduationCap,
  'heart-pulse': HeartPulse,
  'gamepad-2': Gamepad2,
  laptop: Laptop,
  tag: Tag,
  briefcase: Briefcase,
  'trending-up': TrendingUp,
  'shopping-cart': ShoppingCart,
  plane: Plane,
  gift: Gift,
  dog: Dog,
  shirt: Shirt,
  dumbbell: Dumbbell,
  zap: Zap,
  smartphone: Smartphone,
  'piggy-bank': PiggyBank,
  coffee: Coffee,
  baby: Baby,
  bus: Bus,
  film: Film,
  music: Music,
  wallet: Wallet,
  receipt: Receipt,
  landmark: Landmark,
  wrench: Wrench,
}

/** Paleta validada para daltonismo (ordem fixa) + neutro para "Outros". */
export const CATEGORY_COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263', '#71717a']

export function CategoryIcon({ icon, color, size = 'md' }: { icon: string; color: string; size?: 'sm' | 'md' }) {
  const Icon = CATEGORY_ICONS[icon] ?? Tag
  return (
    <span
      className={cn('flex shrink-0 items-center justify-center rounded-full', size === 'sm' ? 'size-7' : 'size-9')}
      style={{ backgroundColor: `${color}1f`, color }}
      aria-hidden
    >
      <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} />
    </span>
  )
}
