import { cleanup } from '@testing-library/preact'
import { afterAll, afterEach } from 'vitest'
import { ensureCourse } from '../src/content/load.ts'

await Promise.all((['hi', 'en', 'ta', 'ml', 'te', 'kn', 'de', 'fr'] as const).map(ensureCourse))

afterEach(() => cleanup())

// Preact runs an effect's tidy-up a few milliseconds later. Let that happen while the page still exists.
afterAll(() => new Promise((done) => setTimeout(done, 120)))
