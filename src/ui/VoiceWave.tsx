/** The course drawn as a voice wave: one bar for each lesson, lit as they are finished. */
export function VoiceWave({ lessons, completed, label }: { lessons: string[]; completed: string[]; label: string }) {
  const done = new Set(completed)
  const current = lessons.find((id) => !done.has(id))
  const count = lessons.filter((id) => done.has(id)).length
  return (
    <div class="voice">
      <div class="wave" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={lessons.length} aria-valuenow={count}>
        {lessons.map((id, i) => (
          <i
            key={id}
            data-state={done.has(id) ? 'done' : id === current ? 'current' : 'ahead'}
            // The same shape every time, like a short spoken sentence.
            style={{ height: `${Math.round(30 + 70 * Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.23 + 0.4)))}%` }}
          />
        ))}
      </div>
      <span class="voice-count" aria-hidden="true">
        {count} / {lessons.length}
      </span>
    </div>
  )
}
