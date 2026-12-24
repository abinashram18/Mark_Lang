import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import { ensureCourse, loadCourse } from '../src/content/load.ts'
import { t } from '../src/i18n/index.ts'
import { openStore } from '../src/store/store.ts'
import { App } from '../src/ui/App.tsx'
import type { Deps } from '../src/ui/deps.ts'
import { makeDeps, NOW } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

async function open(overrides: Partial<Deps> = {}, prepare?: (deps: Deps) => Promise<void>) {
  await ensureCourse('hi')
  const deps = await makeDeps(overrides)
  await prepare?.(deps)
  render(<App deps={deps} />)
  await press(ta('photos'))
  await screen.findByText(ta('photos_help'))
  vi.mocked(deps.speaker.say).mockClear()
  return deps
}

const choose = () =>
  fireEvent.change(screen.getByLabelText(ta('take_photo')), { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } })

const photo = (id: string, native: string, meaning: string) => ({
  id, lang: 'hi' as const, native, roman: native, meaning, image: `data:image/jpeg;base64,${id}`, at: NOW,
})

describe('photo labels', () => {
  it('names a photo with a word from the list and keeps it on the phone', async () => {
    const deps = await open()
    choose()
    fireEvent.change(await screen.findByLabelText(ta('what_is_it')), { target: { value: 'chair' } })
    await press(ta('save_label'))

    expect(await screen.findByText('एक कुर्सी')).toBeTruthy()
    expect(screen.getByText('ஒரு நாற்காலி')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'ஒரு நாற்காலி' }).getAttribute('src')).toBe('data:image/jpeg;base64,abc')
    expect(await deps.store.getPhotos('hi')).toMatchObject([{ native: 'एक कुर्सी', meaning: 'ஒரு நாற்காலி' }])

    await press(ta('play'))
    await waitFor(() => expect(vi.mocked(deps.speaker.say).mock.calls.at(-1)![0].native).toBe('एक कुर्सी'))
  })

  it('saves once however fast Save is tapped', async () => {
    let tap = 0
    const deps = await open({ random: () => ++tap / 100 })
    choose()
    fireEvent.change(await screen.findByLabelText(ta('what_is_it')), { target: { value: 'chair' } })
    const save = screen.getByRole('button', { name: ta('save_label') })
    fireEvent.click(save)
    fireEvent.click(save)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(await deps.store.getPhotos('hi')).toHaveLength(1)
  })

  it('keeps the photo on screen and says so when the phone cannot save it', async () => {
    const deps = await open()
    vi.spyOn(deps.store, 'savePhoto').mockRejectedValueOnce(new Error('QuotaExceededError'))
    choose()
    fireEvent.change(await screen.findByLabelText(ta('what_is_it')), { target: { value: 'chair' } })
    await press(ta('save_label'))
    expect(await screen.findByText(ta('photo_not_saved'))).toBeTruthy()
    await press(ta('save_label'))
    await waitFor(async () => expect(await deps.store.getPhotos('hi')).toHaveLength(1))
    expect(screen.queryByText(ta('photo_not_saved'))).toBeNull()
  })

  it('takes the learner’s own word too', async () => {
    const deps = await open()
    choose()
    fireEvent.change(await screen.findByLabelText(ta('what_is_it')), { target: { value: '' } })
    expect((screen.getByRole('button', { name: ta('save_label') }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.input(screen.getByLabelText(ta('word_in_target', { lang: ta('lang_hi') })), { target: { value: 'कुकर' } })
    fireEvent.input(screen.getByLabelText(ta('word_meaning')), { target: { value: 'குக்கர்' } })
    await press(ta('save_label'))
    expect(await screen.findByText('कुकर')).toBeTruthy()
    expect(await deps.store.getPhotos('hi')).toHaveLength(1)
  })

  it('says so when the file is not a picture', async () => {
    await open({ shrink: vi.fn(async () => Promise.reject(new Error('no'))) })
    choose()
    expect(await screen.findByText(ta('not_a_photo'))).toBeTruthy()
    expect(screen.queryByLabelText(ta('what_is_it'))).toBeNull()
  })

  it('quizzes with the photo first and the word after', async () => {
    const deps = await open({}, async ({ store }) => {
      await store.savePhoto(photo('one', 'कुर्सी', 'நாற்காலி'))
      await store.savePhoto(photo('two', 'मेज़', 'மேசை'))
    })
    await press(ta('quiz_me'))
    const shown = () => screen.getByTestId('quiz-photo').getAttribute('src')
    const first = shown()
    expect(screen.queryByText(/कुर्सी|मेज़/)).toBeNull()
    await press(ta('show_answer'))
    expect(screen.getByText(first!.endsWith('one') ? 'कुर्सी' : 'मेज़')).toBeTruthy()
    await waitFor(() => expect(deps.speaker.say).toHaveBeenCalled())
    await press(ta('next_photo'))
    expect(shown()).not.toBe(first)
  })

  it('asks twice before deleting', async () => {
    const deps = await open({}, async ({ store }) => store.savePhoto(photo('one', 'कुर्सी', 'நாற்காலி')))
    await press(ta('delete_photo'))
    expect(await deps.store.getPhotos('hi')).toHaveLength(1)
    await press(ta('delete_sure'))
    await waitFor(async () => expect(await deps.store.getPhotos('hi')).toHaveLength(0))
    await waitFor(() => expect(screen.queryByText('कुर्सी')).toBeNull())
  })

  it('labels German things without the accusative ending', async () => {
    await ensureCourse('de')
    const word = (id: string) => loadCourse('de', 'ta')!.swap!.words.find((w) => w.id === id)!
    expect(word('chair').native).toBe('einen Stuhl')
    expect(word('chair').label!.native).toBe('ein Stuhl')
    expect(word('bag').label).toBeUndefined()
  })

  it('keeps photos out of the backup, and through a restore', async () => {
    const store = await openStore(`photos-${Math.random()}`)
    await store.savePhoto(photo('one', 'कुर्सी', 'நாற்காலி'))
    const data = await store.dump()
    expect(JSON.stringify(data)).not.toContain('कुर्सी')
    await store.replace(data)
    expect(await store.getPhotos('hi')).toHaveLength(1)
  })
})
