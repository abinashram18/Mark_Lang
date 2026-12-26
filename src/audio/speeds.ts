/** Each voice's speed, kept on the phone. Losing it only means the lips are learned again. */
export const voiceSpeeds = {
  get(tag: string): number | undefined {
    try {
      return Number(localStorage.getItem(`mozhi-voice-speed-${tag}`)) || undefined
    } catch {
      return undefined
    }
  },
  set(tag: string, unit: number): void {
    try {
      localStorage.setItem(`mozhi-voice-speed-${tag}`, String(Math.round(unit)))
    } catch {
      // Private browsing can refuse; nothing else depends on it.
    }
  },
}
