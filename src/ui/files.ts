/** Saves a file to the phone's downloads. */
export function download(name: string, blob: Blob): void {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}

/** Opens the share sheet so the learner can send a file, or saves it instead. */
export async function share(name: string, blob: Blob): Promise<boolean> {
  const files = [new File([blob], name, { type: blob.type })]
  try {
    if (navigator.canShare?.({ files })) {
      await navigator.share({ files })
      return true
    }
  } catch (error) {
    // The learner closed the share sheet. Anything else falls back to a download.
    if ((error as Error).name === 'AbortError') return false
  }
  download(name, blob)
  return true
}

/** The text of a file the learner picked; empty when the phone cannot read it. */
export function readText(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => resolve('')
    reader.readAsText(file)
  })
}
