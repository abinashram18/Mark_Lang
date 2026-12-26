/**
 * Turns a written English, German or French word into the sounds it is said with, so the
 * buddy's lips do not mouth silent letters. It only has to be right about the lips.
 *
 * The result uses one letter per sound: a e i o u (short), A E I O U (long), consonants as
 * usual, plus T for "th" and S for "sh".
 */
export type Spelled = 'en' | 'de' | 'fr'

/** Words whose spelling says little about their sound. */
const WORDS: Record<Spelled, Record<string, string>> = {
  en: {
    a: 'a', the: 'Ta', to: 'tU', of: 'av', you: 'yU', your: 'yOr', are: 'Ar', is: 'iz', was: 'waz', i: 'ai', im: 'aim',
    my: 'mai', me: 'mI', he: 'hI', she: 'SI', we: 'wI', be: 'bI', do: 'dU', does: 'daz', what: 'wat', who: 'hU',
    how: 'hau', now: 'nau', know: 'nO', no: 'nO', go: 'gO', so: 'sO', one: 'wan', two: 'tU', there: 'Ter',
    their: 'Ter', they: 'TE', here: 'hIr', where: 'wer', have: 'hav', some: 'sam', come: 'kam', love: 'lav',
    good: 'gud', look: 'luk', very: 'veri', any: 'eni', many: 'meni', say: 'sE', said: 'sed', again: 'agen',
    please: 'plIz', sorry: 'sori', hello: 'halO', welcome: 'welkam', water: 'wOtar', people: 'pIpal',
    friend: 'frend', because: 'bikOz', could: 'kud', would: 'wud', should: 'Sud', from: 'fram', listen: 'lisan',
    talk: 'tOk', walk: 'wOk', work: 'wark', world: 'warld', word: 'ward', buy: 'bai', eight: 'Et', once: 'wans',
    only: 'Onli', sure: 'SOr',
  },
  de: {},
  fr: { et: 'E', est: 'e', je: 'Se', le: 'la', les: 'le', des: 'de', tu: 'tU', de: 'da', que: 'ka', un: 'a', une: 'Un', oui: 'wi' },
}

type Rule = [RegExp, string]

const RULES: Record<Spelled, Rule[]> = {
  en: [
    [/^kn/, 'n'], [/^wr/, 'r'], [/mb$/, 'm'],
    [/tch|ch|sh/g, 'S'], [/ph/g, 'f'], [/th/g, 'T'], [/ck/g, 'k'], [/qu/g, 'kw'], [/x/g, 'ks'], [/c(?=[eiy])/g, 's'],
    [/[ts]ion/g, 'San'], [/igh/g, '1'], [/([^aeiou])le$/, '$1al'],
    // "made", "bike": the silent e makes the vowel before it say its own name.
    // "1" (as in "time") and "2" (as in "house") hold a sound until the end, so that no later
    // spelling rule reads it a second time.
    [/(?<![aeiou])a([^aeiouwxyr])e([sd]?)$/, 'E$1$2'], [/(?<![aeiou])i([^aeiouwxyr])e([sd]?)$/, '1$1$2'], [/(?<![aeiou])o([^aeiouwxyr])e([sd]?)$/, 'O$1$2'], [/(?<![aeiou])u([^aeiouwxyr])e([sd]?)$/, 'yU$1$2'],
    [/ee|ea/g, 'I'], [/oo/g, 'U'], [/ow$/, 'O'], [/ou|ow/g, '2'], [/oa/g, 'O'], [/ai|ay/g, 'E'], [/au|aw/g, 'O'], [/ew|ue$/g, 'U'], [/ie$/, '1'], [/ey/g, 'I'], [/oy/g, 'oi'],
    [/([td])ed$/, '$1id'], [/([^aeiouAEIOU])ed$/, '$1d'],
    [/ar/g, 'Ar'], [/or/g, 'Or'], [/er|ir|ur/g, 'ar'],
    [/([^aeiouAEIOU])e$/, '$1'], [/y$/, 'i'],
    [/c/g, 'k'], [/j/g, 'S'], [/1/g, 'ai'], [/2/g, 'au'],
  ],
  de: [
    [/tsch|sch/g, 'S'], [/^sp/, 'Sp'], [/^st/, 'St'], [/([aou])ch/g, '$1k'], [/ch/g, 'y'], [/ck/g, 'k'], [/ph/g, 'f'], [/th/g, 't'], [/qu/g, 'kv'], [/ig$/, 'iy'],
    [/v/g, 'f'], [/w/g, 'v'], [/z/g, 'ts'], [/ß/g, 's'], [/j/g, 'y'],
    [/ei|ai/g, 'ai'], [/eu|äu/g, 'oi'], [/ie/g, 'I'],
    [/ah/g, 'A'], [/eh/g, 'E'], [/oh/g, 'O'], [/uh/g, 'U'], [/ih/g, 'I'], [/äh/g, 'E'], [/öh/g, 'O'], [/üh/g, 'U'], [/aa/g, 'A'], [/ee/g, 'E'], [/oo/g, 'O'],
    [/ä/g, 'e'], [/ö/g, 'O'], [/ü/g, 'U'],
    [/en$/, 'an'], [/er$/, 'a'], [/e$/, 'a'],
  ],
  fr: [
    [/eau|au/g, 'O'], [/o[uûù]/g, 'U'], [/oi/g, 'wa'], [/(ain|ein|in|im)(?![aeiouyéèênm])/g, 'e'], [/(an|am|en|em)(?![aeiouyéèênm])/g, 'A'], [/(on|om)(?![aeiouyéèênm])/g, 'O'],
    [/ai|ei/g, 'e'], [/eu|œu/g, 'O'], [/ç/g, 's'], [/ch/g, 'S'], [/gn/g, 'ny'], [/qu/g, 'k'], [/ph/g, 'f'], [/th/g, 't'], [/h/g, ''],
    [/(.)(er|ez)$/, '$1E'], [/(..)es$/, '$1'], [/(.)[stdpxz]$/, '$1'], [/(..)e$/, '$1'],
    [/j/g, 'S'], [/g(?=[eiyéè])/g, 'S'], [/c(?=[eiyéè])/g, 's'], [/c/g, 'k'],
    [/é|è|ê/g, 'E'], [/u/g, 'U'],
  ],
}

export function respell(word: string, lang: Spelled): string {
  const written = word.normalize('NFC').toLowerCase().replace(/['’]/g, '')
  const known = WORDS[lang][written]
  if (known) return known
  return RULES[lang].reduce((sound, [from, to]) => sound.replace(from, to), written)
}
