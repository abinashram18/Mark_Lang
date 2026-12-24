import type { Sound } from '../core/rhythm.ts'

/** Turns a recording (or the address of one) into samples. Nothing is sent anywhere. */
export async function decodeSound(source: Blob | string): Promise<Sound> {
  const data = await (typeof source === 'string' ? (await fetch(source)).arrayBuffer() : source.arrayBuffer())
  const context = new AudioContext()
  try {
    const audio = await context.decodeAudioData(data)
    return { samples: audio.getChannelData(0), rate: audio.sampleRate }
  } finally {
    void context.close()
  }
}
