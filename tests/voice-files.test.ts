// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import voices from '../src/audio/voices.json'

const root = new URL('../public/voice/', import.meta.url).pathname

describe.each(Object.keys(voices))('the sound files for %s', (lang) => {
  const list = () => JSON.parse(readFileSync(`${root}${lang}.json`, 'utf8')) as { version: number; bytes: number; keys: string[] }

  it('has one file for every name in its list, and no others', () => {
    expect(existsSync(`${root}${lang}.json`)).toBe(true)
    const files = readdirSync(`${root}${lang}`).sort()
    expect(files).toEqual(list().keys.map((key) => `${key}.m4a`).sort())
  })

  it('says how big it is, and no file is empty', () => {
    const sizes = list().keys.map((key) => statSync(`${root}${lang}/${key}.m4a`).size)
    expect(list().bytes).toBe(sizes.reduce((sum, size) => sum + size, 0))
    expect(Math.min(...sizes)).toBeGreaterThan(1000)
  })

  it('carries the version written for its voice', () => {
    expect(list().version).toBe(voices[lang as keyof typeof voices].version)
  })
})
