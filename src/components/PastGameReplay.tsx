import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FilmGamePicker, FilmGamePickerPopover, FilmGameRow } from './FilmGamePicker'
import { FilmCalls, FilmScore, FilmStage } from './FilmForecast'
import {
  ballSpot, downDistance, isPredictionMap, offenseName, possessionTeams, quarterLabel, teamName, yardLineLabel,
  type GameState, type GameTeams, type PredictionMap,
} from '../data/filmRoom'
import snapDot from '../app/assets/film-room/snap-dot.svg'
import snapDotViewing from '../app/assets/film-room/snap-dot-viewing.svg'

interface PastGame extends GameTeams {
  game_id: string
  week: number
  gameday: string
  gametime?: string | null
}

interface PastPlay {
  play_id: number
  quarter: number
  clock: string
  away_score: number
  home_score: number
  state: GameState
}

interface AvailableReplay {
  season: number
  game: PastGame
  plays: PastPlay[]
}

type Request<T> = { status: 'loading' } | { status: 'error' } | { status: 'success'; data: T }

async function fetchJson<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  if (!response.ok) throw new Error(`Request failed (${response.status})`)
  return response.json()
}

function useReplayRequest<T>(url: string, attempt: number, enabled = true): Request<T> {
  const [settled, setSettled] = useState<{ url: string; attempt: number; result: Request<T> }>()
  const result = settled?.url === url && settled.attempt === attempt ? settled.result : undefined

  useEffect(() => {
    if (!enabled || result) return

    const controller = new AbortController()
    void fetchJson<T>(url, { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted) setSettled({ url, attempt, result: { status: 'success', data } })
    }).catch(() => {
      if (!controller.signal.aborted) setSettled({ url, attempt, result: { status: 'error' } })
    })
    return () => controller.abort()
  }, [url, attempt, enabled, result])

  return result ?? { status: 'loading' }
}

function PlayPrediction({ state, offense }: { state: GameState; offense: string }) {
  const [predictions, setPredictions] = useState<PredictionMap | null>(null)
  const [baseline, setBaseline] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    function predict<T>(path: string, body: object) {
      return fetchJson<T>(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      })
    }

    void predict<unknown>('/predict', state).then((data) => {
      if (controller.signal.aborted) return
      if (isPredictionMap(data)) setPredictions(data)
      else setError('Could not calculate win probabilities for this snap.')
    }).catch(() => {
      if (!controller.signal.aborted) setError('Could not calculate win probabilities for this snap.')
    })

    void predict<unknown>('/predict/old', {
      game_seconds_remaining: state.game_seconds_remaining,
      down: state.down,
      ydstogo: state.ydstogo,
      home_yardline_100: state.posteam_is_home ? state.yardline_100 : 100 - state.yardline_100,
    }).then((data) => {
      if (controller.signal.aborted || !Array.isArray(data)) return
      const probability: unknown = data[state.posteam_is_home ? 0 : 1]
      if (typeof probability === 'number' && probability >= 0 && probability <= 1) setBaseline(probability)
    }).catch(() => {
      // The legacy baseline is optional. The play estimates remain available.
    })

    return () => controller.abort()
  }, [state])

  return <FilmCalls down={state.down} offense={offense} predictions={predictions}
    loading={!predictions && !error} error={error} baseline={baseline} />
}

