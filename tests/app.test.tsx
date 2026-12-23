import { render, screen } from '@testing-library/preact'
import { expect, it } from 'vitest'
import { App } from '../src/ui/App.tsx'

it('renders app title', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: /mozhi/i })).toBeTruthy()
})
