import { Blob as NodeBlob } from 'node:buffer'
import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureCourses, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

async function setup() {
  const deps = await makeDeps({
    courses: fixtureCourses(2),
    recorder: {
      start: vi.fn(async () => 'recording' as const),
      stop: vi.fn(async () => ({ blob: new NodeBlob(['voice'], { type: 'audio/webm' }) as unknown as Blob, seconds: 2 })),
    },
  })
  const view = render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  return { deps, view }
}

async function openChecker() {
  await press(ta('tab_me'))
  await press(ta('checker'))
  await screen.findByText('शब्द 1-1')
}

const saved = async (download: ReturnType<typeof vi.fn>) => {
  await waitFor(() => expect(download).toHaveBeenCalled())
  const [name, blob] = download.mock.calls.at(-1)!
  const text = await new Promise<string>((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.readAsText(blob as Blob)
  })
  return { name: name as string, file: JSON.parse(text) }
}

describe('checker mode', () => {
  it('collects marks, a note and a voice recording into one file', async () => {
    const { deps } = await setup()
    await openChecker()

    fireEvent.click(screen.getByRole('button', { name: `${ta('check_sentence')}: ${ta('check_ok')}` }))
    fireEvent.click(screen.getByRole('button', { name: `${ta('check_explanation')}: ${ta('check_wrong')}` }))
    fireEvent.input(screen.getByLabelText(ta('check_note')), { target: { value: 'meaning is off' } })
    expect(screen.queryByRole('button', { name: ta('record') })).toBeNull()
    fireEvent.click(screen.getByLabelText(ta('check_consent')))
    await press(ta('record'))
    await press(ta('stop'))
    await screen.findByText(ta('check_voice_saved'))

    await press(ta('next'))
    await screen.findByText('शब्द 1-2')
    fireEvent.click(screen.getByRole('button', { name: `${ta('check_sentence')}: ${ta('check_ok')}` }))
    await press(ta('check_export', { n: 2 }))

    const { name, file } = await saved(deps.download as ReturnType<typeof vi.fn>)
    expect(name).toBe('mozhi-check-hi-ta.json')
    expect(file).toMatchObject({ app: 'mozhi-check', version: 1, lang: 'hi', base: 'ta', voiceConsent: true })
    expect(file.items[0]).toEqual({
      id: 'hi-a0-01-01',
      sentence: 'ok',
      explanation: 'wrong',
      note: 'meaning is off',
      audio: { type: 'audio/webm', data: Buffer.from('voice').toString('base64') },
    })
    expect(file.items[1]).toEqual({ id: 'hi-a0-01-02', sentence: 'ok' })
  })

  it('keeps the marks when the app is opened again', async () => {
    const { deps, view } = await setup()
    await openChecker()
    fireEvent.click(screen.getByRole('button', { name: `${ta('check_sentence')}: ${ta('check_ok')}` }))
    await waitFor(async () => expect(await deps.store.getChecks('hi', 'ta')).toHaveLength(1))

    view.unmount()
    render(<App deps={deps} />)
    await screen.findByTestId('pick-base')
    await openChecker()
    const ok = screen.getByRole('button', { name: `${ta('check_sentence')}: ${ta('check_ok')}` })
    await waitFor(() => expect(ok.getAttribute('aria-pressed')).toBe('true'))
  })
})
