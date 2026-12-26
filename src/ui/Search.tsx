import { useState } from 'preact/hooks'
import { searchable, searchLines } from '../core/search.ts'
import { useApp } from './context.ts'
import { LineCard } from './exercises/LineCard.tsx'

/** "How do I say…?": type in Tamil or English and get the sentence, ready to hear. */
export function Search() {
  const { course, tr } = useApp()
  const [query, setQuery] = useState('')
  if (!course) return <p class="card">{tr('coming_soon_lang')}</p>
  const found = searchLines(query, course.findable)

  return (
    <>
      <h2>{tr('search_title')}</h2>
      <p class="small">{tr('search_help')}</p>
      <input
        type="search"
        aria-label={tr('search_title')}
        placeholder={tr('search_example')}
        autocomplete="off"
        value={query}
        onInput={(e) => setQuery(e.currentTarget.value)}
      />
      {searchable(query) && !found.length && <p class="card">{tr('search_none')}</p>}
      <div class="phrases">
        {found.map((line) => (
          <LineCard key={line.id} line={line} />
        ))}
      </div>
    </>
  )
}
