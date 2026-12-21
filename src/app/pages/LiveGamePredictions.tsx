import { useEffect, useRef, useState, type FormEvent } from 'react'
import FilmGameStatus from '../components/FilmGameStatus'
import { FilmGamePicker, FilmGamePickerPopover, FilmGameRow } from '../components/FilmGamePicker'
import { FilmCalls, FilmScore, FilmStage } from '../components/FilmForecast'
import type { MoveFieldMarker } from '../lib/fieldDrag'
import { isPredictionMap, quarterLabel, teamName, type GameState, type GameTeams, type PredictionMap } from '../lib/filmRoom'
import { supabase } from '../lib/supabase'
import { useBaseline } from '../lib/useBaseline'
import './LiveGamePredictions.css'
import { apiFetch } from '../lib/api'


interface LiveGameTeam {
  abbreviation: string
  name: string
}

interface LiveGame {
  id: string
  name: string
  away_team: LiveGameTeam
  home_team: LiveGameTeam
  state: 'in' | 'pre' | 'post'
  away_score: number
  home_score: number
  status: string
  period: number | null
  clock: string | null
}

interface LiveSituation {
  gameId: string
  state: GameState
  updatedAt: number
  predictions?: PredictionMap
}

interface ManualInputs {
  posteamIsHome: boolean
  down: number
  quarter: number
  secondsRemaining: number
  ballPosition: number
  yardsToGo: number
  scoreDifferential: number
  posteamTimeouts: number
  defteamTimeouts: number
  homeSpread: number
}

interface ManualPreset {
  id: string
  label: string
  inputs: ManualInputs
}

type PredictionSource = 'live' | 'manual'

const REFRESH_MS = 30_000
const manualTeams: GameTeams = { home_team: 'Home', away_team: 'Away' }

const DEFAULT_MANUAL_INPUTS: ManualInputs = {
  posteamIsHome: true,
  down: 4,
  quarter: 4,
  secondsRemaining: 145,
  ballPosition: 7,
  yardsToGo: 6,
  scoreDifferential: 6,
  posteamTimeouts: 0,
  defteamTimeouts: 0,
  homeSpread: -0.5,
}

const MANUAL_PRESETS: ManualPreset[] = [
  {
    id: 'late-lead',
    label: 'Late fourth-quarter lead',
    inputs: DEFAULT_MANUAL_INPUTS,
  },
  {
    id: 'red-zone',
    label: 'Third down in the red zone',
    inputs: {
      ...DEFAULT_MANUAL_INPUTS,
      down: 3,
      quarter: 2,
      secondsRemaining: 420,
      ballPosition: 82,
      yardsToGo: 4,
      scoreDifferential: 0,
      posteamTimeouts: 2,
      defteamTimeouts: 3,
    },
  },
  {
    id: 'early-trailing',
    label: 'Early game, trailing',
    inputs: {
      ...DEFAULT_MANUAL_INPUTS,
      down: 2,
      quarter: 1,
      secondsRemaining: 630,
      ballPosition: 35,
      yardsToGo: 8,
      scoreDifferential: -7,
      posteamTimeouts: 3,
      defteamTimeouts: 3,
    },
  },
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isLiveTeam(value: unknown): value is LiveGameTeam {
  return (
    isRecord(value) &&
    typeof value.abbreviation === 'string' &&
    typeof value.name === 'string'
  )
}

function isLiveGame(value: unknown): value is LiveGame {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    isLiveTeam(value.away_team) &&
    isLiveTeam(value.home_team) &&
    (value.state === 'in' || value.state === 'pre' || value.state === 'post') &&
    typeof value.away_score === 'number' &&
    typeof value.home_score === 'number' &&
    typeof value.status === 'string' &&
    (typeof value.period === 'number' || value.period === null) &&
    (typeof value.clock === 'string' || value.clock === null)
  )
}

function isGameState(value: unknown): value is GameState {
  return (
    isRecord(value) &&
    typeof value.game_seconds_remaining === 'number' &&
    typeof value.half_seconds_remaining === 'number' &&
    typeof value.down === 'number' &&
    typeof value.ydstogo === 'number' &&
    typeof value.yardline_100 === 'number' &&
    typeof value.score_differential === 'number' &&
    typeof value.posteam_timeouts_remaining === 'number' &&
    typeof value.defteam_timeouts_remaining === 'number' &&
    typeof value.posteam_is_home === 'boolean' &&
    typeof value.posteam_spread === 'number'
  )
}

