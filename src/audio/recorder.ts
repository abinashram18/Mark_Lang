export interface Take {
  blob: Blob
  seconds: number
}

export interface Recorder {
  start(): Promise<'recording' | 'denied' | 'unsupported'>
  stop(): Promise<Take>
}

const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']

export function createRecorder(): Recorder {
  let recorder: MediaRecorder | null = null
  let stream: MediaStream | null = null
  let finished: Promise<Take> | null = null

  const release = () => {
    stream?.getTracks().forEach((track) => track.stop())
    stream = null
    recorder = null
  }

  /** Listens from the start: a phone call can end the recording before anyone presses Stop. */
  function collect(active: MediaRecorder, microphone: MediaStream): Promise<Take> {
    const chunks: Blob[] = []
    const startedAt = Date.now()
    active.ondataavailable = (event) => chunks.push(event.data)
    return new Promise((resolve) => {
      active.onstop = () => {
        const seconds = (Date.now() - startedAt) / 1000
        microphone.getTracks().forEach((track) => track.stop())
        resolve({ blob: new Blob(chunks, { type: active.mimeType }), seconds })
      }
    })
  }

  return {
    async start() {
      if (!globalThis.navigator?.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return 'unsupported'
      release()
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      } catch {
        return 'denied'
      }
      try {
        const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported(type))
        recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
        finished = collect(recorder, stream)
        recorder.start()
        return 'recording'
      } catch {
        release()
        return 'unsupported'
      }
    },
    stop() {
      const take = finished
      if (!take) return Promise.resolve({ blob: new Blob(), seconds: 0 })
      finished = null
      if (recorder && recorder.state !== 'inactive') recorder.stop()
      recorder = null
      stream = null
      return take
    },
  }
}
