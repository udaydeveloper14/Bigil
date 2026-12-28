import {
  BookOpen,
  Briefcase,
  Car,
  Coins,
  Coffee,
  Dumbbell,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  Music,
  Plane,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Tag,
  Utensils,
  Zap,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  utensils: Utensils,
  'shopping-basket': ShoppingBasket,
  car: Car,
  home: Home,
  zap: Zap,
  'shopping-bag': ShoppingBag,
  'heart-pulse': HeartPulse,
  'graduation-cap': GraduationCap,
  film: Film,
  tag: Tag,
  briefcase: Briefcase,
  gift: Gift,
  laptop: Laptop,
  coffee: Coffee,
  'book-open': BookOpen,
  plane: Plane,
  music: Music,
  dumbbell: Dumbbell,
  sparkles: Sparkles,
  coins: Coins,
};

export function CategoryIcon({
  name,
  className = 'w-4 h-4',
  color,
}: {
  name: string;
  className?: string;
  color?: string;
}) {
  const Icon = ICON_MAP[name] ?? Tag;
  return <Icon className={className} style={color ? { color } : undefined} strokeWidth={1.75} aria-hidden="true" />;
}