async function getApiError(response: Response): Promise<string> {
  const body = await response.text()
  if (!body) return `Request failed (HTTP ${response.status}).`

  let payload: unknown
  try {
    payload = JSON.parse(body)
  } catch (error) {
    if (error instanceof SyntaxError) return body
    throw error
  }

  if (isRecord(payload) && 'detail' in payload) {
    const detail = payload.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) {
      return detail
        .map((item) => isRecord(item) && typeof item.msg === 'string' ? item.msg : String(item))
        .join('; ')
    }
  }
  return body
}

async function readJsonResponse(response: Response): Promise<unknown> {
  if (!response.ok) throw new Error(await getApiError(response))
  return await response.json() as unknown
}

function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
}

function formatPeriod(period: number | null): string {
  return period ? quarterLabel(period) : ''
}

function formatBallPosition(yardsFromOwnGoal: number): string {
  if (yardsFromOwnGoal < 50) return `Own ${yardsFromOwnGoal}`
  if (yardsFromOwnGoal === 50) return 'Midfield'
  return `Opponent ${100 - yardsFromOwnGoal}`
}

function formatSpread(team: string, homeSpread: number): string {
  if (homeSpread === 0) return `${team} PK`
  const line = homeSpread > 0 ? -homeSpread : Math.abs(homeSpread)
  return `${team} ${line < 0 ? '−' : '+'}${Math.abs(line).toFixed(1)}`
}

function getPossessionTeam(game: LiveGame, state: GameState): LiveGameTeam {
  return state.posteam_is_home ? game.home_team : game.away_team
}

function getManualGameState(inputs: ManualInputs): GameState {
  const homeSpread = inputs.posteamIsHome ? inputs.homeSpread : -inputs.homeSpread
  const halfQuartersRemaining = inputs.quarter <= 2 ? 2 - inputs.quarter : 4 - inputs.quarter
  return {
    game_seconds_remaining: (4 - inputs.quarter) * 900 + inputs.secondsRemaining,
    half_seconds_remaining: halfQuartersRemaining * 900 + inputs.secondsRemaining,
    down: inputs.down,
    ydstogo: inputs.yardsToGo,
    yardline_100: 100 - inputs.ballPosition,
    score_differential: inputs.scoreDifferential,
    posteam_timeouts_remaining: inputs.posteamTimeouts,
    defteam_timeouts_remaining: inputs.defteamTimeouts,
    posteam_is_home: inputs.posteamIsHome,
    posteam_spread: homeSpread,
  }
}

