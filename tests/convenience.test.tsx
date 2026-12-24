import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { watchForInstall } from '../src/install.ts'
import { exportBackup, importBackup } from '../src/store/backup.ts'
import { DEFAULT_SETTINGS, openStore } from '../src/store/store.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureCourses, makeDeps, NOW } from './helpers.ts'

async function me(overrides: Parameters<typeof makeDeps>[0] = {}) {
  const deps = await makeDeps({ courses: fixtureCourses(2), ...overrides })
  render(<App deps={deps} />)
  fireEvent.click(await screen.findByText(t('ta', 'tab_me')))
  await screen.findByText(t('ta', 'settings'))
  return deps
}

describe('bigger text', () => {
  it('turns on from the settings and stays in a backup', async () => {
    const deps = await me()
    fireEvent.click(screen.getByLabelText(t('ta', 'big_text')))
    await waitFor(() => expect(document.documentElement.dataset.text).toBe('big'))
    const copy = await openStore(`big-${Math.random()}`)
    expect(await importBackup(copy, await exportBackup(deps.store, NOW))).toEqual({ ok: true })
    expect((await copy.getSettings()).bigText).toBe(true)
    fireEvent.click(screen.getByLabelText(t('ta', 'big_text')))
    await waitFor(() => expect(document.documentElement.dataset.text).toBe('normal'))
  })
})

describe('install button', () => {
  it('hands on the offer the browser makes', () => {
    const page = new EventTarget()
    const install = watchForInstall(page)
    const show = vi.fn()
    install.subscribe(show)
    expect(show).not.toHaveBeenCalled()

    const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: vi.fn(async () => {}) })
    page.dispatchEvent(offer)
    expect(offer.defaultPrevented).toBe(true)
    const run = show.mock.calls[0][0] as () => void
    run()
    expect(offer.prompt).toHaveBeenCalled()
    // The browser allows one use of an offer.
    expect(show).toHaveBeenLastCalledWith(null)
  })

  it('shows only when the phone can install the app', async () => {
    const run = vi.fn()
    render(<App deps={await makeDeps({ courses: fixtureCourses(2), install: { subscribe: (show) => (show(run), () => {}) } })} />)
    fireEvent.click(await screen.findByText(t('ta', 'install_app')))
    expect(run).toHaveBeenCalled()
  })

  it('stays hidden otherwise', async () => {
    render(<App deps={await makeDeps({ courses: fixtureCourses(2) })} />)
    await screen.findByText(t('ta', 'start_today'))
    expect(screen.queryByText(t('ta', 'install_app'))).toBeNull()
  })
})

describe('sending a backup', () => {
  it('shares it as a text file that restores', async () => {
    const share = vi.fn()
    await me({ share })
    fireEvent.click(screen.getByText(t('ta', 'send_backup')))
    await waitFor(() => expect(share).toHaveBeenCalled())
    const [name, blob] = share.mock.calls[0] as [string, Blob]
    expect(name).toBe('mozhi-backup-2026-01-10.txt')
    expect(blob.type).toBe('text/plain')
    const copy = await openStore(`send-${Math.random()}`)
    expect(await importBackup(copy, await blob.text())).toEqual({ ok: true })
    const file = screen.getByLabelText(t('ta', 'restore_backup')) as HTMLInputElement
    expect(file.accept).toContain('.txt')
  })

  it('does not count a send that the learner closed', async () => {
    const deps = await me({ share: vi.fn(async () => false) })
    fireEvent.click(screen.getByText(t('ta', 'send_backup')))
    await waitFor(() => expect(deps.share).toHaveBeenCalled())
    await waitFor(async () => expect((await deps.store.getSettings()).lastBackupAt).toBe(DEFAULT_SETTINGS.lastBackupAt))
  })
})
