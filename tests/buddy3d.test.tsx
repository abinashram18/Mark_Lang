import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureCourses, makeDeps } from './helpers.ts'

const photo = document.createElement('canvas')
const made: { id: string; listen: () => { act: string | null; speaking: boolean; mood: string }; powers: number; gone: boolean }[] = []

// jsdom cannot draw 3D, so only the drawing itself is stood in for.
vi.mock('../src/ui/mascot/three/scene.ts', () => ({
  snapshot: () => photo,
  createStage(_canvas: unknown, who: { id: string }, listen: () => never) {
    const stage = { id: who.id, listen, powers: 0, gone: false }
    made.push(stage)
    return { power: () => stage.powers++, dispose: () => (stage.gone = true) }
  },
}))

const ta = (key: Parameters<typeof t>[1]) => t('ta', key)

beforeEach(() => {
  made.length = 0
  vi.stubGlobal('WebGLRenderingContext', class {})
})
afterEach(() => vi.unstubAllGlobals())

async function home(mascot: string) {
  const deps = await makeDeps({ courses: fixtureCourses(2) })
  await deps.store.saveSettings({ ...(await deps.store.getSettings()), mascot, sound: false })
  const view = render(<App deps={deps} />)
  await screen.findByRole('button', { name: ta('buddy_tap') })
  return { deps, view }
}

describe('the buddy in 3D', () => {
  it('draws the chosen friend and keeps its name', async () => {
    await home('dragon')
    await waitFor(() => expect(made.map((m) => m.id)).toContain('dragon'))
    const buddy = screen.getByRole('img', { name: ta('mascot_dragon') })
    expect(buddy.querySelector('canvas')).toBeTruthy()
    expect(buddy.getAttribute('data-mascot')).toBe('dragon')
  })

  it('uses its power and says hello when tapped', async () => {
    const { deps } = await home('bat')
    await waitFor(() => expect(made).toHaveLength(1))
    fireEvent.click(screen.getByRole('button', { name: ta('buddy_tap') }))
    await waitFor(() => expect(made[0].powers).toBe(1))
    expect(deps.speaker.say).toHaveBeenCalled()
  })

  it('lets go of the old picture when the screen changes', async () => {
    await home('ghost')
    await waitFor(() => expect(made).toHaveLength(1))
    fireEvent.click(screen.getByRole('button', { name: new RegExp(ta('tab_me')) }))
    await waitFor(() => expect(made[0].gone).toBe(true))
  })

  it('puts the 3D friend on the progress picture', async () => {
    const { deps } = await home('genie')
    deps.picture = vi.fn(async () => new Blob(['x']))
    deps.share = vi.fn()
    fireEvent.click(await screen.findByText(ta('share_progress')))
    await waitFor(() => expect(deps.picture).toHaveBeenCalled())
    expect(vi.mocked(deps.picture).mock.calls[0][0].buddy).toBe(photo)
  })
})
