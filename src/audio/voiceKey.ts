/** FNV-1a: a short, steady number made from a text. */
function hash(text: string, start: number): string {
  let value = start
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 0x01000193)
  return (value >>> 0).toString(16).padStart(8, '0')
}

/**
 * The name of the sound file for a sentence. The script that makes the files uses this same
 * function, so a changed sentence gets a new name and never plays an old recording.
 */
export function voiceKey(text: string): string {
  const tidy = text.normalize('NFC').replace(/\s+/g, ' ').trim()
  return hash(tidy, 0x811c9dc5) + hash(tidy, 0x050c5d1f)
}
