import { useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Lock, Send, Sparkles } from 'lucide-react'
import { useDailyPrompt } from '../hooks/useDailyPrompt'
import type { Profile } from '../hooks/useChatRoom'
import { formatPromptDate } from '../lib/prompts'
import { partnerPronouns } from '../lib/pronouns'

type DailyPromptPanelProps = {
  user: User
  profiles: Record<string, Profile>
}

function nameOf(profile: Profile | undefined, fallback = 'Your person') {
  return profile?.display_name ?? profile?.email ?? fallback
}

export default function DailyPromptPanel({ user, profiles }: DailyPromptPanelProps) {
  const { today, prompt, answers, loading, submit } = useDailyPrompt(user)
  const partnerAnswer = answers.find((answer) => answer.user_id !== user.id)
  const pronouns = partnerPronouns(
    profiles[user.id]?.gender,
    partnerAnswer ? profiles[partnerAnswer.user_id]?.gender : null,
  )
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const todayAnswers = useMemo(
    () => answers.filter((answer) => answer.prompt_key === today),
    [answers, today],
  )
  const mine = todayAnswers.find((answer) => answer.user_id === user.id)
  const theirs = todayAnswers.find((answer) => answer.user_id !== user.id)
  const revealed = Boolean(mine && theirs)

  const history = useMemo(() => {
    const groups = new Map<string, typeof answers>()
    for (const answer of answers) {
      if (answer.prompt_key === today) continue
      const group = groups.get(answer.prompt_key) ?? []
      group.push(answer)
      groups.set(answer.prompt_key, group)
    }
    return [...groups.entries()]
      .filter(([, group]) => group.some((answer) => answer.user_id === user.id))
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 8)
  }, [answers, today, user.id])

  const handleSubmit = async () => {
    setError('')
    setSaving(true)
    try {
      await submit(draft)
      setDraft('')
      setEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not seal your answer')
    } finally {
      setSaving(false)
    }
  }

  const showEditor = !mine || editing

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-semibold text-ink">Daily question</h3>
        <p className="text-xs text-muted">
          You only see each other&apos;s answers once you have both replied.
        </p>
      </div>

      <div className="rounded-xl border border-love-700/60 bg-love-900/20 p-3">
        <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-love-200">
          <Sparkles className="h-3.5 w-3.5" />
          {formatPromptDate(today)}
        </div>
        <p className="mt-2 text-base font-medium leading-snug text-ink">{prompt}</p>

        {loading && <p className="mt-3 text-xs text-muted">Loading your answers…</p>}

        {!loading && showEditor && (
          <div className="mt-3 space-y-2">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Write your answer…"
              className="w-full resize-none rounded-lg border border-line bg-app px-3 py-2 text-sm text-ink outline-none focus:border-rose"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] text-muted">
                {editing
                  ? `Still hidden from ${pronouns.object} until you both answer.`
                  : ''}
              </span>
              <button
                onClick={() => void handleSubmit()}
                disabled={saving || !draft.trim()}
                className="flex items-center gap-1 rounded-lg bg-bubble px-3 py-1.5 text-sm font-medium text-ink hover:bg-rose disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {saving ? 'Sealing…' : mine ? 'Update' : 'Seal my answer'}
              </button>
            </div>
          </div>
        )}

        {error && <p className="mt-2 text-sm text-rose">{error}</p>}

        {mine && !editing && (
          <div className="mt-3 space-y-2">
            <div className="rounded-lg bg-app/70 px-3 py-2">
              <p className="text-[10px] font-medium uppercase tracking-wide text-muted">
                You
              </p>
              <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-ink">
                {mine.answer}
              </p>
            </div>

            {revealed ? (
              <div className="rounded-lg border border-love-700/60 bg-surface/70 px-3 py-2">
                <p className="text-[10px] font-medium uppercase tracking-wide text-love-200">
                  {nameOf(profiles[theirs!.user_id])}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-ink">
                  {theirs!.answer}
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-line px-3 py-2 text-xs text-muted">
                <span className="flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" />
                  Waiting for {nameOf(theirs ? profiles[theirs.user_id] : undefined)} to answer…
                </span>
                <button
                  onClick={() => {
                    setDraft(mine.answer)
                    setEditing(true)
                  }}
                  className="shrink-0 text-rose hover:underline"
                >
                  Edit
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
          Past questions
        </h4>
        {history.length === 0 && (
          <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-xs text-muted">
            Once you both answer a daily question, it will show up here.
          </p>
        )}
        <div className="space-y-2">
          {history.map(([key, group]) => {
            const mineAnswer = group.find((answer) => answer.user_id === user.id)
            const theirAnswer = group.find((answer) => answer.user_id !== user.id)
            return (
              <details
                key={key}
                className="rounded-lg border border-line bg-surface px-3 py-2"
              >
                <summary className="cursor-pointer text-xs text-muted">
                  {formatPromptDate(key)} · {group[0]?.prompt_text}
                </summary>
                <div className="mt-2 space-y-1.5">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-muted">You</p>
                    <p className="whitespace-pre-wrap break-words text-sm text-ink">
                      {mineAnswer?.answer}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wide text-love-200">
                      {nameOf(theirAnswer ? profiles[theirAnswer.user_id] : undefined)}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm text-ink">
                      {theirAnswer?.answer ?? 'Not answered yet.'}
                    </p>
                  </div>
                </div>
              </details>
            )
          })}
        </div>
      </div>
    </div>
  )
}