function ReplayBoard({ game, plays, picker }: { game: PastGame; plays: PastPlay[]; picker: ReactNode }) {
  const [index, setIndex] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const current = useRef<HTMLButtonElement>(null)
  const play = plays[index]
  const { state } = play
  const [offense] = possessionTeams(game, state)

  useEffect(() => {
    const viewport = list.current
    const tile = current.current
    if (!viewport || !tile) return
    const bounds = viewport.getBoundingClientRect()
    const active = tile.getBoundingClientRect()
    if (active.top < bounds.top) viewport.scrollTop += active.top - bounds.top
    if (active.bottom > bounds.bottom) viewport.scrollTop += active.bottom - bounds.bottom
  }, [index])

  return (
    <article className="film-replay">
      <aside className="film-desk">
        <p className="film-kicker">Game replay</p>
        <h2>{teamName(game.away_team)} vs. {teamName(game.home_team)}</h2>
        <FilmScore game={game} awayScore={play.away_score} homeScore={play.home_score} offense={offense} />
        {picker}
        <div className="film-snaps">
          <p className="film-kicker">Recorded snaps</p>
          <div ref={list} className="film-snaps__list" role="group" aria-label="Recorded snaps">
            {plays.map((snap, position) => {
              const active = position === index
              return (
                <button key={snap.play_id} ref={active ? current : undefined} type="button"
                  aria-current={active ? 'step' : undefined} onClick={() => setIndex(position)}>
                  <img src={active ? snapDotViewing : snapDot} alt="" />
                  <span className="film-kicker">Snap {String(position + 1).padStart(2, '0')}</span>
                  {active && <span className="film-snaps__viewing">Viewing</span>}
                  <strong>{downDistance(snap.state)}</strong>
                  <span>Ball at {yardLineLabel(ballSpot(snap.state), possessionTeams(game, snap.state))}</span>
                </button>
              )
            })}
          </div>
          <div className="film-snaps__controls" role="group" aria-label="Replay controls">
            <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)}>‹ Previous snap</button>
            <button type="button" disabled={index === plays.length - 1} onClick={() => setIndex(index + 1)}>Next snap ›</button>
          </div>
        </div>
      </aside>
      <div className="film-content">
        <FilmStage game={game} state={state} clock={`${quarterLabel(play.quarter)} · ${play.clock}`}
          snapCount={`Snap ${String(index + 1).padStart(2, '0')}/${plays.length}`} />
        <PlayPrediction key={play.play_id} state={state} offense={offenseName(game, state)} />
      </div>
    </article>
  )
}

function GameReplay({ game, initialPlays, picker }: {
  game: PastGame
  initialPlays?: PastPlay[]
  picker: ReactNode
}) {
  const [attempt, setAttempt] = useState(0)
  const result = useReplayRequest<PastPlay[]>(`/past_games/${encodeURIComponent(game.game_id)}/plays`, attempt, !initialPlays)
  const plays = initialPlays ?? (result.status === 'success' ? result.data : undefined)
  if (plays?.length) {
    return <ReplayBoard game={game} plays={plays} picker={picker} />
  }

  return (
    <section className="film-library film-library--status">
      <h1>{teamName(game.away_team)} vs. {teamName(game.home_team)}</h1>
      {result.status === 'loading' && <p role="status">Loading recorded snaps…</p>}
      {result.status === 'error' && <p role="alert">Could not load recorded snaps for this game.</p>}
      {result.status === 'success' && <p role="status">Play-by-play data is unavailable for this game. Recent games may still be processing.</p>}
      <div className="film-library__actions">
        {result.status === 'error' && <button type="button" className="film-desk__browse" onClick={() => setAttempt(attempt + 1)}>Retry</button>}
        {picker}
      </div>
    </section>
  )
}

const now = new Date()
const latestSeason = now.getFullYear() - (now.getMonth() < 8 ? 1 : 0)
const seasons = Array.from({ length: latestSeason - 1999 + 1 }, (_, index) => latestSeason - index)

const gameDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })

