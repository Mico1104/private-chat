import { useEffect, useRef, useState } from 'react'
import { Mic, Square, Trash2 } from 'lucide-react'
import { formatDuration } from '../lib/media'

type VoiceRecorderProps = {
  onRecorded: (file: File, durationMs: number) => Promise<void> | void
  onError?: (message: string) => void
  onRecordingChange?: (recording: boolean) => void
  disabled?: boolean
}

const MAX_RECORDING_MS = 5 * 60_000

const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
]

function extensionForMime(mime: string) {
  if (mime.includes('mp4')) return 'm4a'
  if (mime.includes('ogg')) return 'ogg'
  if (mime.includes('wav')) return 'wav'
  return 'webm'
}

export default function VoiceRecorder({
  onRecorded,
  onError,
  onRecordingChange,
  disabled,
}: VoiceRecorderProps) {
  const [recording, setRecording] = useState(false)
  const [saving, setSaving] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const startedAtRef = useRef(0)
  const timerRef = useRef<number | null>(null)
  const cancelledRef = useRef(false)
  const onRecordedRef = useRef(onRecorded)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    onRecordedRef.current = onRecorded
    onErrorRef.current = onError
  })

  useEffect(() => {
    onRecordingChange?.(recording)
  }, [recording, onRecordingChange])

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  const releaseStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }

  const finish = async (mimeType: string) => {
    clearTimer()
    releaseStream()
    setRecording(false)

    if (cancelledRef.current) {
      chunksRef.current = []
      setElapsed(0)
      return
    }

    const durationMs = Date.now() - startedAtRef.current
    const type = (mimeType || 'audio/webm').split(';')[0]
    const blob = new Blob(chunksRef.current, { type })
    chunksRef.current = []
    if (blob.size === 0) {
      setElapsed(0)
      return
    }

    const file = new File([blob], `voice-note.${extensionForMime(type)}`, { type })
    setSaving(true)
    try {
      await onRecordedRef.current(file, durationMs)
    } finally {
      setSaving(false)
      setElapsed(0)
    }
  }

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onErrorRef.current?.('Voice notes are not supported in this browser')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = MIME_CANDIDATES.find((type) =>
        MediaRecorder.isTypeSupported?.(type),
      )
      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      )

      chunksRef.current = []
      cancelledRef.current = false
      streamRef.current = stream
      recorderRef.current = recorder

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        void finish(recorder.mimeType)
      }

      recorder.start(250)
      startedAtRef.current = Date.now()
      setElapsed(0)
      setRecording(true)
      timerRef.current = window.setInterval(() => {
        const value = Date.now() - startedAtRef.current
        setElapsed(value)
        if (value >= MAX_RECORDING_MS) recorder.stop()
      }, 200)
    } catch (err) {
      console.error('Could not start recording:', err)
      releaseStream()
      onErrorRef.current?.('Microphone access is needed to record a voice note')
    }
  }

  const stop = () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }

  const cancel = () => {
    cancelledRef.current = true
    stop()
  }

  // Stop the microphone if the component unmounts mid-recording.
  useEffect(() => {
    return () => {
      clearTimer()
      cancelledRef.current = true
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
      releaseStream()
    }
  }, [])

  if (recording) {
    return (
      <div className="flex items-center gap-2">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-love-500" />
        <span className="min-w-10 text-sm tabular-nums text-ink">
          {formatDuration(elapsed)}
        </span>
        <button
          onClick={cancel}
          className="rounded-full border border-line p-2.5 text-muted hover:text-rose"
          aria-label="Cancel recording"
        >
          <Trash2 className="h-5 w-5" />
        </button>
        <button
          onClick={stop}
          className="rounded-full bg-love-500 p-2.5 text-ink hover:bg-love-400"
          aria-label="Send voice note"
        >
          <Square className="h-5 w-5" />
        </button>
      </div>
    )
  }

  return (
    <button
      onClick={() => void start()}
      disabled={disabled || saving}
      className="rounded-full border border-line p-2.5 text-muted hover:text-rose disabled:cursor-not-allowed disabled:opacity-40"
      aria-label="Record a voice note"
      title="Record a voice note"
    >
      <Mic className="h-5 w-5" />
    </button>
  )
}
