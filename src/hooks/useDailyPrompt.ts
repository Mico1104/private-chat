import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { localDateKey, promptForDate } from '../lib/prompts'

export type PromptAnswer = {
  prompt_key: string
  prompt_text: string
  user_id: string
  answer: string
  created_at: string
}

export function useDailyPrompt(user: User | null) {
  const [today] = useState(() => localDateKey())
  const [prompt] = useState(() => promptForDate(today))
  const [answers, setAnswers] = useState<PromptAnswer[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('prompt_answers')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(300)

    if (error) {
      console.error('Could not load prompt answers:', error)
      return
    }
    setAnswers((data ?? []) as PromptAnswer[])
  }, [])

  useEffect(() => {
    if (!user) return
    let cancelled = false

    const run = async () => {
      await load()
      if (!cancelled) setLoading(false)
    }
    void run()

    // Realtime applies RLS to each row, so the partner's answer only arrives
    // once it is allowed to be revealed. Refetch on any change to pick it up.
    const channel = supabase
      .channel(`prompts-room-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'prompt_answers' },
        () => {
          void load()
        },
      )
      .subscribe()

    return () => {
      cancelled = true
      void supabase.removeChannel(channel)
    }
  }, [user, load])

  const submit = useCallback(
    async (text: string) => {
      if (!user) throw new Error('You need to be signed in')
      const answer = text.trim()
      if (!answer) throw new Error('Write an answer first')

      const { data, error } = await supabase
        .from('prompt_answers')
        .upsert(
          {
            prompt_key: today,
            prompt_text: prompt,
            user_id: user.id,
            answer,
          },
          { onConflict: 'prompt_key,user_id' },
        )
        .select()
        .single()

      if (error) throw error
      const row = data as PromptAnswer
      setAnswers((prev) => [
        row,
        ...prev.filter(
          (item) => !(item.prompt_key === today && item.user_id === user.id),
        ),
      ])
    },
    [user, today, prompt],
  )

  return { today, prompt, answers, loading, submit }
}
