import { cleanup } from '@testing-library/preact'
import { afterEach } from 'vitest'
import { ensureCourse } from '../src/content/load.ts'

await Promise.all((['hi', 'en', 'ta', 'ml', 'te', 'kn', 'de', 'fr'] as const).map(ensureCourse))

afterEach(() => cleanup())
