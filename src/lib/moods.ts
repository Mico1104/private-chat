export const MOODS = [
  { key: 'missing_you', label: 'Missing you', emoji: '💗' },
  { key: 'busy_work', label: 'Busy at work', emoji: '💼' },
  { key: 'hungry', label: 'Hungry', emoji: '🍜' },
  { key: 'sleepy', label: 'Sleepy', emoji: '😴' },
  { key: 'happy', label: 'Happy', emoji: '☀️' },
  { key: 'thinking', label: 'Thinking of you', emoji: '💭' },
] as const

export function moodOf(key: string | null | undefined) {
  return MOODS.find((mood) => mood.key === key)
}
