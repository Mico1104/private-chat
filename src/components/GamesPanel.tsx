import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Gamepad2, Plus, RotateCcw, Trash2 } from 'lucide-react'
import {
  useGames,
  type GameSession,
  type TicTacToeState,
  type WouldYouRatherState,
} from '../hooks/useGames'
import type { Profile } from '../hooks/useChatRoom'
import { partnerPronouns } from '../lib/pronouns'

type GamesPanelProps = {
  user: User
  profiles: Record<string, Profile>
  partnerId: string | null
}

function nameOf(profile: Profile | undefined, fallback = 'Your person') {
  return profile?.display_name ?? profile?.email ?? fallback
}

export default function GamesPanel({ user, profiles, partnerId }: GamesPanelProps) {
  const {
    games,
    loading,
    startTicTacToe,
    playMove,
    resetTicTacToe,
    startWouldYouRather,
    vote,
    nextRound,
    deleteGame,
  } = useGames(user, partnerId)

  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const run = async (action: () => Promise<void>) => {
    setError('')
    setBusy(true)
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-semibold text-ink">Play together</h3>
        <p className="text-xs text-muted">
          Quick rounds that sync live, whenever you both have a minute.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => void run(startTicTacToe)}
          disabled={busy}
          className="flex flex-col items-center gap-1 rounded-xl border border-line bg-surface px-3 py-3 text-sm text-ink hover:border-love-600 disabled:opacity-60"
        >
          <span className="text-lg" aria-hidden>
            ⭕
          </span>
          New Tic-Tac-Toe
        </button>
        <button
          onClick={() => void run(startWouldYouRather)}
          disabled={busy}
          className="flex flex-col items-center gap-1 rounded-xl border border-line bg-surface px-3 py-3 text-sm text-ink hover:border-love-600 disabled:opacity-60"
        >
          <span className="text-lg" aria-hidden>
            🤔
          </span>
          Would You Rather
        </button>
      </div>

      {error && (
        <p className="rounded-lg border border-love-700 bg-love-900/30 px-3 py-2 text-sm text-rose">
          {error}
        </p>
      )}

      {loading && <p className="py-4 text-center text-sm text-muted">Dealing the cards…</p>}

      {!loading && games.length === 0 && (
        <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center">
          <Gamepad2 className="mx-auto h-6 w-6 text-muted" />
          <p className="mt-2 text-sm text-ink">No games yet.</p>
          <p className="mt-1 text-xs text-muted">
            Start a round above — your partner will see it instantly.
          </p>
        </div>
      )}

      <div className="space-y-3">
        {games.map((game) => (
          <div
            key={game.id}
            className="rounded-xl border border-line bg-surface p-3"
          >
            {game.game === 'tic_tac_toe' ? (
              <TicTacToeCard
                game={game}
                user={user}
                profiles={profiles}
                busy={busy}
                onMove={(index) => void run(() => playMove(game, index))}
                onReset={() => void run(() => resetTicTacToe(game))}
              />
            ) : (
              <WouldYouRatherCard
                game={game}
                user={user}
                profiles={profiles}
                busy={busy}
                onVote={(choice) => void run(() => vote(game, choice))}
                onNext={() => void run(() => nextRound(game))}
              />
            )}

            {game.created_by === user.id && (
              <div className="mt-2 flex justify-end">
                {confirmDelete === game.id ? (
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-muted">Remove this game?</span>
                    <button
                      onClick={() => setConfirmDelete(null)}
                      className="rounded-md px-2 py-1 text-muted hover:bg-line/60 hover:text-ink"
                    >
                      Keep
                    </button>
                    <button
                      onClick={() =>
                        void run(async () => {
                          await deleteGame(game)
                          setConfirmDelete(null)
                        })
                      }
                      className="rounded-md bg-love-700 px-2 py-1 text-ink hover:bg-love-600"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmDelete(game.id)}
                    className="flex items-center gap-1 text-[11px] text-muted hover:text-rose"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

type TicTacToeCardProps = {
  game: GameSession
  user: User
  profiles: Record<string, Profile>
  busy: boolean
  onMove: (index: number) => void
  onReset: () => void
}

function TicTacToeCard({
  game,
  user,
  profiles,
  busy,
  onMove,
  onReset,
}: TicTacToeCardProps) {
  const state = game.state as TicTacToeState
  const myMark = state.players?.X === user.id ? 'X' : 'O'
  const myTurn =
    (state.turn === user.id || (state.turn === null && myMark === 'O')) &&
    !state.winner
  const otherId = myMark === 'X' ? state.players?.O : state.players?.X
  const otherName = nameOf(profiles[otherId ?? ''], 'your person')

  let status: string
  if (state.winner === 'draw') {
    status = 'A draw — run it back?'
  } else if (state.winner === 'X' || state.winner === 'O') {
    status = `${state.winner === myMark ? 'You win!' : `${otherName} wins!`}`
  } else if (myTurn) {
    status = 'Your turn'
  } else {
    status = `Waiting for ${otherName}…`
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-semibold text-ink">Tic-Tac-Toe</p>
        <p className="text-[11px] text-muted">
          {status} · You are {myMark}
        </p>
      </div>

      <div className="mx-auto grid w-44 grid-cols-3 gap-1">
        {Array.from({ length: 9 }).map((_, index) => {
          const mark = state.board?.[index] ?? null
          const playable = myTurn && !mark && !busy
          return (
            <button
              key={index}
              onClick={() => onMove(index)}
              disabled={!playable}
              className={`flex aspect-square items-center justify-center rounded-md border text-lg font-bold ${
                mark
                  ? 'border-line bg-app/70'
                  : playable
                    ? 'border-line bg-app hover:border-love-600 hover:bg-love-600/10'
                    : 'border-line/60 bg-app/40'
              } ${mark === 'X' ? 'text-rose' : 'text-gold'} disabled:cursor-default`}
              aria-label={`Cell ${index + 1}${mark ? `, ${mark}` : ', empty'}`}
            >
              {mark ?? ''}
            </button>
          )
        })}
      </div>

      <div className="mt-2 flex items-center justify-between">
        <p className="text-[10px] text-muted">
          {nameOf(profiles[game.created_by])} started this round
        </p>
        <button
          onClick={onReset}
          disabled={busy}
          className="flex items-center gap-1 text-[11px] text-muted hover:text-rose disabled:opacity-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          New round
        </button>
      </div>
    </div>
  )
}

type WouldYouRatherCardProps = {
  game: GameSession
  user: User
  profiles: Record<string, Profile>
  busy: boolean
  onVote: (choice: 0 | 1) => void
  onNext: () => void
}

function WouldYouRatherCard({
  game,
  user,
  profiles,
  busy,
  onVote,
  onNext,
}: WouldYouRatherCardProps) {
  const state = game.state as WouldYouRatherState
  const votes = state.votes ?? {}
  const myVote = votes[user.id]
  const voters = Object.keys(votes)
  const revealed = voters.length >= 2
  const partnerProfileId = Object.keys(profiles).find((id) => id !== user.id)
  const pronouns = partnerPronouns(
    profiles[user.id]?.gender,
    partnerProfileId ? profiles[partnerProfileId]?.gender : null,
  )
  const counts: [number, number] = [0, 0]
  for (const choice of Object.values(votes)) counts[choice] += 1

  const otherId = Object.keys(profiles).find(
    (id) => id !== user.id && votes[id] !== undefined,
  )
  const otherChoice = otherId !== undefined ? votes[otherId] : undefined

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-semibold text-ink">Would You Rather</p>
        <p className="text-[11px] text-muted">
          {revealed
            ? 'Both answered'
            : myVote !== undefined
              ? `Waiting for ${pronouns.object}…`
              : 'Your pick'}
        </p>
      </div>

      <p className="mb-2 text-sm text-ink">{state.question}</p>

      <div className="grid gap-1.5">
        {(state.options ?? ['Option A', 'Option B']).map((option, index) => {
          const choice = index as 0 | 1
          const mine = myVote === choice
          const isOther = revealed && otherChoice === choice
          return (
            <button
              key={option}
              onClick={() => onVote(choice)}
              disabled={busy}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm ${
                mine
                  ? 'border-love-600 bg-love-600/20 text-love-200'
                  : 'border-line bg-app text-ink hover:border-love-600'
              } disabled:cursor-not-allowed disabled:opacity-70`}
            >
              <span className="min-w-0">
                {option}
                {isOther && (
                  <span className="ml-1 text-[10px] text-gold">
                    · {nameOf(otherId ? profiles[otherId] : undefined)}
                  </span>
                )}
              </span>
              {revealed && (
                <span className="shrink-0 text-xs tabular-nums text-muted">
                  {counts[choice]}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="mt-2 flex items-center justify-between">
        <p className="text-[10px] text-muted">
          {nameOf(profiles[game.created_by])} started this round
        </p>
        <button
          onClick={onNext}
          disabled={busy}
          className="flex items-center gap-1 text-[11px] text-muted hover:text-rose disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Next question
        </button>
      </div>
    </div>
  )
}
