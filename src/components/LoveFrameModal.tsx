import { useRef, useState, type ChangeEvent } from 'react'
import { Camera, ImagePlus, Loader2, X } from 'lucide-react'
import { photoToDataUrl } from '../lib/image'
import type { LoveFrame } from '../store/useChatStore'

type LoveFrameModalProps = {
  loveFrame: LoveFrame
  onSave: (data: Partial<LoveFrame>) => void
  onClose: () => void
}

function focusFromPosition(position: string) {
  const parts = position.split(' ')
  const vertical = Number.parseFloat(parts[1] ?? '')
  return Number.isFinite(vertical) ? Math.min(100, Math.max(0, vertical)) : 50
}

export default function LoveFrameModal({
  loveFrame,
  onSave,
  onClose,
}: LoveFrameModalProps) {
  const [imageUrl, setImageUrl] = useState(loveFrame.imageUrl)
  const [quote, setQuote] = useState(loveFrame.quote)
  const [author, setAuthor] = useState(loveFrame.author)
  const [focus, setFocus] = useState(() => focusFromPosition(loveFrame.position))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const position = `50% ${focus}%`

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    setBusy(true)
    try {
      setImageUrl(await photoToDataUrl(file, 1600))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not use that photo')
    } finally {
      setBusy(false)
    }
  }

  const handleSave = () => {
    if (!imageUrl) {
      setError('Choose a photo for your love frame')
      return
    }
    if (!quote.trim()) {
      setError('Write a love quote')
      return
    }
    onSave({
      imageUrl,
      quote: quote.trim(),
      author: author.trim() || 'Us',
      position,
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-black/75 backdrop-blur-sm">
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-3xl border border-line bg-surface p-5 shadow-2xl sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
                Spotlight
              </p>
              <h2 className="font-serif text-2xl text-ink">Edit Love Frame</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-line/60 p-2 text-muted transition hover:bg-line hover:text-ink"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-line">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt="Love frame preview"
                className="h-48 w-full object-cover"
                style={{ objectPosition: position }}
              />
            ) : (
              <div className="flex h-48 w-full items-center justify-center bg-app text-muted">
                <ImagePlus className="h-7 w-7" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F0A0E]/80 to-transparent" />
            <p className="absolute inset-x-0 bottom-0 line-clamp-2 px-4 pb-3 font-serif text-sm text-ink">
              “{quote || 'Your quote appears here'}”
            </p>
            {busy && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                <Loader2 className="h-6 w-6 animate-spin text-rose" />
              </div>
            )}
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFile}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line py-2.5 text-sm font-medium text-muted transition hover:border-love-600 hover:text-ink disabled:opacity-60"
          >
            <Camera className="h-4 w-4" />
            Choose a photo from your phone
          </button>

          <label className="mt-4 block text-xs font-medium text-muted" htmlFor="love-quote">
            Love quote
          </label>
          <textarea
            id="love-quote"
            value={quote}
            maxLength={180}
            rows={3}
            onChange={(event) => {
              setQuote(event.target.value)
              setError('')
            }}
            placeholder="Every love story is beautiful, but ours is my favourite."
            className="mt-1 w-full resize-none rounded-xl border border-line bg-app px-3 py-2.5 text-sm text-ink placeholder:text-muted/70 outline-none focus:border-rose"
          />

          <label className="mt-3 block text-xs font-medium text-muted" htmlFor="love-author">
            Who said it?
          </label>
          <input
            id="love-author"
            value={author}
            maxLength={60}
            onChange={(event) => setAuthor(event.target.value)}
            placeholder="Us, or your favourite author"
            className="mt-1 w-full rounded-xl border border-line bg-app px-3 py-2.5 text-sm text-ink placeholder:text-muted/70 outline-none focus:border-rose"
          />

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Photo focus</span>
              <span>{focus}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={focus}
              onChange={(event) => setFocus(Number(event.target.value))}
              className="mt-2 w-full accent-love-600"
              aria-label="Photo vertical focus"
            />
          </div>

          {error && <p className="mt-3 text-sm text-rose">{error}</p>}

          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-line py-2.5 text-sm font-medium text-muted transition hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={busy}
              className="flex-1 rounded-xl bg-love-600 py-2.5 text-sm font-semibold text-ink shadow-lg shadow-love-950/60 transition hover:bg-rose disabled:opacity-60"
            >
              Save love frame
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
