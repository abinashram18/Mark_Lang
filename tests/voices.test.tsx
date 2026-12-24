import { Blob as NodeBlob } from 'node:buffer'
import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import { applyCheck } from '../src/content/applyCheck.ts'
import { t } from '../src/i18n/index.ts'
import { exportBackup, importBackup } from '../src/store/backup.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureCourses, fixtureFiles, makeDeps, NOW } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

const friendFile = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    app: 'mozhi-check',
    version: 1,
    lang: 'hi',
    base: 'ta',
    voiceConsent: true,
    from: 'Ravi',
    region: 'Delhi',
    items: [{ id: 'hi-a0-01-01', casual: 'arre kya haal', audio: { type: 'audio/webm', data: 'dm9pY2U=' } }],
    ...extra,
  })

async function setup() {
  const say = vi.fn(async () => {})
  const deps = await makeDeps({ courses: fixtureCourses(2), speaker: { available: async () => true, say } })
  render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  return { deps, say }
}

async function load(text: string) {
  fireEvent.click(await screen.findByRole('button', { name: ta('tab_me') }))
  const input = await screen.findByLabelText(ta('voices_load'))
  const file = new File([text], 'friend.json', { type: 'application/json' })
  fireEvent.change(input, { target: { files: [file] } })
}

/** Opens lesson 1 and presses play on its first line; gives back the line the speaker got. */
async function playFirstLine(say: ReturnType<typeof vi.fn>) {
  await press(ta('tab_home'))
  await press(/ta lesson 1/)
  await screen.findByText('शब्द 1-1')
  say.mockClear()
  await press(ta('play'))
  return say.mock.calls[0][0] as { native: string; audio?: string }
}

describe('friend voices', () => {
  it('plays the friend’s recording and shows how they say it', async () => {
    const { say } = await setup()
    await load(friendFile())
    expect(await screen.findByText(ta('voices_loaded', { name: 'Ravi', n: 1 }))).toBeTruthy()
    const line = await playFirstLine(say)
    expect(line.audio).toBe('data:audio/webm;base64,dm9pY2U=')
    expect(screen.getByText('arre kya haal')).toBeTruthy()
    expect(screen.getByText(ta('friend_says', { name: 'Ravi' }))).toBeTruthy()
  })

  it('goes back to the phone voice, and can remove the friend', async () => {
    const { deps, say } = await setup()
    await load(friendFile())
    const pick = (await screen.findByLabelText(ta('voices_pick', { lang: ta('lang_hi') }))) as HTMLSelectElement
    expect([...pick.options].map((o) => o.textContent)).toEqual([ta('voices_phone'), 'Ravi (Delhi)'])
    fireEvent.change(pick, { target: { value: '' } })
    expect((await playFirstLine(say)).audio).toBeUndefined()
    expect(screen.queryByText('arre kya haal')).toBeNull()

    await press(ta('tab_me'))
    await press(`${ta('delete')}: Ravi`)
    await waitFor(async () => expect(await deps.store.getVoicePacks('hi')).toEqual([]))
  })

  it('stops using a friend’s voice as soon as they are removed', async () => {
    const { deps, say } = await setup()
    await load(friendFile())
    await screen.findByText(ta('voices_loaded', { name: 'Ravi', n: 1 }))
    await press(`${ta('delete')}: Ravi`)
    await waitFor(async () => expect(await deps.store.getVoicePacks('hi')).toEqual([]))
    expect((await playFirstLine(say)).audio).toBeUndefined()
    expect(screen.queryByText('arre kya haal')).toBeNull()
  })

  it('adds a friend’s next file to what they sent before', async () => {
    const { deps } = await setup()
    await load(friendFile())
    await screen.findByText(ta('voices_loaded', { name: 'Ravi', n: 1 }))
    const more = friendFile({ items: [{ id: 'hi-a0-01-02', audio: { type: 'audio/webm', data: 'dHdv' } }] })
    fireEvent.change(screen.getByLabelText(ta('voices_load')), { target: { files: [new File([more], 'two.json')] } })
    await waitFor(async () => expect(Object.keys((await deps.store.getVoicePacks('hi'))[0].clips)).toHaveLength(2))
    const [pack] = await deps.store.getVoicePacks('hi')
    expect(pack.casual).toEqual({ 'hi-a0-01-01': 'arre kya haal' })
    expect(await screen.findByText(ta('voices_loaded', { name: 'Ravi', n: 2 }))).toBeTruthy()
  })

  it.each([
    ['a file without permission to use the voice', friendFile({ voiceConsent: false })],
    ['some other file', '{"app":"mozhi"}'],
    ['a file that is not a sound', friendFile({ items: [{ id: 'hi-a0-01-01', audio: { type: 'text/html', data: 'dm9pY2U=' } }] })],
  ])('refuses %s', async (_name, text) => {
    const { deps } = await setup()
    await load(text)
    expect(await screen.findByText(ta('voices_bad'))).toBeTruthy()
    expect(await deps.store.getVoicePacks('hi')).toEqual([])
  })

  it('keeps the voices on this phone: not in the backup, and not lost by restoring one', async () => {
    const { deps } = await setup()
    await load(friendFile())
    await screen.findByText(ta('voices_loaded', { name: 'Ravi', n: 1 }))
    const json = await exportBackup(deps.store, NOW)
    expect(json).not.toContain('dm9pY2U=')
    expect(await importBackup(deps.store, json)).toEqual({ ok: true })
    expect(await deps.store.getVoicePacks('hi')).toHaveLength(1)
  })
})

describe('checker for voices', () => {
  it('asks who is speaking, where from, and how they would say it', async () => {
    const download = vi.fn()
    const deps = await makeDeps({
      courses: fixtureCourses(2),
      download,
      recorder: {
        start: vi.fn(async () => 'recording' as const),
        stop: vi.fn(async () => ({ blob: new NodeBlob(['voice'], { type: 'audio/webm' }) as unknown as Blob, seconds: 2 })),
      },
    })
    render(<App deps={deps} />)
    await press(ta('tab_me'))
    await press(ta('checker'))
    await screen.findByText('शब्द 1-1')
    fireEvent.input(screen.getByLabelText(ta('check_name')), { target: { value: 'Ravi' } })
    fireEvent.input(screen.getByLabelText(ta('check_region')), { target: { value: 'Madurai' } })
    fireEvent.input(screen.getByLabelText(ta('check_casual')), { target: { value: 'arre kya haal' } })
    await press(ta('check_export', { n: 1 }))
    await waitFor(() => expect(download).toHaveBeenCalled())
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.readAsText(download.mock.calls[0][1] as Blob)
    })
    expect(JSON.parse(text)).toMatchObject({ from: 'Ravi', region: 'Madurai', items: [{ id: 'hi-a0-01-01', casual: 'arre kya haal' }] })
    expect((await deps.store.getSettings()).checkerName).toBe('Ravi')
  })

  it('still adds such a file to the lessons, and lists the everyday wording', () => {
    const result = applyCheck(fixtureFiles(1), friendFile())
    expect(result.audio).toEqual([{ path: 'audio/hi/hi-a0-01-01.webm', data: 'dm9pY2U=' }])
    expect(result.problems).toEqual(['hi-a0-01-01: Ravi (Delhi) says: arre kya haal'])
  })
})
