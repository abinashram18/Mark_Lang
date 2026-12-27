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

/** Sends words through the share sheet. A phone or computer without one gets them copied. */
export async function tell(text: string): Promise<'sent' | 'copied' | 'cancelled' | 'failed'> {
  try {
    if (navigator.share) {
      await navigator.share({ text })
      return 'sent'
    }
  } catch (error) {
    if ((error as Error).name === 'AbortError') return 'cancelled'
  }
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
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

/** A small JPEG of a picture, so that many fit on the phone. */
export async function shrink(file: Blob, longest = 640): Promise<string> {
  const picture = await createImageBitmap(file)
  const scale = Math.min(1, longest / Math.max(picture.width, picture.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(picture.width * scale))
  canvas.height = Math.max(1, Math.round(picture.height * scale))
  canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height)
  picture.close()
  return canvas.toDataURL('image/jpeg', 0.8)
}
