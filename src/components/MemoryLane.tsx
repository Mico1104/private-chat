import { useRef, useState, type ChangeEvent } from 'react'
import {
  CalendarDays,
  Heart,
  ImagePlus,
  Loader2,
  MessageCircle,
  Plus,
  X,
} from 'lucide-react'
import { photoToDataUrl } from '../lib/image'
import { useChatStore, type Memory } from '../store/useChatStore'

function formatDate(value: string) {
  const date = new Date(`${value}T12:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

export default function MemoryLane() {
  const memories = useChatStore((state) => state.memories)
  const toggleLikeMemory = useChatStore((state) => state.toggleLikeMemory)
  const setActiveTab = useChatStore((state) => state.setActiveTab)
  const [adding, setAdding] = useState(false)
  const [previewId, setPreviewId] = useState<string | null>(null)

  const preview = previewId
    ? memories.find((memory) => memory.id === previewId) ?? null
    : null

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl px-4 pb-10 pt-6">
        <div className="animate-rise-in flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">
              Our little world
            </p>
            <h1 className="font-serif text-3xl text-ink">Memory Lane</h1>
            <p className="mt-1 text-sm text-muted">
              Every tiny moment worth keeping.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-love-600 px-4 py-2.5 text-sm font-semibold text-ink shadow-lg shadow-love-950/50 transition hover:bg-rose"
          >
            <Plus className="h-4 w-4" />
            Add Memory
          </button>
        </div>

        {memories.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-line bg-surface/60 p-10 text-center">
            <Heart className="mx-auto h-8 w-8 text-love-500" />
            <h2 className="mt-3 font-serif text-xl text-ink">No memories yet</h2>
            <p className="mt-1 text-sm text-muted">
              Add your first photo and start your little archive of us.
            </p>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-love-700 px-4 py-2 text-sm font-medium text-rose transition hover:bg-love-600/15"
            >
              <ImagePlus className="h-4 w-4" />
              Add a memory
            </button>
          </div>
        ) : (
          <div className="mt-5 columns-2 gap-3 [column-fill:_balance]">
            {memories.map((memory, index) => (
              <div key={memory.id} className="mb-3 break-inside-avoid">
                <button
                  type="button"
                  onClick={() => setPreviewId(memory.id)}
                  className="group relative block w-full overflow-hidden rounded-2xl border border-line bg-surface text-left transition hover:border-love-700"
                >
                  <div className={index % 2 === 0 ? 'aspect-[3/4]' : 'aspect-square'}>
                    <img
                      src={memory.imageUrl}
                      alt={memory.title}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F0A0E] via-[#0F0A0E]/25 to-transparent" />
                  {memory.liked && (
                    <span className="absolute right-2 top-2 rounded-full bg-black/45 p-1.5 backdrop-blur">
                      <Heart className="h-3.5 w-3.5 fill-love-400 text-love-400" />
                    </span>
                  )}
                  <div className="absolute inset-x-0 bottom-0 p-3">
                    <p className="truncate text-sm font-semibold text-ink">
                      {memory.title}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[10px] text-muted">
                      <CalendarDays className="h-3 w-3" />
                      {formatDate(memory.date)}
                    </p>
                  </div>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {adding && (
        <AddMemoryModal
          onClose={() => setAdding(false)}
          onAdded={() => setAdding(false)}
        />
      )}

      {preview && (
        <MemoryPreview
          memory={preview}
          onToggleLike={() => toggleLikeMemory(preview.id)}
          onTalkInChat={() => {
            setPreviewId(null)
            setActiveTab('chat')
          }}
          onClose={() => setPreviewId(null)}
        />
      )}
    </div>
  )
}

type AddMemoryModalProps = {
  onClose: () => void
  onAdded: () => void
}

function AddMemoryModal({ onClose, onAdded }: AddMemoryModalProps) {
  const addMemory = useChatStore((state) => state.addMemory)
  const [imageUrl, setImageUrl] = useState('')
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(todayIso)
  const [caption, setCaption] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    setBusy(true)
    try {
      setImageUrl(await photoToDataUrl(file, 1200))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not use that photo')
    } finally {
      setBusy(false)
    }
  }

  const handleSave = () => {
    if (!imageUrl) {
      setError('Add a photo from your phone first')
      return
    }
    addMemory({
      imageUrl,
      title: title.trim() || 'A little memory',
      date,
      caption: caption.trim(),
    })
    onAdded()
  }

  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-black/75 backdrop-blur-sm">
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-3xl border border-line bg-surface p-5 shadow-2xl sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
                New memory
              </p>
              <h2 className="font-serif text-2xl text-ink">Add a Memory</h2>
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
            className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-line bg-app text-muted transition hover:border-love-700 disabled:opacity-60"
          >
            {imageUrl ? (
              <img
                src={imageUrl}
                alt="Memory preview"
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <span className="flex flex-col items-center gap-2">
                <ImagePlus className="h-7 w-7" />
                <span className="text-xs font-medium">Choose a photo</span>
              </span>
            )}
            {busy && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/50">
                <Loader2 className="h-6 w-6 animate-spin text-rose" />
              </span>
            )}
          </button>

          <label className="mt-4 block text-xs font-medium text-muted" htmlFor="memory-title">
            Title
          </label>
          <input
            id="memory-title"
            value={title}
            maxLength={70}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Our first sunset"
            className="mt-1 w-full rounded-xl border border-line bg-app px-3 py-2.5 text-sm text-ink placeholder:text-muted/70 outline-none focus:border-rose"
          />

          <label className="mt-3 block text-xs font-medium text-muted" htmlFor="memory-date">
            Date
          </label>
          <input
            id="memory-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="mt-1 w-full rounded-xl border border-line bg-app px-3 py-2.5 text-sm text-ink outline-none focus:border-rose"
          />

          <label className="mt-3 block text-xs font-medium text-muted" htmlFor="memory-caption">
            Short note
          </label>
          <textarea
            id="memory-caption"
            value={caption}
            rows={3}
            maxLength={220}
            onChange={(event) => setCaption(event.target.value)}
            placeholder="What made this moment ours?"
            className="mt-1 w-full resize-none rounded-xl border border-line bg-app px-3 py-2.5 text-sm text-ink placeholder:text-muted/70 outline-none focus:border-rose"
          />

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
              Save memory
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

type MemoryPreviewProps = {
  memory: Memory
  onToggleLike: () => void
  onTalkInChat: () => void
  onClose: () => void
}

function MemoryPreview({
  memory,
  onToggleLike,
  onTalkInChat,
  onClose,
}: MemoryPreviewProps) {
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-black/85 backdrop-blur-sm">
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl">
          <div className="relative bg-black">
            <img
              src={memory.imageUrl}
              alt={memory.title}
              className="max-h-[55vh] w-full object-contain"
            />
            <button
              type="button"
              onClick={onClose}
              className="absolute right-3 top-3 rounded-full bg-black/50 p-2 text-ink backdrop-blur transition hover:bg-black/70"
              aria-label="Close memory"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
              {formatDate(memory.date)}
            </p>
            <h2 className="mt-1 font-serif text-2xl text-ink">{memory.title}</h2>
            {memory.caption && (
              <p className="mt-2 text-sm leading-relaxed text-muted">{memory.caption}</p>
            )}

            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleLike}
                className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
                  memory.liked
                    ? 'border-love-500 bg-love-600/20 text-love-300'
                    : 'border-line text-muted hover:border-love-700 hover:text-rose'
                }`}
                aria-label={memory.liked ? 'Unlike memory' : 'Like memory'}
                aria-pressed={memory.liked}
              >
                <Heart
                  className={`h-5 w-5 ${memory.liked ? 'fill-love-400 text-love-400' : ''}`}
                />
              </button>
              <button
                type="button"
                onClick={onTalkInChat}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-love-600 px-4 py-3 text-sm font-semibold text-ink shadow-lg shadow-love-950/60 transition hover:bg-rose"
              >
                <MessageCircle className="h-4 w-4" />
                Talk about this in Chat
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
