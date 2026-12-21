import { useEffect, useRef, useState, type ReactNode } from 'react'
import FilmGameStatus from './FilmGameStatus'
import { FilmGamePicker, FilmGamePickerPopover, FilmGameRow } from './FilmGamePicker'
import { FilmCalls, FilmScore, FilmStage } from './FilmForecast'
import {
  ballSpot, downDistance, isPredictionMap, possessionTeams, quarterLabel, teamName, yardLineLabel,
  type GameState, type GameTeams, type PredictionMap,
} from '../lib/filmRoom'
import { fetchBaseline } from '../lib/useBaseline'
import { apiFetch } from '../lib/api'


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
    const response = await apiFetch(url, init)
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

function PlayPrediction({ play, game }: { play: PastPlay; game: GameTeams }) {
  const [attempt, setAttempt] = useState(0)
  const [forecast, setForecast] = useState<{
    play: PastPlay
    attempt: number
    predictions: PredictionMap | null
    baseline: number | null
  }>()
  const settled = forecast?.play === play && forecast.attempt === attempt
  const loading = !settled

  useEffect(() => {
    if (!loading) return

    const controller = new AbortController()
    const body = JSON.stringify(play.state)
    const predictions = fetchJson<unknown>('/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal: controller.signal,
    }).then((data) => isPredictionMap(data) ? data : null).catch(() => null)

    void Promise.all([predictions, fetchBaseline(body, controller.signal)]).then(([predictions, baseline]) => {
      if (!controller.signal.aborted) setForecast({ play, attempt, predictions, baseline })
    })

    return () => controller.abort()
  }, [play, attempt, loading])

  const { state } = play
  const predictions = settled ? forecast.predictions : null
  const baseline = settled ? forecast.baseline : undefined
  const failed = settled && forecast.predictions === null

  return (
    <>
      <FilmCalls down={state.down}
        context={{ game, possessionIsHome: state.posteam_is_home }}
        predictions={predictions} baseline={baseline}
        snapId={play.play_id} />
      {failed && (
        <div className="film-library__actions film-forecast-error">
          <p role="alert">Could not load predictions for this snap.</p>
          <button type="button" className="film-control" onClick={() => setAttempt((value) => value + 1)}>
            Retry
          </button>
        </div>
      )}
    </>
  )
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
        <FilmScore game={game} awayScore={play.away_score} homeScore={play.home_score} offense={offense} />
        {picker}
        <div className="film-snaps">
          <p className="film-kicker">{plays.length} recorded {plays.length === 1 ? 'snap' : 'snaps'}</p>
          <div ref={list} className="film-snaps__list" role="group" aria-label="Recorded snaps">
            {plays.map((snap, position) => {
              const active = position === index
              return (
                <button key={snap.play_id} ref={active ? current : undefined} type="button"
                  aria-current={active ? 'step' : undefined} onClick={() => setIndex(position)}>
                  <svg aria-hidden="true" width="9" height="9" viewBox="0 0 9 9" fill="none">
                    <circle cx="4.5" cy="4.5" r="4.5" fill={active ? '#D9F6AA' : '#77938A'} />
                  </svg>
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
        <PlayPrediction play={play} game={game} />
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
  const result = useReplayRequest<PastPlay[]>(`/past_games/${encodeURIComponent(game.game_id)}/plays`, attempt, !initialPlays?.length)
  const plays = initialPlays?.length ? initialPlays : (result.status === 'success' ? result.data : undefined)
  if (plays?.length) {
    return <ReplayBoard game={game} plays={plays} picker={picker} />
  }

  const loading = result.status === 'loading'
  const failed = result.status === 'error'
  return (
    <FilmGameStatus label={loading ? 'Game replay' : 'Replay unavailable'}
      title={`${teamName(game.away_team)} vs. ${teamName(game.home_team)}`}
      message={loading ? 'Loading recorded snaps…' : failed
        ? 'We couldn’t load the recorded snaps. Try again or choose another game.'
        : 'No play-by-play data is available yet. Recent games can take a while to process.'}
      error={failed} onRetry={loading ? undefined : () => setAttempt(attempt + 1)}>
      {picker}
    </FilmGameStatus>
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
  const availableSeasons = season > latestSeason
    ? Array.from({ length: season - 1999 + 1 }, (_, index) => season - index)
    : seasons

  return (
    <>
      <div className="film-picker__filters">
        <label>
          <select aria-label="Season" value={season} onChange={(event) => onSeason(Number(event.target.value))}>
            {availableSeasons.map((year) => <option key={year} value={year}>{year} season</option>)}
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
  const [prevActive, setPrevActive] = useState(active)
  const [latestAttempt, setLatestAttempt] = useState(0)
  const [archiveAttempt, setArchiveAttempt] = useState(0)

  if (prevActive !== active) {
    setPrevActive(active)
    if (!active && browsing) setBrowsing(false)
  }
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
        <FilmGameStatus label="Past games" title="Latest replay unavailable"
          message="We couldn’t load the latest replay. Try again or browse past games."
          error onRetry={() => setLatestAttempt((value) => value + 1)}>
          <button type="button" className="film-control" onClick={() => setBrowsing(true)}>Browse games</button>
        </FilmGameStatus>
      )}
      {!game && showPicker && (
        <FilmGamePicker title="Choose a past game">{renderGameChoices()}</FilmGamePicker>
      )}
    </div>
  )
}
