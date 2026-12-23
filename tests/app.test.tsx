import { render, screen } from '@testing-library/preact'
import { expect, it } from 'vitest'
import { App } from '../src/ui/App.tsx'
import { makeDeps } from './helpers.ts'

it('renders app title', async () => {
  render(<App deps={await makeDeps()} />)
  expect(await screen.findByRole('heading', { name: /mozhi/i })).toBeTruthy()
})
