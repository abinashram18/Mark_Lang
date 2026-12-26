/** The app's mark: an M drawn like a voice line, with the voice itself above it. */
export function Mark() {
  return (
    <svg class="mark-logo" viewBox="0 0 512 512" aria-hidden="true">
      <defs>
        <linearGradient id="mozhi-mark" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stop-color="#4fe3ff" />
          <stop offset="1" stop-color="#a793ff" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="120" fill="#0b1030" />
      <path d="M116 380V176l140 138 140-138v204" fill="none" stroke="url(#mozhi-mark)" stroke-width="62" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="256" cy="150" r="40" fill="url(#mozhi-mark)" />
    </svg>
  )
}
