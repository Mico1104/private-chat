export const VAULT_TRIGGERS = [
  'you miss me',
  'you had a rough day',
  "you can't sleep",
  'you need a smile',
  'you feel far away',
  'you need a hug',
] as const

export function triggerText(label: string) {
  return `Open when ${label}`
}

export function formatCountdown(target: string, now = Date.now()) {
  const time = new Date(target).getTime()
  if (!Number.isFinite(time)) return ''
  const diff = time - now
  if (diff <= 0) return 'Ready to open'

  const totalMinutes = Math.ceil(diff / 60_000)
  const days = Math.floor(totalMinutes / 1440)
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const minutes = totalMinutes % 60

  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

export function formatUnlockDate(value: string) {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return value
  return date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}
