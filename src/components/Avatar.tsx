type AvatarProps = {
  name: string
  src?: string | null
  size?: 'sm' | 'md' | 'lg'
  online?: boolean
  showStatus?: boolean
}

const sizeClasses = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-sm',
  lg: 'h-20 w-20 text-2xl',
}

const dotSizeClasses = {
  sm: 'h-2 w-2',
  md: 'h-2.5 w-2.5',
  lg: 'h-4 w-4',
}

function initials(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return '?'
  const parts = trimmed.split(/[\s@._-]+/).filter(Boolean)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase()
  }
  return trimmed.slice(0, 2).toUpperCase()
}

export default function Avatar({
  name,
  src,
  size = 'md',
  online,
  showStatus = false,
}: AvatarProps) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center rounded-full bg-bubble font-semibold text-ink ${sizeClasses[size]}`}
    >
      {src ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          decoding="async"
          className="h-full w-full rounded-full object-cover"
        />
      ) : (
        initials(name)
      )}
      {showStatus && (
        <span
          className={`absolute bottom-0 right-0 rounded-full border-2 border-surface ${
            dotSizeClasses[size]
          } ${online ? 'bg-rose' : 'bg-muted'}`}
        />
      )}
    </span>
  )
}
