/**
 * The 3D pictures. Each lesson is a place with its own picture and colour; the pictures are the
 * same in every language, because lesson 4 of level A0 is the tea shop everywhere.
 */
const files = import.meta.glob<string>('./art/*.webp', { eager: true, query: '?url', import: 'default' })

export const ART: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.slice('./art/'.length, -'.webp'.length), url]),
)

/** Picture and colour (a hue from 0 to 360) of each lesson, in order within its level. */
const LESSONS: Record<string, [string, number][]> = {
  a0: [['wave', 255], ['name', 265], ['money', 155], ['tea', 150], ['auto', 165], ['station', 225], ['family', 18], ['clock', 340], ['tag', 200], ['handshake', 345]],
  a1: [['sunrise', 18], ['calendar', 235], ['rocket', 255], ['heart', 350], ['telephone', 335], ['plate', 270], ['weather', 205], ['stethoscope', 215], ['sari', 290], ['house', 12]],
  a2: [['briefcase', 20], ['ticket', 180], ['hotel', 355], ['buoy', 5], ['cricket', 130], ['scale', 230], ['teddy', 28], ['wish', 250], ['speech', 280], ['tie', 220]],
}

const parts = (id: string) => {
  const [lang, level, number] = id.split('-')
  return { lang, found: LESSONS[level]?.[Number(number) - 1] }
}

export function lessonArt(id: string): string {
  const { lang, found } = parts(id)
  const name = found?.[0] ?? 'book'
  // Europe has taxis where India has autos.
  return name === 'auto' && (lang === 'de' || lang === 'fr') ? 'taxi' : name
}

export const lessonHue = (id: string) => parts(id).found?.[1] ?? 245

/** A picture that only decorates: the words beside it say the same thing. */
export function Art({ name }: { name: string }) {
  return <img class="art" src={ART[name]} alt="" aria-hidden="true" draggable={false} />
}
