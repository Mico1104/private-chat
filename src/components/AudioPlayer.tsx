import { useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { formatDuration } from '../lib/media'

type AudioPlayerProps = {
  src: string
  durationMs?: number | null
  tone: 'mine' | 'theirs'
}

export default function AudioPlayer({ src, durationMs, tone }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [total, setTotal] = useState((durationMs ?? 0) / 1000)

  const toggle = () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) void audio.play()
    else audio.pause()
  }

  const seek = (event: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current
    if (!audio || !Number.isFinite(audio.duration)) return
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    audio.currentTime = ratio * audio.duration
  }

  const mine = tone === 'mine'
  const ratio = total > 0 ? Math.min(1, current / total) : 0

  return (
    <div className="flex w-56 items-center gap-2 py-1">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        className="hidden"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false)
          setCurrent(0)
        }}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => {
          if (Number.isFinite(event.currentTarget.duration)) {
            setTotal(event.currentTarget.duration)
          }
        }}
      />
      <button
        onClick={toggle}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          mine ? 'bg-black/20 text-ink' : 'bg-app text-love-400'
        }`}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>
      <div className="min-w-0 flex-1">
        <div
          onClick={seek}
          className={`h-1.5 cursor-pointer overflow-hidden rounded-full ${
            mine ? 'bg-black/25' : 'bg-app/70'
          }`}
          role="slider"
          aria-label="Voice note progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(ratio * 100)}
        >
          <div
            className={`h-full rounded-full ${mine ? 'bg-ink' : 'bg-love-400'}`}
            style={{ width: `${ratio * 100}%` }}
          />
        </div>
        <div
          className={`mt-1 flex justify-between text-[10px] tabular-nums ${
            mine ? 'text-ink/70' : 'text-muted'
          }`}
        >
          <span>{formatDuration(current * 1000)}</span>
          <span>{formatDuration(total * 1000)}</span>
        </div>
      </div>
    </div>
  )
}
