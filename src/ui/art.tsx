/**
 * One family of line icons for the whole app (Lucide). Each lesson is a place with its own
 * icon, the same in every language, because lesson 4 of level A0 is the tea shop everywhere.
 */
import {
  ArrowLeftRight, Baby, Banknote, BookOpen, Briefcase, Bus, Calendar, Camera, CarFront, CarTaxiFront, CircleDot,
  Clock, CloudSun, Coffee, Drama, Ear, Flame, Gamepad2, Gift, Globe, GraduationCap, Hand, Handshake, Headphones,
  Heart, Hotel, House, IdCard, LifeBuoy, Link, MessageSquare, MessagesSquare, Mic, NotebookPen, Phone,
  Presentation, Quote, Rocket, Scale, Search, Shirt, Siren, Smartphone, Sparkles, Stethoscope, Sunrise, Tag,
  Keyboard, Target, Ticket, Timer, TrainFront, Trophy, UserRound, Users, Utensils, Zap,
  Apple, Award, ChartColumn, Compass, Cpu, Droplets, Drum, Film, Gavel, GitFork, HandHelping, Headset, History, Hourglass,
  IndianRupee, KeyRound, Languages, Laptop, Lightbulb, MapPinned, Medal, MessageCircleWarning, MoonStar, Newspaper,
  PackageOpen, School, Signpost, Split, TabletSmartphone, Trees, type LucideIcon,
} from 'lucide-preact'

export const ART: Record<string, LucideIcon> = {
  // Lessons.
  wave: Hand, name: UserRound, money: Banknote, tea: Coffee, auto: CarFront, taxi: CarTaxiFront, station: TrainFront,
  family: Users, clock: Clock, tag: Tag, handshake: Handshake, sunrise: Sunrise, calendar: Calendar, rocket: Rocket,
  heart: Heart, telephone: Phone, plate: Utensils, weather: CloudSun, stethoscope: Stethoscope, sari: Shirt,
  house: House, briefcase: Briefcase, ticket: Ticket, hotel: Hotel, buoy: LifeBuoy, cricket: CircleDot, scale: Scale,
  teddy: Baby, wish: Sparkles, speech: MessageSquare, tie: Presentation, book: BookOpen,
  // B1.
  weekend: History, town: MapPinned, parcel: PackageOpen, complaint: MessageCircleWarning, key: KeyRound, sleep: MoonStar,
  compass: Compass, film: Film, helping: HandHelping, hourglass: Hourglass,
  // B2.
  award: Award, laptop: Laptop, tablet: TabletSmartphone, headset: Headset, rupee: IndianRupee, trees: Trees,
  water: Droplets, idea: Lightbulb, news: Newspaper, signpost: Signpost,
  // C1.
  college: School, chip: Cpu, drum: Drum, split: Split, medal: Medal, apple: Apple, chart: ChartColumn, fork: GitFork,
  languages: Languages, gavel: Gavel,
  // Everything else.
  search: Search, reply: MessagesSquare, sos: Siren, trophy: Trophy, mic: Mic, swap: ArrowLeftRight, theater: Drama,
  tongue: Quote, bus: Bus, mobile: Smartphone, idcard: IdCard, headphones: Headphones, ear: Ear, link: Link,
  memo: NotebookPen, camera: Camera, globe: Globe, fire: Flame, star: Zap, gradcap: GraduationCap, gift: Gift,
  game: Gamepad2, target: Target, timer: Timer, keyboard: Keyboard,
}

/** The icon of each lesson, in order within its level. */
const LESSONS: Record<string, string[]> = {
  a0: ['wave', 'name', 'money', 'tea', 'auto', 'station', 'family', 'clock', 'tag', 'handshake'],
  a1: ['sunrise', 'calendar', 'rocket', 'heart', 'telephone', 'plate', 'weather', 'stethoscope', 'sari', 'house'],
  a2: ['briefcase', 'ticket', 'hotel', 'buoy', 'cricket', 'scale', 'teddy', 'wish', 'speech', 'tie'],
  b1: ['weekend', 'town', 'parcel', 'complaint', 'key', 'sleep', 'compass', 'film', 'helping', 'hourglass'],
  b2: ['award', 'laptop', 'tablet', 'headset', 'rupee', 'trees', 'water', 'idea', 'news', 'signpost'],
  c1: ['college', 'chip', 'drum', 'split', 'medal', 'apple', 'chart', 'fork', 'languages', 'gavel'],
}

const parts = (id: string) => {
  const [lang, level, number] = id.split('-')
  return { lang, found: LESSONS[level]?.[Number(number) - 1] }
}

export function lessonArt(id: string): string {
  const { lang, found } = parts(id)
  const name = found ?? 'book'
  // Europe has taxis where India has autos.
  return name === 'auto' && (lang === 'de' || lang === 'fr') ? 'taxi' : name
}

/** A picture that only decorates: the words beside it say the same thing. */
export function Art({ name }: { name: string }) {
  const Drawing = ART[name]
  return Drawing ? <Drawing class="art" strokeWidth={1.7} aria-hidden="true" /> : null
}
