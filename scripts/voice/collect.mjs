/**
 * Lists every sentence the app can speak in each language, with the name of its sound file.
 * Run: node scripts/voice/collect.mjs > sentences.json
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { HELLO } from '../../src/audio/hello.ts'
import { voiceKey } from '../../src/audio/voiceKey.ts'

const root = new URL('../../content/', import.meta.url).pathname
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const LANGS = ['hi', 'en', 'ta', 'ml', 'te', 'kn', 'de', 'fr']

/** Every "native" sentence anywhere inside a content file. */
function natives(value, found) {
  if (Array.isArray(value)) for (const item of value) natives(item, found)
  else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (key === 'native' && typeof item === 'string') found.push(item)
      else natives(item, found)
    }
  }
}

function files(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(folder, entry.name)) : [join(folder, entry.name)],
  )
}

export function sentences(lang) {
  const found = [HELLO[lang]]
  // Files explained in Tamil or English hold no sentences of the language itself.
  for (const path of files(join(root, lang))) if (!/\.(ta|en)\.json$/.test(path)) natives(read(path), found)

  const script = join(root, lang, 'script.json')
  if (existsSync(script)) for (const group of read(script).groups) for (const letter of group.letters) found.push(letter.say ?? letter.char)

  const exam = join(root, lang, 'exam.json')
  if (existsSync(exam)) {
    for (const part of read(exam).parts) found.push(...part.prompts.map((p) => p.q), part.model)
  }

  // The swap-a-word sentences are built on the screen, so build the same ones here.
  const swap = join(root, lang, 'swap.json')
  if (existsSync(swap)) {
    const { patterns, words } = read(swap)
    for (const pattern of Object.values(patterns)) {
      for (const word of Object.values(words)) found.push(pattern.native.replace('{x}', word.native))
    }
  }

  const byKey = new Map()
  for (const text of found) {
    // A blank to be filled with the learner's own words cannot be recorded.
    if (typeof text === 'string' && text.trim() && !text.includes('{')) byKey.set(voiceKey(text), text)
  }
  return [...byKey].map(([key, text]) => ({ key, text }))
}

if (process.argv[1]?.endsWith('collect.mjs')) {
  process.stdout.write(JSON.stringify(Object.fromEntries(LANGS.map((lang) => [lang, sentences(lang)]))))
}
