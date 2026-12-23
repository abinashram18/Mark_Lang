import type { BaseLang } from '../content/types.ts'
import { en } from './en.ts'
import { ta } from './ta.ts'

export type StringKey = keyof typeof en

const STRINGS: Record<BaseLang, typeof en> = { en, ta }

export function t(base: BaseLang, key: StringKey, vars: Record<string, string | number> = {}): string {
  return STRINGS[base][key].replace(/\{(\w+)\}/g, (whole, name: string) => String(vars[name] ?? whole))
}
