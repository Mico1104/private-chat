export type WouldYouRather = {
  question: string
  options: [string, string]
}

// One question per day, picked deterministically so both partners see the same
// card on the same date.
export const DAILY_PROMPTS: string[] = [
  'What is one thing we should do this weekend?',
  'What was the moment you knew you liked me?',
  'What is a small thing I do that always makes you smile?',
  'Where would you take me for a surprise day trip?',
  'What song reminds you of us, and why?',
  'What is your favourite memory of our first month together?',
  'What is one thing you want more of in our relationship?',
  'What is a meal you would love us to cook together?',
  'What is the best compliment you have ever received from me?',
  'If we had a free weekend and no budget limit, what would we do?',
  'What is something you are proud of that you have not told me yet?',
  'What is one tiny habit of mine you find adorable?',
  'What is a place you want us to watch the sunset from?',
  'What would your perfect lazy Sunday with me look like?',
  'What is one thing you are looking forward to this month?',
  'What is the nicest thing someone has done for you lately?',
  'What is a film or show we should watch together next?',
  'What is something you want to learn, and how can I help?',
  'What is your favourite way to be comforted after a hard day?',
  'What is a smell that instantly makes you think of home?',
  'What is the most fun we have had in the last three months?',
  'What is one promise you want us to keep this year?',
  'What is a dream you have not shared with many people?',
  'What is the best gift you have ever given someone?',
  'What does a perfect date night look like to you right now?',
  'What is something small I could do more often to make you feel loved?',
  'What is a childhood memory that still makes you laugh?',
  'What is one thing you would like us to try for the first time?',
  'What is your favourite photo of us, and what do you remember about that day?',
  'What is something you appreciate about the way we handle disagreements?',
  'What is a future version of us that you like to imagine?',
  'What is the most romantic thing you have ever wanted to do?',
  'What is one word you would use to describe us right now?',
  'What is a tiny tradition you would like us to start?',
  'What is something you are grateful for today?',
  'What is the best advice we have received as a couple?',
]

export const WOULD_YOU_RATHER: WouldYouRather[] = [
  {
    question: 'A lazy Sunday in bed or a spontaneous road trip?',
    options: ['Lazy Sunday in bed', 'Spontaneous road trip'],
  },
  {
    question: 'Cook dinner together or order in and watch a film?',
    options: ['Cook dinner together', 'Order in and watch a film'],
  },
  {
    question: 'A cosy cabin in the rain or a beach in the sun?',
    options: ['Cosy cabin in the rain', 'Beach in the sun'],
  },
  {
    question: 'Breakfast in bed or a late-night dessert run?',
    options: ['Breakfast in bed', 'Late-night dessert run'],
  },
  {
    question: 'A big party with friends or a quiet night just us?',
    options: ['Big party with friends', 'Quiet night just us'],
  },
  {
    question: 'Receive a long love letter or a surprise voice note?',
    options: ['Long love letter', 'Surprise voice note'],
  },
  {
    question: 'Matching outfits for a day or a secret inside joke?',
    options: ['Matching outfits', 'Secret inside joke'],
  },
  {
    question: 'A planned anniversary dinner or a random Tuesday surprise?',
    options: ['Planned anniversary dinner', 'Random Tuesday surprise'],
  },
  {
    question: 'Slow dance in the kitchen or sing badly in the car?',
    options: ['Slow dance in the kitchen', 'Sing badly in the car'],
  },
  {
    question: 'A photo wall of memories or a jar of little notes?',
    options: ['Photo wall of memories', 'Jar of little notes'],
  },
  {
    question: 'Wake up early for sunrise or stay up late for stars?',
    options: ['Wake up early for sunrise', 'Stay up late for stars'],
  },
  {
    question: 'A pet dog or a pet cat (in our imaginary house)?',
    options: ['A pet dog', 'A pet cat'],
  },
  {
    question: 'A weekend with no phones or a weekend with no plans?',
    options: ['No phones', 'No plans'],
  },
  {
    question: 'Give a massage or get a massage?',
    options: ['Give a massage', 'Get a massage'],
  },
  {
    question: 'A surprise gift or a surprise trip?',
    options: ['Surprise gift', 'Surprise trip'],
  },
  {
    question: 'Grow old in a city flat or a house by the sea?',
    options: ['City flat', 'House by the sea'],
  },
  {
    question: 'Karaoke night or board game night?',
    options: ['Karaoke night', 'Board game night'],
  },
  {
    question: 'A picnic in the park or a museum afternoon?',
    options: ['Picnic in the park', 'Museum afternoon'],
  },
  {
    question: 'Always know what I am thinking or always know how I feel?',
    options: ['Know what I am thinking', 'Know how I feel'],
  },
  {
    question: 'One perfect day together or a hundred ordinary happy ones?',
    options: ['One perfect day', 'A hundred ordinary days'],
  },
]

const DAY_MS = 86_400_000

export function localDateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function promptForDate(key: string) {
  const time = new Date(`${key}T00:00:00`).getTime()
  const day = Number.isFinite(time) ? Math.floor(time / DAY_MS) : 0
  const index = ((day % DAILY_PROMPTS.length) + DAILY_PROMPTS.length) % DAILY_PROMPTS.length
  return DAILY_PROMPTS[index]
}

export function randomWouldYouRather(excludeQuestion?: string) {
  const pool =
    excludeQuestion && WOULD_YOU_RATHER.length > 1
      ? WOULD_YOU_RATHER.filter((item) => item.question !== excludeQuestion)
      : WOULD_YOU_RATHER
  return pool[Math.floor(Math.random() * pool.length)]
}

export function formatPromptDate(key: string) {
  const date = new Date(`${key}T00:00:00`)
  if (!Number.isFinite(date.getTime())) return key
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}
