import { describe, expect, it } from 'vitest'
import { applyCheck } from '../src/content/applyCheck.ts'
import { validateContent } from '../src/content/validate.ts'
import { fixtureFiles } from './helpers.ts'

const report = (items: unknown[], extra: Record<string, unknown> = {}) =>
  JSON.stringify({ app: 'mozhi-check', version: 1, lang: 'hi', base: 'ta', voiceConsent: true, items, ...extra })
const audio = { type: 'audio/webm;codecs=opus', data: Buffer.from('voice').toString('base64') }
const target = (files: Record<string, any>, i: number) => files['hi/a0/l01.json'].lines[i]
const explained = (files: Record<string, any>, i: number) => files['hi/a0/l01.ta.json'].lines[i]

describe('importing a checker file', () => {
  it('marks only the approved parts as verified and reports the rest', () => {
    const files = fixtureFiles(1)
    const result = applyCheck(
      files,
      report([
        { id: 'hi-a0-01-01', sentence: 'ok', explanation: 'ok' },
        { id: 'hi-a0-01-02', sentence: 'wrong', explanation: 'ok', note: 'say it shorter' },
      ]),
    )
    expect(result.changed.sort()).toEqual(['hi/a0/l01.json', 'hi/a0/l01.ta.json'])
    expect(target(files, 0).status).toBe('verified')
    expect(explained(files, 0).status).toBe('verified')
    expect(target(files, 1).status).toBe('ai_draft')
    expect(explained(files, 1).status).toBe('verified')
    expect(result.problems).toEqual(['hi-a0-01-02: sentence is wrong. Note: say it shorter'])
    // Marking adds no new content errors.
    expect(validateContent(files)).toEqual(validateContent(fixtureFiles(1)))
  })

  it('takes a voice recording only when the checker agreed to publish it', () => {
    const agreed = fixtureFiles(1)
    const result = applyCheck(agreed, report([{ id: 'hi-a0-01-01', sentence: 'ok', audio }]))
    expect(target(agreed, 0).audio).toBe('audio/hi/hi-a0-01-01.webm')
    expect(result.audio).toEqual([{ path: 'audio/hi/hi-a0-01-01.webm', data: audio.data }])

    const refused = fixtureFiles(1)
    const none = applyCheck(refused, report([{ id: 'hi-a0-01-01', audio }], { voiceConsent: false }))
    expect(target(refused, 0).audio).toBeUndefined()
    expect(none.audio).toEqual([])
  })

  it('skips ids that are not lines of that language', () => {
    const files = fixtureFiles(1)
    const result = applyCheck(files, report([{ id: '../../etc/x', audio }, { id: 'ml-a0-01-01', sentence: 'ok' }]))
    expect(result.changed).toEqual([])
    expect(result.audio).toEqual([])
    expect(result.problems).toHaveLength(2)
  })

  it('refuses a file that is not a checker file', () => {
    expect(() => applyCheck(fixtureFiles(1), '{"app":"mozhi"}')).toThrow(/checker file/)
    expect(() => applyCheck(fixtureFiles(1), 'nonsense')).toThrow(/checker file/)
  })
})
