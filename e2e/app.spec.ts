import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import type { BaseLang } from '../src/content/types.ts'
import { t, type StringKey } from '../src/i18n/index.ts'

/** The course being played: the language learned and the language of the menus. */
let course: { lang: string; base: BaseLang } = { lang: 'hi', base: 'ta' }
const read = (path: string) => JSON.parse(readFileSync(new URL(`../content/${course.lang}/${path}`, import.meta.url), 'utf8'))
/** Ten lessons to a level: A0, then A1, then A2. */
const folder = (number: number) =>
  `a${Math.floor((number - 1) / 10)}/l${String(((number - 1) % 10) + 1).padStart(2, '0')}`
const lessonId = (number: number) => `${course.lang}-${folder(number).replace('/l', '-')}`
const ta = (key: StringKey, vars?: Record<string, string | number>) => t('ta', key, vars)
const ui = (key: StringKey, vars?: Record<string, string | number>) => t(course.base, key, vars)

interface Line {
  native: string
  roman: string
  meaning: string
}

/** A lesson as the learner sees it. */
function lesson(number: number) {
  const name = folder(number)
  const target = read(`${name}.json`)
  const text = read(`${name}.${course.base}.json`)
  const lines = new Map<string, Line>()
  for (let n = 1; n <= number; n++) {
    const earlier = folder(n)
    const meanings = new Map<string, string>(read(`${earlier}.${course.base}.json`).lines.map((l: any) => [l.id, l.meaning]))
    for (const l of read(`${earlier}.json`).lines) lines.set(l.id, { ...l, meaning: meanings.get(l.id)! })
  }
  return { title: text.title as string, steps: target.steps as any[], line: (id: string) => lines.get(id)! }
}

const button = (page: Page, name: string) => page.getByRole('button', { name })
const exactly = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const words = (sentence: string) => sentence.replace(/[।॥?!.,]/g, ' ').split(/\s+/).filter(Boolean)

async function type(page: Page, answer: string) {
  await page.getByRole('textbox').fill(answer)
  await exactly(page, ui('check')).click()
  await expect(page.getByText(ui('correct'))).toBeVisible()
  await exactly(page, ui('next')).click()
}

/** Answers every step of a lesson correctly. */
async function play(page: Page, number: number, options: { talk?: () => Promise<void> } = {}) {
  const { steps, line, title } = lesson(number)
  await button(page, title).click()
  for (const [at, step] of steps.entries()) {
    await expect(page.getByText(ui('step_count', { n: at + 1, total: steps.length }))).toBeVisible()
    switch (step.type) {
      case 'listen':
        await button(page, ui('rate_good')).or(button(page, ui('said_it'))).first().click()
        break
      case 'choice':
        await exactly(page, line(step.line).meaning).click()
        await expect(page.getByText(ui('correct'))).toBeVisible()
        await exactly(page, ui('next')).click()
        break
      case 'tiles':
        for (const word of words(line(step.line).native)) {
          await page.locator('.row:not(.card)').getByRole('button', { name: word, exact: true }).first().click()
        }
        await exactly(page, ui('check')).click()
        await expect(page.getByText(ui('correct'))).toBeVisible()
        await exactly(page, ui('next')).click()
        break
      case 'type':
        await type(page, line(step.line).roman)
        break
      case 'drill':
        for (const swap of step.swaps) await type(page, line(swap.answer).native)
        break
      case 'roleplay': {
        let node = step.nodes.find((n: any) => n.id === step.start)
        while (node) {
          const reply = node.replies.find((r: any) => r.ok)
          await page.locator('.stack button').filter({ hasText: line(reply.line).native }).first().click()
          node = step.nodes.find((n: any) => n.id === reply.next)
        }
        await exactly(page, ui('next')).click()
        break
      }
      case 'talk':
        await options.talk!()
        break
    }
  }
  await expect(page.getByRole('heading', { name: ui('lesson_done') })).toBeVisible()
}

/** Restores a backup in which the first `done` lessons are finished. */
async function restore(page: Page, done: number) {
  await button(page, ta('tab_me')).click()
  const completed = Array.from({ length: done }, (_, i) => lessonId(i + 1))
  const backup = {
    app: 'mozhi',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      settings: { base: course.base, target: course.lang, sound: false, motion: true, voiceRate: 0.9, reminderTime: '19:00', diaryConsent: 'unasked', lastBackupAt: null },
      profile: { streak: 1, lastStudy: null, restPass: false, points: 10, badges: [] },
      courses: [{ lang: course.lang, completed, testsPassed: [], resume: null }],
      cards: [],
      mistakes: [],
      speaking: {},
    },
  }
  await page.getByLabel(ta('restore_backup')).setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await expect(page.getByText(ui('restored'))).toBeVisible()
  await button(page, ui('tab_home')).click()
}

