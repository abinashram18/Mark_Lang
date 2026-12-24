import { fireEvent, render, screen } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import type { Sound } from '../src/core/rhythm.ts'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureCourses, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

/** One second of a steady made-up voice, or of silence. */
const sound = (loud = 0.5): Sound => ({
  samples: Float32Array.from({ length: 8000 }, (_, i) => loud * Math.sin((2 * Math.PI * 200 * i) / 8000)),
  rate: 8000,
})

// The test browser cannot make playback links of its own.
URL.createObjectURL = () => 'blob:mine'
URL.revokeObjectURL = () => {}

async function record({ friend = true, mine = sound(), broken = false } = {}) {
  const decode = vi.fn(async (source: Blob | string) => {
    if (broken) throw new Error('unknown format')
    return typeof source === 'string' ? sound() : mine
  })
  const deps = await makeDeps({ courses: fixtureCourses(2), decode })
  if (friend) {
    await deps.store.saveVoicePack({
      id: 'hi|Ravi|',
      lang: 'hi',
      from: 'Ravi',
      region: '',
      clips: { 'hi-a0-01-01': { type: 'audio/webm', data: 'dm9pY2U=' } },
      casual: {},
    })
    await deps.store.saveSettings({ ...(await deps.store.getSettings()), voicePick: { hi: 'hi|Ravi|' } })
  }
  render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  await press(/ta lesson 1/)
  await screen.findByText('शब्द 1-1')
  await press(ta('record'))
  await press(ta('stop'))
  await screen.findByRole('button', { name: ta('play_mine') })
  return { decode }
}

describe('checking rhythm against a friend', () => {
  it('compares the two recordings and draws both', async () => {
    const { decode } = await record()
    await press(ta('rhythm_check'))
    expect(await screen.findByText(ta('rhythm_close'))).toBeTruthy()
    expect(screen.getByText(ta('rhythm_only'))).toBeTruthy()
    expect(screen.getByRole('img', { name: ta('rhythm_seconds', { name: 'Ravi', n: '1.0' }) })).toBeTruthy()
    expect(screen.getByRole('img', { name: ta('rhythm_seconds', { name: ta('rhythm_you'), n: '1.0' }) })).toBeTruthy()
    expect(decode).toHaveBeenCalledWith('data:audio/webm;base64,dm9pY2U=')
  })

  it('is not offered without a recording of the line', async () => {
    await record({ friend: false })
    expect(screen.queryByRole('button', { name: ta('rhythm_check') })).toBeNull()
  })

  it('says when it heard nothing', async () => {
    await record({ mine: sound(0) })
    await press(ta('rhythm_check'))
    expect(await screen.findByText(ta('rhythm_silent'))).toBeTruthy()
    expect(screen.queryByRole('img', { name: /Ravi/ })).toBeNull()
  })

  it('says when the phone cannot read a recording', async () => {
    await record({ broken: true })
    await press(ta('rhythm_check'))
    expect(await screen.findByText(ta('rhythm_failed'))).toBeTruthy()
  })
})
