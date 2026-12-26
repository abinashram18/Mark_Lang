// Small generated tones, so the app ships no sound files.
const TUNES = {
  ok: [523, 784],
  soft: [330],
  done: [523, 659, 1047],
  power: [196, 294, 440, 659, 988, 1319],
}

let context: AudioContext | null = null

export function playSfx(kind: keyof typeof TUNES, enabled: boolean): void {
  if (!enabled || typeof AudioContext === 'undefined') return
  try {
    context ??= new AudioContext()
    void context.resume()
    TUNES[kind].forEach((frequency, i) => {
      const at = context!.currentTime + i * 0.11
      const tone = context!.createOscillator()
      const volume = context!.createGain()
      tone.type = 'triangle'
      tone.frequency.value = frequency
      volume.gain.setValueAtTime(0.12, at)
      volume.gain.exponentialRampToValueAtTime(0.001, at + 0.18)
      tone.connect(volume).connect(context!.destination)
      tone.start(at)
      tone.stop(at + 0.2)
    })
  } catch {
    // A phone that refuses audio must not stop the lesson.
  }
}
