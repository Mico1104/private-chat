import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Eye, EyeOff, ImageOff, Loader2, X } from 'lucide-react'
import { useSignedUrl } from '../hooks/useSignedUrl'
import type { MessageRow } from '../hooks/useChatRoom'
import AudioPlayer from './AudioPlayer'

type MessageMediaProps = {
  message: MessageRow
  isMine: boolean
  onViewOnceOpened: (messageId: string, path: string) => void
}

export default function MessageMedia({
  message,
  isMine,
  onViewOnceOpened,
}: MessageMediaProps) {
  const path = message.media_path
  const { url, failed } = useSignedUrl(path)
  const [open, setOpen] = useState(false)
  const openedRef = useRef(false)

  useEffect(() => {
    if (!open) openedRef.current = false
  }, [open])

  if (!path) return <Placeholder icon={<ImageOff className="h-4 w-4" />} label="Media unavailable" />

  if (message.kind === 'audio') {
    if (failed) return <Placeholder icon={<ImageOff className="h-4 w-4" />} label="Voice note unavailable" />
    if (!url) return <Loading />
    return (
      <AudioPlayer
        src={url}
        durationMs={message.media_duration_ms}
        tone={isMine ? 'mine' : 'theirs'}
      />
    )
  }

  if (message.kind === 'video') {
    if (failed) return <Placeholder icon={<ImageOff className="h-4 w-4" />} label="Video unavailable" />
    if (!url) return <Loading />
    return (
      <video
        src={url}
        controls
        playsInline
        className="max-h-72 w-64 max-w-full rounded-lg bg-black"
      />
    )
  }

  // Images (including view-once photos).
  // Keep the viewer mounted while it is open, even after the message is marked
  // as viewed, so the photo doesn't vanish the instant it is opened.
  if (message.view_once && message.viewed_at && !open) {
    return <Placeholder icon={<EyeOff className="h-4 w-4" />} label="Opened" />
  }
  if (failed) return <Placeholder icon={<ImageOff className="h-4 w-4" />} label="Photo unavailable" />
  if (!url) return <Loading />

  const isViewOnceRecipient = Boolean(message.view_once) && !isMine

  return (
    <>
      <div className="relative w-64 max-w-full overflow-hidden rounded-lg">
        <img
          src={url}
          alt={message.view_once ? 'View-once photo' : 'Photo'}
          draggable={false}
          onClick={() => setOpen(true)}
          className={`max-h-72 w-full cursor-pointer object-cover ${
            isViewOnceRecipient ? 'scale-110 blur-2xl' : ''
          }`}
        />
        {message.view_once && (
          <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded-full bg-love-700/80 px-2 py-0.5 text-[10px] font-medium text-ink">
            <EyeOff className="h-3 w-3" /> View once
          </span>
        )}
        {isViewOnceRecipient && (
          <button
            onClick={() => setOpen(true)}
            className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-ink-950/40 text-ink"
            aria-label="Open view-once photo"
          >
            <Eye className="h-6 w-6" />
            <span className="text-xs font-medium">Tap to view</span>
          </button>
        )}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-ink-950/95 p-4"
          onClick={() => setOpen(false)}
        >
          <div className="flex justify-end">
            <button
              className="rounded-full p-2 text-ink/80 hover:bg-white/10 hover:text-ink"
              aria-label="Close photo"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <img
              src={url}
              alt="Photo"
              className="max-h-full max-w-full object-contain"
              onClick={(event) => event.stopPropagation()}
              onLoad={() => {
                if (isViewOnceRecipient && !openedRef.current) {
                  openedRef.current = true
                  onViewOnceOpened(message.id, path)
                }
              }}
            />
          </div>
          {message.view_once && (
            <p className="pb-2 text-center text-xs text-muted">
              {isMine
                ? 'This photo was sent as view once.'
                : 'This photo disappears after it is viewed.'}
            </p>
          )}
        </div>
      )}
    </>
  )
}

function Loading() {
  return (
    <div className="flex items-center gap-2 py-2 text-xs opacity-70">
      <Loader2 className="h-4 w-4 animate-spin" /> Loading media…
    </div>
  )
}

function Placeholder({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2 py-1 text-xs opacity-80">
      {icon}
      {label}
    </div>
  )
}
