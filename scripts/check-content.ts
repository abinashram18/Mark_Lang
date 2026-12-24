// Checks every file under content/. Run: npm run check:content
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateContent } from '../src/content/validate.ts'

const root = fileURLToPath(new URL('../content', import.meta.url))
const files: Record<string, unknown> = {}
const errors: string[] = []

for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith('.json')) continue
  const full = join(entry.parentPath, entry.name)
  const path = relative(root, full).replaceAll('\\', '/')
  try {
    files[path] = JSON.parse(readFileSync(full, 'utf8'))
  } catch (error) {
    errors.push(`${path}: ${(error as Error).message}`)
  }
}

errors.push(...validateContent(files))

// A line that names a recording must have it. Some files key their lines by name; those carry no audio.
function listed(content: unknown): { id: string; audio?: string }[] {
  const { lines } = content as { lines?: unknown }
  return Array.isArray(lines) ? lines : []
}
const published = fileURLToPath(new URL('../public', import.meta.url))
for (const [path, content] of Object.entries(files)) {
  for (const line of listed(content)) {
    if (line.audio && !existsSync(join(published, line.audio))) errors.push(`${path}: recording is missing: ${line.audio}`)
  }
}

if (errors.length > 0) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log('content ok')
