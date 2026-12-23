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
  let chunks: Blob[] = []
  let startedAt = 0

  const release = () => {
    stream?.getTracks().forEach((track) => track.stop())
    stream = null
    recorder = null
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
        chunks = []
        recorder.ondataavailable = (event) => chunks.push(event.data)
        recorder.start()
        startedAt = Date.now()
        return 'recording'
      } catch {
        release()
        return 'unsupported'
      }
    },
    stop() {
      const active = recorder
      if (!active) return Promise.resolve({ blob: new Blob(), seconds: 0 })
      recorder = null
      const seconds = (Date.now() - startedAt) / 1000
      return new Promise((resolve) => {
        active.onstop = () => {
          release()
          resolve({ blob: new Blob(chunks, { type: active.mimeType }), seconds })
        }
        active.stop()
      })
    },
  }
}
