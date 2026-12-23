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
export function share(name: string, blob: Blob): void {
  const files = [new File([blob], name, { type: blob.type })]
  if (!navigator.canShare?.({ files })) return download(name, blob)
  navigator.share({ files }).catch((error: unknown) => {
    // Closing the share sheet is not a failure.
    if ((error as Error).name !== 'AbortError') download(name, blob)
  })
}