test.beforeEach(async ({ page }) => {
  course = { lang: 'hi', base: 'ta' }
  // Test machines have none of these voices, so silent ones stand in for them.
  await page.addInitScript(() => {
    const synth = new EventTarget() as any
    synth.getVoices = () => ['hi-IN', 'en-IN', 'ta-IN', 'ml-IN', 'te-IN', 'kn-IN', 'de-DE', 'fr-FR'].map((lang) => ({ lang, name: lang }))
    synth.cancel = () => {}
    synth.speak = (u: any) => setTimeout(() => u.onend?.(new Event('end')), 10)
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        onend = null
        onerror = null
        text: string
        constructor(text: string) {
          this.text = text
        }
      },
      configurable: true,
    })
  })
})

test('a new learner finishes lesson 1 without a microphone, and nothing leaves the app', async ({ page, context }) => {
  const elsewhere: string[] = []
  const errors: string[] = []
  context.on('request', (request) => {
    const url = request.url()
    if (!/^(http:\/\/localhost:4173\/|data:|blob:)/.test(url)) elsewhere.push(url)
  })
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'))
  })

  await page.goto('./')
  const first = lesson(1)
  await button(page, first.title).click()
  await button(page, ta('record')).click()
  await expect(page.getByText(ta('mic_denied'))).toBeVisible()
  await button(page, ta('tab_home')).click()

  await play(page, 1)
  await button(page, ta('back_home')).click()
  await expect(page.locator('.map li[data-state]').first()).toHaveAttribute('data-state', 'done')

  await page.getByTestId('pick-base').selectOption('en')
  await expect(page.locator('.map li[data-state]').first()).toHaveAttribute('data-state', 'done')
  await expect(page.locator('.map li[data-state]').nth(1)).toHaveAttribute('data-state', 'current')

  await page.reload()
  await expect(page.getByTestId('pick-base')).toHaveValue('en')
  await expect(page.locator('.map li[data-state]').first()).toHaveAttribute('data-state', 'done')

  expect(elsewhere).toEqual([])
  expect(errors).toEqual([])
})

test('works with the network off after the first visit', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByTestId('pick-base')).toBeVisible()
  await button(page, lesson(1).title).click()
  await expect(page.locator('.native')).toHaveText(lesson(1).line('hi-a0-01-01').native)

  // A language that was never opened must work offline too.
  await button(page, ta('tab_home')).click()
  await page.getByTestId('pick-target').selectOption('fr')
  course = { lang: 'fr', base: 'ta' }
  await button(page, lesson(1).title).click()
  await expect(page.locator('.native')).toHaveText(lesson(1).line('fr-a0-01-01').native)
})

test('a recorded self-introduction is kept and can be played', async ({ page, context }) => {
  await context.grantPermissions(['microphone'])
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('./')

  // Restoring a backup is the quickest honest way to reach lesson 5.
  await restore(page, 4)

  await play(page, 5, {
    async talk() {
      await button(page, ta('record')).click()
      await page.waitForTimeout(1500)
      await button(page, ta('stop')).click()
      await expect(button(page, ta('play_mine'))).toBeVisible()
      await exactly(page, ta('keep_yes')).click()
      await exactly(page, ta('done')).click()
    },
  })
  await button(page, ta('back_home')).click()

  await page.reload()
  await button(page, ta('tab_me')).click()
  const saved = page.getByTestId('recordings').locator('li')
  await expect(saved).toHaveCount(1)
  await saved.getByRole('button', { name: ta('play_mine') }).click()
  expect(errors).toEqual([])
})

test('a recording that a phone call cuts off can still be stopped', async ({ page, context }) => {
  await context.grantPermissions(['microphone'])
  await page.addInitScript(() => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (c) => ((window as any).microphone = await real(c))
  })
  await page.goto('./')
  await button(page, lesson(1).title).click()
  await button(page, ta('record')).click()
  await page.waitForTimeout(500)
  // The phone takes the microphone away, so the browser ends the recording by itself.
  await page.evaluate(() => (window as any).microphone.getTracks().forEach((t: MediaStreamTrack) => t.stop()))
  await page.waitForTimeout(500)
  await button(page, ta('stop')).click()
  await expect(button(page, ta('play_mine'))).toBeVisible({ timeout: 3000 })
})

test('the progress picture is a real picture', async ({ page }) => {
  await page.addInitScript(() => {
    // No share sheet here, so the picture is saved as a file.
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true })
  })
  await page.goto('./')
  const saved = page.waitForEvent('download')
  await button(page, ta('share_progress')).click()
  const file = await saved
  expect(file.suggestedFilename()).toMatch(/^mozhi-progress-.*\.png$/)
  const bytes = readFileSync(await file.path())
  expect(bytes.subarray(1, 4).toString()).toBe('PNG')
  expect(bytes.length).toBeGreaterThan(20_000)
  await file.saveAs('test-results/progress.png')
})

