import type { CurrencyCode } from "@/lib/locale";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Baby,
  Banknote,
  Bed,
  Beer,
  Bike,
  BookOpen,
  Briefcase,
  Bug,
  Bus,
  Calendar,
  Car,
  ChartColumn,
  ChartPie,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  CircleDot,
  CircleMinus,
  Coffee,
  CreditCard,
  createLucideIcon,
  Download,
  DollarSign,
  Droplet,
  Dumbbell,
  Ellipsis,
  FileText,
  Loader,
  CircleHelp,
  Euro,
  Film,
  Fuel,
  Gamepad2,
  Gauge,
  Gift,
  Globe,
  GraduationCap,
  HandCoins,
  Heart,
  House,
  Info,
  JapaneseYen,
  Landmark,
  Laptop,
  Lightbulb,
  Mail,
  Moon,
  History,
  type LucideIcon,
  Mic,
  Minus,
  Music,
  PawPrint,
  Pencil,
  PiggyBank,
  PoundSterling,
  Pill,
  Plane,
  Plus,
  Receipt,
  Repeat,
  Scissors,
  Search,
  Settings,
  Shield,
  Umbrella,
  ChartLine,
  SlidersHorizontal,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sprout,
  Sun,
  Ticket,
  TrainFront,
  Trash2,
  TriangleAlert,
  Tv,
  Upload,
  User,
  Utensils,
  Wallet,
  Wifi,
  Wrench,
  X,
  Zap,
  Pause,
  Tag,
} from "lucide-react";

const GEAR =
  "M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915";

/**
 * The selected bottom-nav tab's icons (R80, the nav boards and MX7): Lucide's own chart-pie, gauge
 * and settings shapes, filled. Expenses fills only the pie slice; the gauge's needle and the gear's
 * hole are cut out in the tab's tint.
 */
const PieFilled = createLucideIcon("pie-filled", [
  ["path", { d: "M21.21 15.89A10 10 0 1 1 8 2.83", key: "arc" }],
  ["path", { d: "M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z", fill: "currentColor", key: "slice" }],
]);
const GaugeFilled = createLucideIcon("gauge-filled", [
  ["path", { d: "M3.34 19a10 10 0 1 1 17.32 0z", fill: "currentColor", key: "dial" }],
  ["path", { d: "m12 14 4-4", strokeWidth: 2, className: "stroke-accent-tint", key: "needle" }],
  ["circle", { cx: "12", cy: "14", r: "1.2", stroke: "none", className: "fill-accent-tint", key: "hub" }],
]);
// The toast's check (TS2): drawn left to right so it can draw itself in (check-draw); Lucide's runs the other way.
const CheckDrawn = createLucideIcon("check-drawn", [["path", { d: "M4 12l5 5L20 6", className: "check-draw", key: "tick" }]]);
const SettingsFilled = createLucideIcon("settings-filled", [
  ["path", { d: GEAR, fill: "currentColor", key: "gear" }],
  ["circle", { cx: "12", cy: "12", r: "3", className: "fill-accent-tint stroke-accent-tint", key: "hole" }],
]);

/**
 * The app's one icon set: Lucide (lucide.dev), drawn with currentColor. Names are
 * ours and stable, because categories save their icon by name; add new ones here.
 */
const icons = {
  // Controls
  plus: Plus,
  minus: Minus,
  close: X,
  check: Check,
  "check-drawn": CheckDrawn,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
  "chevron-down": ChevronDown,
  "arrow-up": ArrowUp,
  "arrow-down": ArrowDown,
  search: Search,
  edit: Pencil,
  trash: Trash2,
  alert: TriangleAlert,
  info: Info,
  more: Ellipsis,
  /** Move money (D2o): two arrows, either way. */
  move: ArrowLeftRight,
  /** Remove from budget (D2o): a minus in a circle. */
  remove: CircleMinus,
  upload: Upload,
  download: Download,
  settings: Settings,
  "pie-filled": PieFilled,
  "gauge-filled": GaugeFilled,
  "settings-filled": SettingsFilled,
  mic: Mic,
  bug: Bug,
  idea: Lightbulb,
  history: History,
  file: FileText,
  question: CircleHelp,
  loader: Loader,
  // Screens
  home: House,
  calendar: Calendar,
  wallet: Wallet,
  "credit-card": CreditCard,
  pause: Pause,
  tag: Tag,
  pound: PoundSterling,
  euro: Euro,
  dollar: DollarSign,
  yen: JapaneseYen,
  chart: ChartColumn,
  pie: ChartPie,
  gauge: Gauge,
  repeat: Repeat,
  savings: PiggyBank,
  bank: Landmark,
  globe: Globe,
  /** Settings (I1): Home time zone, Appearance's Dark (I8), Light, Account, Email (I3), Home currency (A2). */
  clock: Clock,
  moon: Moon,
  sun: Sun,
  user: User,
  mail: Mail,
  coins: Coins,
  shield: Shield,
  umbrella: Umbrella,
  "chart-line": ChartLine,
  sliders: SlidersHorizontal,
  // Categories
  cart: ShoppingCart,
  utensils: Utensils,
  coffee: Coffee,
  beer: Beer,
  bus: Bus,
  train: TrainFront,
  car: Car,
  fuel: Fuel,
  bike: Bike,
  plane: Plane,
  bed: Bed,
  banknote: Banknote,
  target: CircleDot,
  heart: Heart,
  dumbbell: Dumbbell,
  pill: Pill,
  scissors: Scissors,
  gift: Gift,
  phone: Smartphone,
  wifi: Wifi,
  zap: Zap,
  water: Droplet,
  tv: Tv,
  film: Film,
  music: Music,
  gamepad: Gamepad2,
  ticket: Ticket,
  book: BookOpen,
  graduation: GraduationCap,
  briefcase: Briefcase,
  laptop: Laptop,
  shirt: Shirt,
  bag: ShoppingBag,
  baby: Baby,
  paw: PawPrint,
  sprout: Sprout,
  wrench: Wrench,
  receipt: Receipt,
  "hand-coins": HandCoins,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;
export const iconNames = Object.keys(icons) as IconName[];

/**
 * The icon for "money in" rows (Income, Left over: D8): the user's own currency sign, never a
 * hard-coded £. GBP, EUR, USD and JPY get their sign; NT$ and the naira the wallet, as Lucide has
 * no NT$ or naira sign (a bare $ would read as US dollars).
 */
const CURRENCY_ICONS: Record<CurrencyCode, IconName> = { GBP: "pound", EUR: "euro", USD: "dollar", TWD: "wallet", JPY: "yen", NGN: "wallet" };

export function currencyIcon(currency: CurrencyCode): IconName {
  return CURRENCY_ICONS[currency];
}

// setting: 22, I1's row icons (brand ink, no circle). empty: 26, only in an empty state's 56 circle (D11, D12). page: 36, in the 72 circle of an empty page (H1-1). 2xs: 10, the plane on a trip day (B4).
const sizes = { "2xs": "size-2.5", xs: "size-3.5", sm: "size-4", md: "size-5", setting: "size-5.5", lg: "size-6", logo: "size-8", xl: "size-7", empty: "size-6.5", page: "size-9" } as const;

export function Icon({ name, size = "md" }: { name: IconName; size?: keyof typeof sizes }) {
  const Glyph = icons[name];
  // The ⋯ dots get a heavier stroke so they read as dots, not specks; the toast's check is 2.5 (TS2).
  return <Glyph aria-hidden="true" focusable="false" strokeWidth={name === "more" ? 3 : name === "check-drawn" ? 2.5 : 1.75} className={`shrink-0 ${sizes[size]}`} />;
}
