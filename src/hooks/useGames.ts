import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { randomWouldYouRather } from '../lib/prompts'

export type GameKind = 'tic_tac_toe' | 'would_you_rather'

export type TicTacToeState = {
  board: (string | null)[]
  turn: string | null
  winner: string | null
  players: { X: string; O: string | null }
}

export type WouldYouRatherState = {
  question: string
  options: [string, string]
  votes: Record<string, 0 | 1>
}

export type GameSession = {
  id: string
  game: GameKind
  state: TicTacToeState | WouldYouRatherState
  created_by: string
  created_at: string
  updated_at: string
}

const WINNING_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
]

function winnerOf(board: (string | null)[]) {
  for (const [a, b, c] of WINNING_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a]
    }
  }
  return board.every(Boolean) ? 'draw' : null
}

export function useGames(user: User | null, partnerId: string | null) {
  const [games, setGames] = useState<GameSession[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    let cancelled = false

    const load = async () => {
      const { data, error } = await supabase
        .from('game_sessions')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(40)

      if (cancelled) return
      if (error) console.error('Could not load games:', error)
      if (data) setGames(data as GameSession[])
      setLoading(false)
    }

    void load()

    const channel = supabase
      .channel(`games-room-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'game_sessions' },
        (payload) => {
          const row = payload.new as GameSession
          setGames((prev) =>
            prev.some((game) => game.id === row.id) ? prev : [row, ...prev],
          )
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'game_sessions' },
        (payload) => {
          const row = payload.new as GameSession
          setGames((prev) => prev.map((game) => (game.id === row.id ? row : game)))
        },
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'game_sessions' },
        (payload) => {
          const id = (payload.old as { id?: string }).id
          if (!id) return
          setGames((prev) => prev.filter((game) => game.id !== id))
        },
      )
      .subscribe()

    return () => {
      cancelled = true
      void supabase.removeChannel(channel)
    }
  }, [user])

  const updateState = useCallback(
    async (
      game: GameSession,
      state: TicTacToeState | WouldYouRatherState,
    ) => {
      const { data, error } = await supabase
        .from('game_sessions')
        .update({ state, updated_at: new Date().toISOString() })
        .eq('id', game.id)
        .select()
        .single()

      if (error) throw error
      const row = data as GameSession
      setGames((prev) => prev.map((item) => (item.id === row.id ? row : item)))
    },
    [],
  )

  const startTicTacToe = useCallback(async () => {
    if (!user) return
    const state: TicTacToeState = {
      board: Array<string | null>(9).fill(null),
      turn: user.id,
      winner: null,
      players: { X: user.id, O: partnerId },
    }
    const { data, error } = await supabase
      .from('game_sessions')
      .insert({ game: 'tic_tac_toe', state, created_by: user.id })
      .select()
      .single()
    if (error) throw error
    const row = data as GameSession
    setGames((prev) => [row, ...prev])
  }, [user, partnerId])

  const playMove = useCallback(
    async (game: GameSession, index: number) => {
      if (!user || game.game !== 'tic_tac_toe') return
      const state = game.state as TicTacToeState
      if (state.winner || state.board[index]) return

      const myMark = state.players.X === user.id ? 'X' : 'O'
      const myTurn =
        state.turn === user.id || (state.turn === null && myMark === 'O')
      if (!myTurn) return
      if (myMark === 'O' && state.players.O && state.players.O !== user.id) return

      const players = { ...state.players }
      if (myMark === 'O') players.O = user.id

      const board = [...state.board]
      board[index] = myMark
      const winner = winnerOf(board)
      const other = players.X === user.id ? players.O : players.X

      await updateState(game, {
        ...state,
        board,
        players,
        winner,
        turn: winner ? state.turn : other,
      })
    },
    [user, updateState],
  )

  const resetTicTacToe = useCallback(
    async (game: GameSession) => {
      if (!user || game.game !== 'tic_tac_toe') return
      const state = game.state as TicTacToeState
      const players = {
        X: state.players?.X ?? game.created_by,
        O: state.players?.O ?? partnerId,
      }
      await updateState(game, {
        board: Array<string | null>(9).fill(null),
        turn: players.X,
        winner: null,
        players,
      })
    },
    [user, partnerId, updateState],
  )

  const startWouldYouRather = useCallback(async () => {
    if (!user) return
    const pick = randomWouldYouRather()
    const state: WouldYouRatherState = {
      question: pick.question,
      options: pick.options,
      votes: {},
    }
    const { data, error } = await supabase
      .from('game_sessions')
      .insert({ game: 'would_you_rather', state, created_by: user.id })
      .select()
      .single()
    if (error) throw error
    const row = data as GameSession
    setGames((prev) => [row, ...prev])
  }, [user])

  const vote = useCallback(
    async (game: GameSession, choice: 0 | 1) => {
      if (!user || game.game !== 'would_you_rather') return
      const state = game.state as WouldYouRatherState
      await updateState(game, {
        ...state,
        votes: { ...state.votes, [user.id]: choice },
      })
    },
    [user, updateState],
  )

  const nextRound = useCallback(
    async (game: GameSession) => {
      if (!user || game.game !== 'would_you_rather') return
      const state = game.state as WouldYouRatherState
      const pick = randomWouldYouRather(state.question)
      await updateState(game, {
        question: pick.question,
        options: pick.options,
        votes: {},
      })
    },
    [user, updateState],
  )

  const deleteGame = useCallback(
    async (game: GameSession) => {
      if (!user || game.created_by !== user.id) return
      const { error } = await supabase.from('game_sessions').delete().eq('id', game.id)
      if (error) throw error
      setGames((prev) => prev.filter((item) => item.id !== game.id))
    },
    [user],
  )

  return {
    games,
    loading,
    startTicTacToe,
    playMove,
    resetTicTacToe,
    startWouldYouRather,
    vote,
    nextRound,
    deleteGame,
  }
}