/** Half a second of a steady tone, as a WAV file. */
function tone() {
  const rate = 8000
  const wav = Buffer.alloc(44 + rate)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(36 + rate, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(rate, 24)
  wav.writeUInt32LE(rate * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(rate, 40)
  for (let i = 0; i < rate / 2; i++) wav.writeInt16LE(Math.round(12000 * Math.sin((2 * Math.PI * 200 * i) / rate)), 44 + i * 2)
  return wav
}

test('a friend’s voice can be loaded and compared with, all on the phone', async ({ page, context }) => {
  await context.grantPermissions(['microphone'])
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('./')
  await button(page, ta('tab_me')).click()
  const file = {
    app: 'mozhi-check',
    version: 1,
    lang: 'hi',
    base: 'ta',
    voiceConsent: true,
    from: 'Ravi',
    items: [{ id: 'hi-a0-01-01', casual: 'नमस्ते जी', audio: { type: 'audio/wav', data: tone().toString('base64') } }],
  }
  await page.getByLabel(ta('voices_load')).setInputFiles({
    name: 'friend.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  })
  await expect(page.getByText(ta('voices_loaded', { name: 'Ravi', n: 1 }))).toBeVisible()

  await button(page, ta('tab_home')).click()
  await button(page, lesson(1).title).click()
  await expect(page.getByText('नमस्ते जी')).toBeVisible()
  await button(page, ta('record')).click()
  await page.waitForTimeout(1500)
  await button(page, ta('stop')).click()
  await button(page, ta('rhythm_check')).click()
  // The fake microphone only beeps, so any judgement will do: both recordings were read.
  await expect(page.getByRole('img', { name: /Ravi/ })).toBeVisible()
  await expect(page.getByText(ta('rhythm_only'))).toBeVisible()
  await page.screenshot({ path: 'test-results/rhythm.png', fullPage: true })
  expect(errors).toEqual([])
})

const COURSES = [
  ...(['hi', 'en', 'ml', 'te', 'kn', 'de', 'fr'] as const).map((lang) => [lang, 'ta'] as const),
  ...(['hi', 'ta', 'ml', 'te', 'kn', 'de', 'fr'] as const).map((lang) => [lang, 'en'] as const),
]

const noMicrophone = (page: Page) =>
  page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'))
  })

for (const [lang, base] of COURSES) {
  test(`every ${lang} lesson can be played to the end, explained in ${base}`, async ({ page }) => {
    test.setTimeout(900_000)
    await noMicrophone(page)
    await page.goto('./')
    course = { lang, base }
    const total: number = read('course.json').lessons.length
    await restore(page, 10)
    // All thirty lessons in order: ten each of A0, A1 and A2.
    const play1 = async (number: number) => {
      await play(page, number, {
        async talk() {
          await button(page, ui('record')).click()
          await exactly(page, ui('said_it')).click()
          await exactly(page, ui('done')).click()
        },
      })
      await button(page, ui('back_home')).click()
    }
    for (let number = 1; number <= total; number++) await play1(number)
  })

  test(`every extra screen opens for ${lang}, explained in ${base}`, async ({ page }) => {
    await noMicrophone(page)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('./')
    course = { lang, base }
    await restore(page, 1)

    for (const [key, heading] of [['letters', 'letters'], ['listening', 'listening'], ['need_now', 'need_now'], ['my_words', 'my_words'], ['culture', 'culture']] as const) {
      // Tamil, Hindi, Malayalam, Telugu, Kannada, German and French have letters or sounds; English has none.
      if (key === 'letters' && lang === 'en') continue
      await button(page, ui(key)).first().click()
      await expect(page.getByRole('heading', { name: ui(heading) })).toBeVisible()
      await button(page, ui('tab_home')).click()
    }

    const modes = ['travel', 'my_life', 'pass_phone', ...(['ml', 'te', 'kn'].includes(lang) ? (['cousins'] as const) : [])] as const
    for (const key of modes) {
      await button(page, ui(key)).first().click()
      await expect(page.getByRole('heading', { name: ui(key) })).toBeVisible()
      if (key === 'travel') {
        await button(page, ui('travel_start')).click()
        await exactly(page, ui('stop')).click()
      }
      await button(page, ui('tab_home')).click()
    }

    await button(page, ui('tab_play')).click()
    await button(page, ui('bargain_title')).click()
    await expect(page.getByRole('heading', { name: ui('bargain_title') })).toBeVisible()
    await button(page, ui('tab_home')).click()

    if (lang === 'en' || lang === 'de') {
      const { name, parts } = read('exam.json')
      await button(page, ui('exam_room')).click()
      await button(page, ui('speaking_practice', { name })).click()
      await button(page, parts[1].title[base]).click()
      await expect(page.getByText(parts[1].prompts[0].q, { exact: true })).toBeVisible()
      await button(page, ui('show_model')).click()
      await expect(page.getByText(parts[1].model, { exact: true })).toBeVisible()
    }
    expect(errors).toEqual([])
  })
}
