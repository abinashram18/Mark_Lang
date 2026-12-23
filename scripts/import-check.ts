// Adds a native speaker's checker file to the lessons. Run: npm run import:check -- <file>
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyCheck } from '../src/content/applyCheck.ts'

const source = process.argv[2]
if (!source) {
  console.error('Give the checker file, for example: npm run import:check -- mozhi-check-hi-ta.json')
  process.exit(1)
}

const content = fileURLToPath(new URL('../content', import.meta.url))
const publicDir = fileURLToPath(new URL('../public', import.meta.url))
const files: Record<string, unknown> = {}
for (const entry of readdirSync(content, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith('.json')) continue
  const full = join(entry.parentPath, entry.name)
  files[relative(content, full).replaceAll('\\', '/')] = JSON.parse(readFileSync(full, 'utf8'))
}

const result = applyCheck(files, readFileSync(source, 'utf8'))
for (const path of result.changed) writeFileSync(join(content, path), `${JSON.stringify(files[path], null, 2)}\n`)
for (const { path, data } of result.audio) {
  mkdirSync(dirname(join(publicDir, path)), { recursive: true })
  writeFileSync(join(publicDir, path), Buffer.from(data, 'base64'))
}

console.log(`${result.changed.length} lesson files changed, ${result.audio.length} recordings added.`)
if (result.problems.length > 0) console.log(`\nPlease look at these:\n${result.problems.join('\n')}`)
