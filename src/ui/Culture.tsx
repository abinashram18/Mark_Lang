import { useApp } from './context.ts'

export function Culture() {
  const { base, course, tr } = useApp()
  if (!course?.culture.length) return <p class="card">{tr('coming_soon_lang')}</p>
  return (
    <>
      <h2>{tr('culture')}</h2>
      {course.culture.map((note) => (
        <div class="card" key={note.title.en}>
          <h3>{note.title[base]}</h3>
          <p>{note.body[base]}</p>
        </div>
      ))}
    </>
  )
}
