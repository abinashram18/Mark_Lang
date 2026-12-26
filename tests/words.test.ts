import { describe, expect, it } from 'vitest'
import { pace } from '../src/ui/mascot/three/pace.ts'
import { lipsOn, speechPlan, type Plan } from '../src/ui/mascot/visemes.ts'

const sounds = (text: string, tag?: string) => speechPlan(text, tag).sounds.map((s) => s.viseme)

/** How open the mouth is in the middle of the sound at `index`. */
function openAt(plan: Plan, index: number) {
  const before = plan.sounds.slice(0, index).reduce((sum, s) => sum + s.units, 0)
  return lipsOn(plan, before + plan.sounds[index].units / 2, 200).open
}

describe('lips that follow how a word is said, not how it is spelt', () => {
  it('leaves silent English letters alone', () => {
    expect(sounds('fine', 'en-IN')).toEqual(['fv', 'a', 'i', 'tongue'])
    expect(sounds('know', 'en-IN')).toEqual(['tongue', 'o'])
    expect(sounds('rice', 'en-IN')).toEqual(['r', 'a', 'i', 'narrow'])
    expect(sounds('house', 'en-IN')).toEqual(['back', 'a', 'u', 'narrow'])
  })

  it('knows the common English words that spelling hides', () => {
    expect(sounds('you', 'en-IN')).toEqual(['narrow', 'u'])
    expect(sounds('how', 'en-IN')).toEqual(['back', 'a', 'u'])
    expect(sounds('the', 'en-IN')).toEqual(['tongue', 'a'])
  })

  it('reads German the German way', () => {
    expect(sounds('Wein', 'de-DE')).toEqual(['fv', 'a', 'i', 'tongue'])
    expect(sounds('sieben', 'de-DE')).toEqual(['narrow', 'i', 'mbp', 'a', 'tongue'])
  })

  it('drops the silent ends of French words', () => {
    expect(sounds('vais', 'fr-FR')).toEqual(['fv', 'e'])
    expect(sounds('beaucoup', 'fr-FR')).toEqual(['mbp', 'o', 'back', 'u'])
  })

  it('leaves out the vowels Hindi speakers leave out inside a word', () => {
    expect(sounds('सकता', 'hi-IN')).toEqual(['narrow', 'a', 'back', 'tongue', 'aa'])
    expect(sounds('नमस्ते', 'hi-IN')).toEqual(['tongue', 'a', 'mbp', 'a', 'narrow', 'tongue', 'e'])
  })

  it('does not round the lips for the half-said u at the end of a Tamil word', () => {
    expect(sounds('வீடு', 'ta-IN').at(-1)).not.toBe('u')
    expect(sounds('உடல்', 'ta-IN')[0]).toBe('u')
  })
})

describe('a mouth that moves through a sentence like a real one', () => {
  it('does not shut between words, only at a pause', () => {
    expect(sounds('मैं ठीक हूँ', 'hi-IN')).not.toContain('rest')
    expect(sounds('हाँ, ठीक', 'hi-IN')).toContain('rest')
  })

  it('says where each written word begins', () => {
    const plan = speechPlan('नमस्ते दोस्त', 'hi-IN')
    expect(plan.starts).toHaveLength(2)
    expect(plan.starts[0]).toBe(0)
    // The first word is the first seven sounds: n a m a s t e.
    expect(plan.starts[1]).toBeCloseTo(plan.sounds.slice(0, 7).reduce((sum, s) => sum + s.units, 0))
  })

  it('opens more on the first vowel of a word than on the next', () => {
    const plan = speechPlan('मकान', 'hi-IN') // म a क aa न
    const same = speechPlan('कमल', 'hi-IN') // क a म a ल
    expect(openAt(same, 1)).toBeGreaterThan(openAt(same, 3))
    expect(plan.sounds.length).toBeGreaterThan(3)
  })

  it('draws out the last vowel before a pause', () => {
    const plan = speechPlan('आ आ', 'hi-IN')
    expect(plan.sounds.at(-1)!.units).toBeGreaterThan(plan.sounds[0].units)
  })

  it('is drawn sixty times a second on a quick phone while talking', () => {
    expect(pace(5, 3, true).wait).toBeLessThanOrEqual(17)
  })
})
