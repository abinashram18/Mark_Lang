/**
 * The 3D pictures. Each lesson is a place with its own picture, the same in every language,
 * because lesson 4 of level A0 is the tea shop everywhere. Colours come from the theme.
 */
const files = import.meta.glob<string>('./art/*.webp', { eager: true, query: '?url', import: 'default' })

export const ART: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.slice('./art/'.length, -'.webp'.length), url]),
)

/** The picture of each lesson, in order within its level. */
const LESSONS: Record<string, string[]> = {
  a0: ['wave', 'name', 'money', 'tea', 'auto', 'station', 'family', 'clock', 'tag', 'handshake'],
  a1: ['sunrise', 'calendar', 'rocket', 'heart', 'telephone', 'plate', 'weather', 'stethoscope', 'sari', 'house'],
  a2: ['briefcase', 'ticket', 'hotel', 'buoy', 'cricket', 'scale', 'teddy', 'wish', 'speech', 'tie'],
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
  return <img class="art" src={ART[name]} alt="" aria-hidden="true" draggable={false} />
}
