import { readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { t, type StringKey } from '../src/i18n/index.ts'

const ta = (key: StringKey, vars?: Record<string, string | number>) => t('ta', key, vars)
const lesson1 = JSON.parse(readFileSync(new URL('../content/hi/a0/l01.ta.json', import.meta.url), 'utf8'))

/** Two sounds with a pause between them, as a WAV file. */
function twoSounds() {
  const rate = 48000
  const parts = [[0.3, 200], [0.15, 0], [0.5, 250], [0.25, 0]]
  const samples: number[] = []
  for (const [seconds, hz] of parts) {
    for (let i = 0; i < seconds * rate; i++) {
      const t = i / rate
      samples.push(hz ? Math.sin(2 * Math.PI * hz * t) + 0.5 * Math.sin(4 * Math.PI * hz * t) : 0)
    }
  }
  const wav = Buffer.alloc(44 + samples.length * 2)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(36 + samples.length * 2, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(rate, 24)
  wav.writeUInt32LE(rate * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(samples.length * 2, 40)
  samples.forEach((v, i) => wav.writeInt16LE(Math.round(v * 8000), 44 + i * 2))
  return wav
}

// The test browser's own fake microphone only clicks, too briefly to judge. This one "hears" our sounds.
const heard = join(tmpdir(), 'mozhi-fake-mic.wav')
writeFileSync(heard, twoSounds())
test.use({
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${heard}`],
  },
})

test('a friend’s voice can be loaded and compared with, all on the phone', async ({ page, context }) => {
  await context.grantPermissions(['microphone'])
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('./')
  await page.getByRole('button', { name: ta('tab_me') }).click()
  const file = {
    app: 'mozhi-check',
    version: 1,
    lang: 'hi',
    base: 'ta',
    voiceConsent: true,
    from: 'Ravi',
    items: [{ id: 'hi-a0-01-01', casual: 'नमस्ते जी', audio: { type: 'audio/wav', data: twoSounds().toString('base64') } }],
  }
  await page.getByLabel(ta('voices_load')).setInputFiles({
    name: 'friend.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  })
  await expect(page.getByText(ta('voices_loaded', { name: 'Ravi', n: 1 }))).toBeVisible()

  await page.getByRole('button', { name: ta('tab_home') }).click()
  await page.getByRole('button', { name: lesson1.title }).click()
  await expect(page.getByText('नमस्ते जी')).toBeVisible()
  await page.getByRole('button', { name: ta('record') }).click()
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: ta('stop') }).click()
  await page.getByRole('button', { name: ta('rhythm_check') }).click()
  // Any judgement will do here: it means both recordings were read and heard.
  await expect(page.getByRole('img', { name: /Ravi/ })).toBeVisible()
  await expect(page.getByText(ta('rhythm_only'))).toBeVisible()
  await page.screenshot({ path: 'test-results/rhythm.png', fullPage: true })
  expect(errors).toEqual([])
})

test('the app plays its own recorded voice, also with the network off', async ({ page, context }) => {
  test.setTimeout(180_000) // The last step saves about a thousand files.
  // Note every sound that is played to its end, and every time the phone voice is used instead.
  await page.addInitScript(() => {
    const heard: string[] = []
    Object.assign(window, { heard })
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      this.addEventListener('ended', () => heard.push(this.src.split(':')[0]), { once: true })
      return play.call(this)
    }
    speechSynthesis.speak = () => heard.push('phone voice')
  })
  const heard = () => page.evaluate(() => (window as unknown as { heard: string[] }).heard)
  const fetched: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('.m4a?v=1')) fetched.push(request.url())
  })

  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await page.getByRole('button', { name: lesson1.title }).click()
  await page.getByRole('button', { name: ta('play') }).first().click()
  await expect.poll(heard).toContain('blob')
  expect(fetched.length).toBeGreaterThan(0)

  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: ta('play') }).first().click()
  await expect.poll(heard).toContain('blob')
  expect(await heard()).not.toContain('phone voice')

  // The whole language can be saved for days without a network.
  await context.setOffline(false)
  await page.getByRole('button', { name: ta('tab_me') }).click()
  await page.getByRole('button', { name: /MB/ }).click()
  await expect(page.getByText(ta('voice_kept'))).toBeVisible({ timeout: 120_000 })
})