function LiveGamePredictions({ mode }: { mode: PredictionSource | 'past' }) {
  const [games, setGames] = useState<LiveGame[]>([])
  const [selectedGameId, setSelectedGameId] = useState('')
  const [choosingGame, setChoosingGame] = useState(false)
  const [gamesLoading, setGamesLoading] = useState(true)
  const [scoreboardRefresh, setScoreboardRefresh] = useState(0)
  const [gamesError, setGamesError] = useState<string | null>(null)
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [liveSituation, setLiveSituation] = useState<LiveSituation | null>(null)
  const [stateRefresh, setStateRefresh] = useState(0)
  const [stateError, setStateError] = useState<string | null>(null)
  const [stateErrorGameId, setStateErrorGameId] = useState('')
  const [manualPredictions, setManualPredictions] = useState<PredictionMap | null>(null)
  const [manualInputs, setManualInputs] = useState<ManualInputs>(DEFAULT_MANUAL_INPUTS)
  const [selectedPreset, setSelectedPreset] = useState('')
  const [pendingSource, setPendingSource] = useState<PredictionSource>()
  const [predictionError, setPredictionError] = useState<{
    source: PredictionSource
    message: string
  } | null>(null)
  const [prevMode, setPrevMode] = useState(mode)
  const predictionLoading = pendingSource !== undefined
  const predictionInFlight = useRef(false)
  const liveSituationRevision = useRef(0)
  const refreshScoreboardRef = useRef<(() => Promise<void>) | null>(null)
  const refreshGameStateRef = useRef<(() => Promise<void>) | null>(null)

  if (prevMode !== mode) {
    setPrevMode(mode)
    if (mode !== 'live' && choosingGame) setChoosingGame(false)
  }

  const selectedGame = games.find((game) => game.id === selectedGameId)
  const selectedEventId = selectedGame?.id ?? ''
  const selectedGameState = selectedGame?.state ?? ''
  const currentSituation = selectedGameState === 'in' && liveSituation?.gameId === selectedEventId
    ? liveSituation
    : null
  const currentGameState = currentSituation?.state ?? null
  const manualGameState = getManualGameState(manualInputs)
  const liveBaseline = useBaseline(currentSituation?.predictions ? currentGameState : null)
  const manualBaseline = useBaseline(manualPredictions ? manualGameState : null)
  const currentStateError = selectedGameState === 'in' && stateErrorGameId === selectedEventId ? stateError : null
  const stateLoading = Boolean(
    selectedGameState === 'in' && !currentGameState && !currentStateError,
  )
  const possessionTeam = selectedGame && currentGameState
    ? getPossessionTeam(selectedGame, currentGameState)
    : null

  useEffect(() => {
    if (mode !== 'live') return

    const controller = new AbortController()
    let requestPending = false

    async function refreshScoreboard() {
      if (requestPending) return
      requestPending = true

      try {
        const response = await apiFetch('/live_games?include_all=true', {
          signal: controller.signal,
        })
        const payload = await readJsonResponse(response)
        if (!Array.isArray(payload)) {
          throw new Error('The scoreboard API returned data in an unexpected format.')
        }

        const validGames = payload.filter(isLiveGame)
        if (validGames.length !== payload.length) {
          throw new Error('The scoreboard API returned data in an unexpected format.')
        }

        if (controller.signal.aborted) return
        setGames(validGames)
        setSelectedGameId((currentGameId) =>
          validGames.some((game) => game.id === currentGameId) ? currentGameId : '',
        )
        setGamesError(null)
        setGamesLoading(false)
      } catch (error) {
        if (controller.signal.aborted) return
        setGamesError(error instanceof Error ? error.message : 'Could not load the scoreboard.')
        setGamesLoading(false)
      } finally {
        requestPending = false
      }
    }

    refreshScoreboardRef.current = refreshScoreboard
    void refreshScoreboard()
    return () => {
      refreshScoreboardRef.current = null
      controller.abort()
    }
  }, [mode, scoreboardRefresh])

  useEffect(() => {
    if (mode !== 'live' || !autoRefresh) return

    const timer = window.setInterval(() => void refreshScoreboardRef.current?.(), REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [autoRefresh, mode])

  useEffect(() => {
    if (mode !== 'live' || selectedGameState !== 'in' || !selectedEventId) return

    const controller = new AbortController()
    let requestPending = false

    async function refreshGameState() {
      if (requestPending) return
      requestPending = true
      const revision = liveSituationRevision.current

      try {
        const response = await apiFetch(
          `/games/${encodeURIComponent(selectedEventId)}/state`,
          { signal: controller.signal },
        )
        const payload = await readJsonResponse(response)
        if (!isRecord(payload) || !isGameState(payload.game_state)) {
          throw new Error('The live game state API returned data in an unexpected format.')
        }

        if (controller.signal.aborted || revision !== liveSituationRevision.current) return
        const state = payload.game_state
        const updatedAt = Date.now()
        setLiveSituation((current) => {
          const sameSituation = current?.gameId === selectedEventId
            && JSON.stringify(current.state) === JSON.stringify(state)
          return { gameId: selectedEventId, state, updatedAt, predictions: sameSituation ? current.predictions : undefined }
        })
        setStateError(null)
      } catch (error) {
        if (controller.signal.aborted || revision !== liveSituationRevision.current) return
        setStateError(error instanceof Error ? error.message : 'Could not load the live game state.')
        setStateErrorGameId(selectedEventId)
      } finally {
        requestPending = false
      }
    }

    refreshGameStateRef.current = refreshGameState
    void refreshGameState()
    return () => {
      refreshGameStateRef.current = null
      controller.abort()
    }
  }, [mode, selectedEventId, selectedGameState, stateRefresh])

  useEffect(() => {
    if (mode !== 'live' || !autoRefresh || selectedGameState !== 'in' || !selectedEventId) return

    const timer = window.setInterval(() => void refreshGameStateRef.current?.(), REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [autoRefresh, mode, selectedEventId, selectedGameState])

  if (mode === 'past') return null

  async function requestPrediction(
    url: string,
    init: RequestInit,
    source: PredictionSource,
  ) {
    if (predictionInFlight.current) return

    const revision = liveSituationRevision.current
    predictionInFlight.current = true
    setPendingSource(source)
    setPredictionError((current) => (current?.source === source ? null : current))

    try {
      const { data: { session }, error } = await supabase.auth.getSession()

      if (error) throw error

      const headers = new Headers(init.headers)

      if (session?.access_token) {
        headers.set('Authorization', `Bearer ${session.access_token}`)
      }

      const response = await apiFetch(url, {
        ...init,
        headers,
    })

      const payload = await readJsonResponse(response)

      if (source === 'live') {
        if (!isRecord(payload) || !isGameState(payload.game_state) || !isPredictionMap(payload.play_predictions)) {
          throw new Error('The prediction API returned data in an unexpected format.')
        }
        if (revision === liveSituationRevision.current) {
          // A poll started before this response can still be showing an older play.
          liveSituationRevision.current += 1
          setLiveSituation({
            gameId: selectedEventId,
            state: payload.game_state,
            updatedAt: Date.now(),
            predictions: payload.play_predictions,
          })
          setStateError(null)
          void refreshScoreboardRef.current?.()
        }
      } else {
        if (!isPredictionMap(payload)) {
          throw new Error('The prediction API returned data in an unexpected format.')
        }
        setManualPredictions(payload)
      }
    } catch {
      // Keep the current forecast available when a prediction request fails.
      setPredictionError({
        source,
        message: 'Could not load predictions. Please try again.',
      })
    } finally {
      predictionInFlight.current = false
      setPendingSource(undefined)
    }
  }

  function predictLiveGame() {
    if (!selectedGame || selectedGame.state !== 'in' || !currentGameState) return
    void requestPrediction(
      `/games/${encodeURIComponent(selectedGame.id)}/predict`,
      { method: 'POST' },
      'live',
    )
  }

  function predictManualState(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void requestPrediction(
      '/predict',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(manualGameState),
      },
      'manual',
    )
  }

  function updateManualInput<Key extends keyof ManualInputs>(
    key: Key,
    value: ManualInputs[Key],
  ) {
    setManualInputs((current) => {
      const updated = { ...current, [key]: value }
      if (key === 'ballPosition' && updated.ballPosition > 50) {
        updated.yardsToGo = Math.min(updated.yardsToGo, 100 - updated.ballPosition)
      }
      return updated
    })
    setSelectedPreset('')
    setManualPredictions(null)
    setPredictionError((current) => (current?.source === 'manual' ? null : current))
  }

  const moveManualMarker: MoveFieldMarker = (marker, yard) => {
    if (predictionInFlight.current) return
    if (marker === 'ball') {
      updateManualInput('ballPosition', Math.max(1, Math.min(99, Math.round(yard))))
    } else {
      const maximum = Math.min(50, 100 - manualInputs.ballPosition)
      updateManualInput('yardsToGo', Math.max(1, Math.min(maximum, Math.round(yard) - manualInputs.ballPosition)))
    }
  }

  function selectGame(gameId: string) {
    if (gameId === selectedGameId) return
    liveSituationRevision.current += 1
    setSelectedGameId(gameId)
    setLiveSituation(null)
    setStateError(null)
    setStateErrorGameId('')
    setPredictionError((current) => (current?.source === 'live' ? null : current))
  }

  function selectPreset(presetId: string) {
    setSelectedPreset(presetId)
    const preset = MANUAL_PRESETS.find((item) => item.id === presetId)
    if (!preset) return
    setManualInputs(preset.inputs)
    setManualPredictions(null)
    setPredictionError((current) => (current?.source === 'manual' ? null : current))
  }

  function resetManualInputs() {
    setSelectedPreset('')
    setManualInputs(DEFAULT_MANUAL_INPUTS)
    setManualPredictions(null)
    setPredictionError((current) => (current?.source === 'manual' ? null : current))
  }

  const liveGames = games.filter((game) => game.state === 'in')
  const liveReady = Boolean(
    selectedGame?.state === 'in' && currentGameState && !stateLoading,
  )
  const liveButtonDisabled = !liveReady || predictionLoading
  const homeSpread = currentGameState
    ? currentGameState.posteam_is_home
      ? currentGameState.posteam_spread
      : -currentGameState.posteam_spread
    : null
  const offenseTimeouts = currentGameState?.posteam_timeouts_remaining
  const defenseTimeouts = currentGameState?.defteam_timeouts_remaining
  const updatedTime = currentSituation && new Date(currentSituation.updatedAt).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  })

  const liveTeams = selectedGame && {
    away_team: selectedGame.away_team.abbreviation,
    home_team: selectedGame.home_team.abbreviation,
  }

  function refreshGames() {
    setGamesLoading(true)
    setGamesError(null)
    setScoreboardRefresh((value) => value + 1)
  }

  function retryGameState() {
    setStateError(null)
    setStateRefresh((value) => value + 1)
  }

  function renderLiveGameChoices(dismiss?: () => void) {
    if (gamesLoading && !liveGames.length) return <p role="status">Loading today&apos;s scoreboard…</p>
    if (!liveGames.length) return <p role="status">No games live right now</p>

    return (
      <ul className="film-picker__games film-picker__games--live">
        {liveGames.map((game) => {
          const selected = game.id === selectedGameId
          return (
            <FilmGameRow key={game.id} selected={selected} disabled={pendingSource === 'live'}
              matchup={`${teamName(game.away_team.abbreviation)} at ${teamName(game.home_team.abbreviation)}`}
              detail={[formatPeriod(game.period), game.clock].filter(Boolean).join(' · ') || game.status}
              onSelect={() => {
                selectGame(game.id)
                if (dismiss) dismiss()
                else setChoosingGame(false)
              }} />
          )
        })}
      </ul>
    )
  }

  if (mode === 'live' && (!selectedGame || !liveTeams)) {
    if (!liveGames.length) {
      if (gamesError) {
        return <FilmGameStatus label="Live" title="Scoreboard unavailable"
          message="We couldn’t load the live scoreboard. Try again in a moment."
          error onRetry={refreshGames} />
      }
      return <FilmGameStatus label="Live" title={gamesLoading ? 'Loading scoreboard…' : 'No games live right now'}
        message={gamesLoading ? 'Checking for games in progress.' : 'Live predictions are available while a game is in progress.'} />
    }

    return (
      <FilmGamePicker title="Choose a live game">
        {gamesError && (
          <div className="film-library__actions">
            <p role="alert">Scores may be out of date.</p>
            <button type="button" className="film-control" onClick={refreshGames}>Retry</button>
          </div>
        )}
        {renderLiveGameChoices()}
      </FilmGamePicker>
    )
  }

  if (mode === 'live' && selectedGame && liveTeams) {
    const gameStatus = selectedGame.state === 'pre'
      ? 'This game has not started. Live situation and predictions will be available at kickoff.'
      : selectedGame.state === 'post'
        ? 'This game is final. Live predictions are no longer available.'
        : stateLoading ? 'Loading live situation…' : currentStateError
          ? 'We couldn’t load the current game situation. Try again or choose another game.'
          : 'Waiting for a valid live possession.'

    return (
      <article className="film-replay film-replay--live">
        <section className="film-desk" aria-labelledby="live-game-heading">
          <p className="film-kicker">Live</p>
          <h2 id="live-game-heading" className="sr-only">{teamName(liveTeams.away_team)} vs. {teamName(liveTeams.home_team)}</h2>
          <FilmScore game={liveTeams} awayScore={selectedGame.away_score} homeScore={selectedGame.home_score}
            offense={possessionTeam?.abbreviation} />
          {gamesError && <p className="live-predictions__error" role="alert">Scores may be out of date.</p>}
          {currentGameState && currentStateError && (
            <div className="film-library__actions">
              <p className="live-predictions__error" role="alert">Showing the last available game situation.</p>
              <button type="button" className="film-control" onClick={retryGameState}>Retry</button>
            </div>
          )}
          <FilmGamePickerPopover title="Choose a live game" open={choosingGame} setOpen={setChoosingGame}
            disabled={pendingSource === 'live'}>
            {renderLiveGameChoices}
          </FilmGamePickerPopover>
          <div className="film-live-controls">
            <button type="button" className="film-control" disabled={liveButtonDisabled} onClick={predictLiveGame}>
              {pendingSource === 'live' ? 'Predicting…' : 'Predict'}
            </button>
            <label className="live-predictions__auto-refresh">
              <input type="checkbox" checked={autoRefresh} onChange={(event) => setAutoRefresh(event.target.checked)} />
              Auto-refresh every 30 s
            </label>
          </div>
          {predictionError?.source === 'live' && (
            <p className="live-predictions__error" role="alert">{predictionError.message}</p>
          )}
          {currentGameState && possessionTeam && (
            <dl className="live-predictions__details">
              <div>
                <dt>Timeouts</dt>
                <dd>{possessionTeam.abbreviation} {offenseTimeouts} · {currentGameState.posteam_is_home ? liveTeams.away_team : liveTeams.home_team} {defenseTimeouts}</dd>
              </div>
              <div>
                <dt>Pre-game spread</dt>
                <dd>{homeSpread === null ? 'Unavailable' : formatSpread(liveTeams.home_team, homeSpread)}</dd>
              </div>
            </dl>
          )}
          {updatedTime && <span className="live-predictions__updated">Updated {updatedTime}</span>}
        </section>
        <div className="film-content">
          {currentGameState ? (
            <FilmStage game={liveTeams} state={currentGameState}
              clock={[formatPeriod(selectedGame.period), selectedGame.clock].filter(Boolean).join(' · ') || 'Clock unavailable'} />
          ) : (
            <FilmGameStatus label={currentStateError ? 'Live updates unavailable' : 'Live game'}
              title={selectedGame.name} message={gameStatus} error={Boolean(currentStateError)}
              onRetry={currentStateError ? retryGameState : undefined} />
          )}
          {currentGameState && (
            <FilmCalls down={currentGameState.down} context={{ game: liveTeams, possessionIsHome: currentGameState.posteam_is_home }}
              predictions={currentSituation?.predictions ?? null} baseline={liveBaseline} />
          )}
        </div>
      </article>
    )
  }

  return (
    <article className="film-replay film-replay--manual">
      <form className="film-desk" onSubmit={predictManualState}>
        <h2 className="film-kicker">Game situation</h2>
        <fieldset className="live-predictions__fieldset" disabled={predictionLoading}>
          <label className="live-predictions__input-group" htmlFor="manual-preset">
            <span>Preset</span>
            <select
              id="manual-preset"
              className="live-predictions__select"
              value={selectedPreset}
              onChange={(event) => selectPreset(event.target.value)}
            >
              <option value="">Choose a preset…</option>
              {MANUAL_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>{preset.label}</option>
              ))}
            </select>
          </label>

          <div className="live-predictions__manual-grid">
            <label className="live-predictions__input-group" htmlFor="manual-possession">
              <span>Possession</span>
              <select
                id="manual-possession"
                className="live-predictions__select"
                value={manualInputs.posteamIsHome ? 'home' : 'away'}
                onChange={(event) => updateManualInput('posteamIsHome', event.target.value === 'home')}
              >
                <option value="home">Home</option>
                <option value="away">Away</option>
              </select>
            </label>
            <label className="live-predictions__input-group" htmlFor="manual-down">
              <span>Down</span>
              <select
                id="manual-down"
                className="live-predictions__select"
                value={manualInputs.down}
                onChange={(event) => updateManualInput('down', Number(event.target.value))}
              >
                {[1, 2, 3, 4].map((down) => (
                  <option key={down} value={down}>{down}</option>
                ))}
              </select>
            </label>
            <label className="live-predictions__input-group" htmlFor="manual-quarter">
              <span>Quarter</span>
              <select
                id="manual-quarter"
                className="live-predictions__select"
                value={manualInputs.quarter}
                onChange={(event) => updateManualInput('quarter', Number(event.target.value))}
              >
                {[1, 2, 3, 4].map((quarter) => (
                  <option key={quarter} value={quarter}>{quarter}{quarter === 1 ? 'st' : quarter === 2 ? 'nd' : quarter === 3 ? 'rd' : 'th'}</option>
                ))}
              </select>
            </label>
            <div className="live-predictions__input-group">
              <label htmlFor="manual-time">
                <span>Clock</span>
                <output>{formatClock(manualInputs.secondsRemaining)}</output>
              </label>
              <input
                id="manual-time"
                type="range"
                min="0"
                max="900"
                step="5"
                value={manualInputs.secondsRemaining}
                onChange={(event) => updateManualInput('secondsRemaining', Number(event.target.value))}
              />
            </div>
          </div>

          <div className="live-predictions__manual-grid live-predictions__field-position">
            <div className="live-predictions__range-group">
              <label htmlFor="manual-ball-position">
                <span>Ball on</span>
                <output>{formatBallPosition(manualInputs.ballPosition)}</output>
              </label>
              <input
                id="manual-ball-position"
                type="range"
                min="1"
                max="99"
                step="1"
                value={manualInputs.ballPosition}
                onChange={(event) => updateManualInput('ballPosition', Number(event.target.value))}
              />
            </div>

            <div className="live-predictions__range-group">
              <label htmlFor="manual-yards-to-go">
                <span>Yards to go</span>
                <output>{manualInputs.yardsToGo}</output>
              </label>
              <input
                id="manual-yards-to-go"
                type="range"
                min="1"
                max={Math.min(50, 100 - manualInputs.ballPosition)}
                step="1"
                value={manualInputs.yardsToGo}
                onChange={(event) => updateManualInput('yardsToGo', Number(event.target.value))}
              />
            </div>
          </div>

          <div className="live-predictions__range-group">
            <label htmlFor="manual-score-differential">
              <span>Offense lead</span>
              <output>{manualInputs.scoreDifferential > 0 ? '+' : ''}{manualInputs.scoreDifferential}</output>
            </label>
            <input
              id="manual-score-differential"
              type="range"
              min="-30"
              max="30"
              step="1"
              value={manualInputs.scoreDifferential}
              onChange={(event) => updateManualInput('scoreDifferential', Number(event.target.value))}
            />
          </div>

          <div className="live-predictions__timeouts" role="group" aria-labelledby="manual-timeouts-heading">
            <p id="manual-timeouts-heading" className="live-predictions__field-label">Timeouts</p>
            <div className="live-predictions__manual-grid">
              <div className="live-predictions__input-group">
                <label htmlFor="manual-offense-timeouts">
                  <span>Offense<span className="sr-only"> timeouts</span></span>
                  <output>{manualInputs.posteamTimeouts}</output>
                </label>
                <input
                  id="manual-offense-timeouts"
                  type="range"
                  min="0"
                  max="3"
                  step="1"
                  value={manualInputs.posteamTimeouts}
                  onChange={(event) => updateManualInput('posteamTimeouts', Number(event.target.value))}
                />
              </div>
              <div className="live-predictions__input-group">
                <label htmlFor="manual-defense-timeouts">
                  <span>Defense<span className="sr-only"> timeouts</span></span>
                  <output>{manualInputs.defteamTimeouts}</output>
                </label>
                <input
                  id="manual-defense-timeouts"
                  type="range"
                  min="0"
                  max="3"
                  step="1"
                  value={manualInputs.defteamTimeouts}
                  onChange={(event) => updateManualInput('defteamTimeouts', Number(event.target.value))}
                />
              </div>
            </div>
          </div>

          <div className="live-predictions__range-group">
            <label htmlFor="manual-home-spread">
              <span>Home spread</span>
              <output>{formatSpread('Home', manualInputs.homeSpread)}</output>
            </label>
            <input
              id="manual-home-spread"
              aria-describedby="manual-home-spread-note"
              type="range"
              min="-14"
              max="14"
              step="0.5"
              value={manualInputs.homeSpread}
              onChange={(event) => updateManualInput('homeSpread', Number(event.target.value))}
            />
            <small id="manual-home-spread-note">Move right to favor Home.</small>
          </div>
        </fieldset>

        {predictionError?.source === 'manual' && (
          <p className="live-predictions__error" role="alert">{predictionError.message}</p>
        )}

        <div className="live-predictions__manual-actions">
          <button
            type="submit"
            className="live-predictions__action-button"
            disabled={predictionLoading}
          >
            {pendingSource === 'manual' ? 'Predicting…' : 'Predict'}
          </button>
          <button
            type="button"
            className="live-predictions__reset-button"
            onClick={resetManualInputs}
            disabled={predictionLoading}
          >
            Reset
          </button>
        </div>
      </form>

      <div className="film-content">
        <FilmStage game={manualTeams} state={manualGameState}
          clock={`Q${manualInputs.quarter} · ${formatClock(manualInputs.secondsRemaining)}`}
          onMoveMarker={moveManualMarker} />
        <FilmCalls down={manualInputs.down} context={{ game: manualTeams, possessionIsHome: manualGameState.posteam_is_home }}
          predictions={manualPredictions} baseline={manualBaseline} />
      </div>
    </article>
  )
}

export default LiveGamePredictions
