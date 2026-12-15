import { Heart, Pencil } from 'lucide-react'
import type { LoveFrame } from '../store/useChatStore'

type LoveFrameCardProps = {
  loveFrame: LoveFrame
  onEdit: () => void
}

export default function LoveFrameCard({ loveFrame, onEdit }: LoveFrameCardProps) {
  return (
    <section className="animate-rise-in relative overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_30px_80px_-40px_rgba(225,29,72,0.65)]">
      <div className="relative aspect-[4/5] w-full sm:aspect-[16/11]">
        <img
          src={loveFrame.imageUrl}
          alt="Our love frame"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: loveFrame.position }}
          decoding="async"
        />
        {/* Warm midnight wash keeps the quote legible on any photo. */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F0A0E] via-[#0F0A0E]/55 to-[#0F0A0E]/10" />
        <div className="absolute inset-0 ring-1 ring-inset ring-white/5" />

        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/35 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-love-100 backdrop-blur">
            <Heart className="h-3.5 w-3.5 fill-love-400 text-love-400" />
            Our love frame
          </span>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/35 px-3 py-1.5 text-xs font-medium text-ink backdrop-blur transition hover:border-love-500 hover:bg-love-600"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit Love Frame
          </button>
        </div>

        <figure className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
          <blockquote className="font-serif text-2xl leading-snug text-ink drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)] sm:text-3xl">
            “{loveFrame.quote}”
          </blockquote>
          <figcaption className="mt-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
            <span className="h-px w-6 bg-gold/60" />
            {loveFrame.author}
          </figcaption>
        </figure>
      </div>
    </section>
  )
}