function PastGameChoices({ season, onSeason, week, onWeek, game, onGame, result, onRetry }: {
  season: number
  onSeason: (season: number) => void
  week?: number
  onWeek: (week: number) => void
  game?: PastGame
  onGame: (game: PastGame) => void
  result: Request<PastGame[]>
  onRetry: () => void
}) {
  const games = result.status === 'success' ? result.data : []
  const weeks = [...new Set(games.map((entry) => entry.week))]
  const currentWeek = week !== undefined && weeks.includes(week) ? week : weeks[0]

  return (
    <>
      <div className="film-picker__filters">
        <label>
          <select aria-label="Season" value={season} onChange={(event) => onSeason(Number(event.target.value))}>
            {seasons.map((year) => <option key={year} value={year}>{year} season</option>)}
          </select>
        </label>
        <label>
          <select aria-label="Week" value={currentWeek ?? ''} disabled={!weeks.length}
            onChange={(event) => onWeek(Number(event.target.value))}>
            {!weeks.length && <option value="">No weeks</option>}
            {weeks.map((number) => <option key={number} value={number}>Week {number}</option>)}
          </select>
        </label>
      </div>
      {result.status === 'loading' && <p role="status">Loading completed games…</p>}
      {result.status === 'error' && (
        <div className="film-library__actions">
          <p role="alert">Could not load completed games for this season.</p>
          <button type="button" className="film-control" onClick={onRetry}>Retry</button>
        </div>
      )}
      {result.status === 'success' && !games.length && <p role="status">No completed games are available for this season.</p>}
      {games.length > 0 && (
        <ul className="film-picker__games">
          {games.filter((entry) => entry.week === currentWeek).map((entry) => {
            const selected = entry.game_id === game?.game_id
            return (
              <FilmGameRow key={entry.game_id} selected={selected}
                matchup={`${teamName(entry.away_team)} at ${teamName(entry.home_team)}`}
                detail={selected ? 'Current replay' : <time dateTime={entry.gameday}>{gameDate.format(new Date(entry.gameday))}</time>}
                onSelect={() => onGame(entry)} />
            )
          })}
        </ul>
      )}
    </>
  )
}

export default function PastGameReplay({ active }: { active: boolean }) {
  const [archiveSeason, setArchiveSeason] = useState<number>()
  const [archiveWeek, setArchiveWeek] = useState<number>()
  const [selectedGame, setSelectedGame] = useState<PastGame>()
  const [browsing, setBrowsing] = useState(false)
  const [latestAttempt, setLatestAttempt] = useState(0)
  const [archiveAttempt, setArchiveAttempt] = useState(0)
  const latest = useReplayRequest<AvailableReplay | null>('/past_games/latest', latestAttempt, active && !browsing && !selectedGame)
  const defaultReplay = latest.status === 'success' ? latest.data : null
  const game = selectedGame ?? defaultReplay?.game
  const initialPlays = defaultReplay?.game.game_id === game?.game_id ? defaultReplay?.plays : undefined
  const season = archiveSeason ?? defaultReplay?.season ?? latestSeason
  const week = archiveSeason === undefined ? defaultReplay?.game.week : archiveWeek
  const showPicker = browsing || (latest.status === 'success' && !game)
  const archive = useReplayRequest<PastGame[]>(`/past_games?season=${season}`, archiveAttempt, active && showPicker)

  function renderGameChoices(dismiss?: () => void) {
    return (
      <PastGameChoices season={season} week={week} game={game}
        result={archive} onRetry={() => setArchiveAttempt((value) => value + 1)}
        onSeason={(value) => {
          setArchiveSeason(value)
          setArchiveWeek(undefined)
        }}
        onWeek={(value) => {
          setArchiveSeason(season)
          setArchiveWeek(value)
        }}
        onGame={(value) => {
          setArchiveSeason(season)
          setArchiveWeek(value.week)
          if (value.game_id !== game?.game_id) setSelectedGame(value)
          if (dismiss) dismiss()
          else setBrowsing(false)
        }} />
    )
  }

  return (
    <div className="film-past" hidden={!active}>
      {game && (
        <div className="film-replay-host">
          <GameReplay key={game.game_id} game={game} initialPlays={initialPlays}
            picker={<FilmGamePickerPopover title="Choose a past game" open={active && browsing} setOpen={setBrowsing}>
              {renderGameChoices}
            </FilmGamePickerPopover>} />
        </div>
      )}
      {!game && !showPicker && latest.status === 'loading' && <p role="status">Finding the latest replay with recorded snaps…</p>}
      {!game && !showPicker && latest.status === 'error' && (
        <section className="film-library film-library--status">
          <p role="alert">Could not find the latest available replay.</p>
          <div className="film-library__actions">
            <button type="button" className="film-control" onClick={() => setLatestAttempt((value) => value + 1)}>Retry</button>
            <button type="button" className="film-control" onClick={() => setBrowsing(true)}>Browse games</button>
          </div>
        </section>
      )}
      {!game && showPicker && (
        <FilmGamePicker title="Choose a past game">{renderGameChoices()}</FilmGamePicker>
      )}
    </div>
  )
}
