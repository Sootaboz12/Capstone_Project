import { useEffect, useRef, useState, type FormEvent } from 'react'
import TeamCrest from '../components/Teamcrest'
import { teams, type Team } from '../data/teams'
import './LiveGamePredictions.css'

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

interface GameState {
  game_seconds_remaining: number
  half_seconds_remaining: number
  down: number
  ydstogo: number
  yardline_100: number
  score_differential: number
  posteam_timeouts_remaining: number
  defteam_timeouts_remaining: number
  posteam_is_home: boolean
  posteam_spread: number
}

type ManualGameState = Omit<GameState, 'half_seconds_remaining'>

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

type PlayType = 'run' | 'pass' | 'punt' | 'field_goal'
type PredictionMap = Partial<Record<PlayType, number>>
type PageTab = 'live' | 'manual'
type PredictionSource = 'live' | 'manual'

const COOLDOWN_MS = 15_000
const COOLDOWN_STORAGE_KEY = 'live-prediction-cooldown-until'
const REFRESH_MS = 30_000
const PLAY_ORDER: PlayType[] = ['run', 'pass', 'punt', 'field_goal']
const PLAY_LABELS: Record<PlayType, string> = {
  run: 'Run',
  pass: 'Pass',
  punt: 'Punt',
  field_goal: 'Field goal',
}
const ESPN_ABBR_ALIASES: Record<string, string> = { JAC: 'JAX', WSH: 'WAS' }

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

function isPredictionMap(value: unknown): value is PredictionMap {
  if (!isRecord(value)) return false
  const entries = Object.entries(value)
  return (
    entries.length > 0 &&
    entries.every(([play, probability]) => {
      const playType = PLAY_ORDER.find((allowedPlay) => allowedPlay === play)
      return (
        playType !== undefined &&
        typeof probability === 'number' &&
        Number.isFinite(probability) &&
        probability >= 0 &&
        probability <= 1
      )
    })
  )
}

function findTeam(abbreviation: string): Team | undefined {
  const normalizedAbbreviation = ESPN_ABBR_ALIASES[abbreviation] ?? abbreviation
  return teams.find((team) => team.abbr === normalizedAbbreviation)
}

function readCooldownUntil(): number {
  try {
    const stored = window.localStorage.getItem(COOLDOWN_STORAGE_KEY)
    const until = Number(stored)
    return Number.isFinite(until) && until > Date.now() ? until : 0
  } catch (error) {
    console.error('Could not read the prediction cooldown.', error)
    return 0
  }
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
  if (period === null) return ''
  if (period > 4) return period === 5 ? 'OT' : `${period - 4}OT`
  return `Q${period}`
}

function formatOption(game: LiveGame): string {
  const matchup = `${game.away_team.abbreviation} @ ${game.home_team.abbreviation}`
  if (game.state === 'in') {
    return `${matchup} · ${formatPeriod(game.period)} ${game.clock ?? ''}`.trim()
  }
  return `${matchup} · ${game.state === 'post' ? 'Final' : game.status}`
}

function formatDown(down: number): string {
  const suffix = down === 1 ? 'st' : down === 2 ? 'nd' : down === 3 ? 'rd' : 'th'
  return `${down}${suffix}`
}

function formatFieldPosition(yardsToGoal: number): string {
  if (yardsToGoal <= 50) return `Opponent ${yardsToGoal}`
  return `Own ${100 - yardsToGoal}`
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

function getManualGameState(inputs: ManualInputs): ManualGameState {
  const homeSpread = inputs.posteamIsHome ? inputs.homeSpread : -inputs.homeSpread
  return {
    game_seconds_remaining: (4 - inputs.quarter) * 900 + inputs.secondsRemaining,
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

function LiveTeamCrest({ abbreviation }: { abbreviation: string }) {
  const team = findTeam(abbreviation)
  return team ? (
    <TeamCrest team={team} size="md" />
  ) : (
    <span className="live-predictions__crest-fallback">{abbreviation}</span>
  )
}

function ProbabilityPanel({
  predictions,
  possessionLabel,
  loading,
  error,
}: {
  predictions: PredictionMap | null
  possessionLabel: string
  loading: boolean
  error: string | null
}) {
  const rankedPlays = PLAY_ORDER
    .filter((play) => predictions?.[play] !== undefined)
    .sort((left, right) => (predictions?.[right] ?? 0) - (predictions?.[left] ?? 0))
  const bestPlay = rankedPlays[0]
  const bestProbability = bestPlay ? predictions?.[bestPlay] ?? 0 : null

  return (
    <section className="live-predictions__panel live-predictions__probability-panel" aria-labelledby="win-probability-heading">
      <h2 id="win-probability-heading">Win probability</h2>
      {bestPlay && bestProbability !== null ? (
        <div className="live-predictions__best-result">
          <strong>{(bestProbability * 100).toFixed(1)}%</strong>
          <span>
            Highest estimate for {possessionLabel} if the next play is a {PLAY_LABELS[bestPlay].toLowerCase()}
          </span>
          <div className="live-predictions__split-bar" aria-hidden="true">
            <span style={{ width: `${bestProbability * 100}%` }} />
            <span style={{ width: `${(1 - bestProbability) * 100}%` }} />
          </div>
          <div className="live-predictions__split-labels">
            <span>{possessionLabel} {(bestProbability * 100).toFixed(1)}%</span>
            <span>Other team {((1 - bestProbability) * 100).toFixed(1)}%</span>
          </div>
        </div>
      ) : (
        <div className="live-predictions__best-placeholder" role="status">
          {loading
            ? 'Calculating play-specific win probabilities…'
            : 'Run a prediction to see the win probability for each next-play option.'}
        </div>
      )}

      <h3 className="live-predictions__scenario-heading">If the next play is…</h3>
      {error && <p className="live-predictions__error" role="alert">{error}</p>}

      {rankedPlays.length > 0 ? (
        <div className="live-predictions__table" role="table" aria-label="Win probability by next play">
          <div className="live-predictions__table-head" role="row">
            <span role="columnheader">Play</span>
            <span role="columnheader">Win prob.</span>
          </div>
          {rankedPlays.map((play) => {
            const probability = predictions?.[play] ?? 0
            const percentage = probability * 100
            return (
              <div className="live-predictions__table-row" role="row" key={play}>
                <span className="live-predictions__play-name" role="cell">
                  {PLAY_LABELS[play]}
                  {play === bestPlay && <span className="live-predictions__best-badge">highest</span>}
                </span>
                <span className="live-predictions__play-probability" role="cell">
                  <span>{percentage.toFixed(1)}%</span>
                  <span className="live-predictions__probability-track" aria-hidden="true">
                    <span style={{ width: `${percentage}%` }} />
                  </span>
                </span>
              </div>
            )
          })}
        </div>
      ) : (
        !loading && <p className="live-predictions__empty-results">Prediction results will appear here.</p>
      )}

      <p className="live-predictions__disclaimer">
        These are conditional model estimates for the team with the ball. They are not additive
        and are not guarantees.
      </p>
    </section>
  )
}

function LiveGamePredictions() {
  const [activeTab, setActiveTab] = useState<PageTab>('live')
  const [games, setGames] = useState<LiveGame[]>([])
  const [selectedGameId, setSelectedGameId] = useState('')
  const [gamesLoading, setGamesLoading] = useState(true)
  const [gamesError, setGamesError] = useState<string | null>(null)
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [gameStateId, setGameStateId] = useState('')
  const [stateError, setStateError] = useState<string | null>(null)
  const [stateErrorGameId, setStateErrorGameId] = useState('')
  const [stateUpdatedAt, setStateUpdatedAt] = useState<number | null>(null)
  const [livePredictions, setLivePredictions] = useState<PredictionMap | null>(null)
  const [livePredictionsGameId, setLivePredictionsGameId] = useState('')
  const [manualPredictions, setManualPredictions] = useState<PredictionMap | null>(null)
  const [manualInputs, setManualInputs] = useState<ManualInputs>(DEFAULT_MANUAL_INPUTS)
  const [selectedPreset, setSelectedPreset] = useState('')
  const [livePredictionError, setLivePredictionError] = useState<string | null>(null)
  const [manualPredictionError, setManualPredictionError] = useState<string | null>(null)
  const [predictionLoading, setPredictionLoading] = useState(false)
  const [cooldownUntil, setCooldownUntil] = useState(readCooldownUntil)
  const [clockNow, setClockNow] = useState(() => Date.now())
  const predictionInFlight = useRef(false)
  const cooldownUntilRef = useRef(cooldownUntil)

  const selectedGame = games.find((game) => game.id === selectedGameId)
  const selectedEventId = selectedGame?.id ?? ''
  const selectedGameState = selectedGame?.state ?? ''
  const currentGameState = gameStateId === selectedEventId ? gameState : null
  const currentStateError = stateErrorGameId === selectedEventId ? stateError : null
  const currentLivePredictions =
    livePredictionsGameId === selectedEventId ? livePredictions : null
  const currentManualPredictions = manualPredictions
  const stateLoading = Boolean(
    selectedGameState === 'in' && !currentGameState && !currentStateError,
  )
  const possessionTeam = selectedGame && currentGameState
    ? getPossessionTeam(selectedGame, currentGameState)
    : null
  const secondsUntilNextPrediction = Math.max(
    0,
    Math.ceil((cooldownUntil - clockNow) / 1000),
  )

  useEffect(() => {
    const controller = new AbortController()
    let requestPending = false

    async function refreshScoreboard() {
      if (requestPending) return
      requestPending = true

      try {
        const response = await fetch('/live_games?include_all=true', {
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

        setGames(validGames)
        setSelectedGameId((currentGameId) =>
          validGames.some((game) => game.id === currentGameId)
            ? currentGameId
            : validGames.find((game) => game.state === 'in')?.id
              ?? validGames[0]?.id
              ?? '',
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

    void refreshScoreboard()
    const timer = autoRefresh
      ? window.setInterval(() => void refreshScoreboard(), REFRESH_MS)
      : undefined
    return () => {
      controller.abort()
      if (timer !== undefined) window.clearInterval(timer)
    }
  }, [autoRefresh])

  useEffect(() => {
    if (selectedGameState !== 'in' || !selectedEventId) return

    const controller = new AbortController()
    let requestPending = false

    async function refreshGameState() {
      if (requestPending) return
      requestPending = true

      try {
        const response = await fetch(
          `/games/${encodeURIComponent(selectedEventId)}/state`,
          { signal: controller.signal },
        )
        const payload = await readJsonResponse(response)
        if (!isRecord(payload) || !isGameState(payload.game_state)) {
          throw new Error('The live game state API returned data in an unexpected format.')
        }

        setGameState(payload.game_state)
        setGameStateId(selectedEventId)
        setStateError(null)
        setStateUpdatedAt(Date.now())
      } catch (error) {
        if (controller.signal.aborted) return
        setStateError(error instanceof Error ? error.message : 'Could not load the live game state.')
        setStateErrorGameId(selectedEventId)
      } finally {
        requestPending = false
      }
    }

    void refreshGameState()
    const timer = autoRefresh
      ? window.setInterval(() => void refreshGameState(), REFRESH_MS)
      : undefined
    return () => {
      controller.abort()
      if (timer !== undefined) window.clearInterval(timer)
    }
  }, [autoRefresh, selectedEventId, selectedGameState])

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return

    const timer = window.setInterval(() => {
      const now = Date.now()
      setClockNow(now)
      if (now >= cooldownUntil) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [cooldownUntil])

  useEffect(() => {
    function syncCooldown(event: StorageEvent) {
      if (event.key !== COOLDOWN_STORAGE_KEY) return
      const until = Number(event.newValue)
      const nextCooldownUntil = Number.isFinite(until) && until > Date.now() ? until : 0
      cooldownUntilRef.current = nextCooldownUntil
      setCooldownUntil(nextCooldownUntil)
      setClockNow(Date.now())
    }

    window.addEventListener('storage', syncCooldown)
    return () => window.removeEventListener('storage', syncCooldown)
  }, [])

  async function requestPrediction(
    url: string,
    init: RequestInit,
    source: PredictionSource,
  ) {
    if (predictionInFlight.current || Date.now() < cooldownUntilRef.current) return

    predictionInFlight.current = true
    setPredictionLoading(true)
    if (source === 'live') setLivePredictionError(null)
    else setManualPredictionError(null)

    try {
      const response = await fetch(url, init)
      const payload = await readJsonResponse(response)
      if (!isPredictionMap(payload)) {
        throw new Error('The prediction API returned data in an unexpected format.')
      }

      if (source === 'live') {
        setLivePredictions(payload)
        setLivePredictionsGameId(selectedGameId)
      } else {
        setManualPredictions(payload)
      }

      const nextCooldownUntil = Date.now() + COOLDOWN_MS
      cooldownUntilRef.current = nextCooldownUntil
      setCooldownUntil(nextCooldownUntil)
      setClockNow(Date.now())
      try {
        window.localStorage.setItem(COOLDOWN_STORAGE_KEY, String(nextCooldownUntil))
      } catch (error) {
        console.error('Could not save the prediction cooldown.', error)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not generate a prediction.'
      if (source === 'live') setLivePredictionError(message)
      else setManualPredictionError(message)
    } finally {
      predictionInFlight.current = false
      setPredictionLoading(false)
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
    const gameState = getManualGameState(manualInputs)
    void requestPrediction(
      '/predict',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gameState),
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
    setManualPredictionError(null)
  }

  function selectGame(gameId: string) {
    setSelectedGameId(gameId)
    setLivePredictions(null)
    setLivePredictionsGameId('')
    setLivePredictionError(null)
  }

  function selectPreset(presetId: string) {
    setSelectedPreset(presetId)
    const preset = MANUAL_PRESETS.find((item) => item.id === presetId)
    if (!preset) return
    setManualInputs(preset.inputs)
    setManualPredictions(null)
    setManualPredictionError(null)
  }

  function resetManualInputs() {
    setSelectedPreset('')
    setManualInputs(DEFAULT_MANUAL_INPUTS)
    setManualPredictions(null)
    setManualPredictionError(null)
  }

  const liveGroups = [
    { key: 'in', label: 'Live now', games: games.filter((game) => game.state === 'in') },
    { key: 'pre', label: 'Starting later', games: games.filter((game) => game.state === 'pre') },
    { key: 'post', label: 'Final', games: games.filter((game) => game.state === 'post') },
  ] as const
  const liveReady = Boolean(
    selectedGame?.state === 'in' && currentGameState && !stateLoading,
  )
  const liveButtonDisabled =
    !liveReady || predictionLoading || secondsUntilNextPrediction > 0
  const manualButtonDisabled = predictionLoading || secondsUntilNextPrediction > 0
  const homeSpread = currentGameState
    ? currentGameState.posteam_is_home
      ? currentGameState.posteam_spread
      : -currentGameState.posteam_spread
    : null
  const offenseTimeouts = currentGameState?.posteam_timeouts_remaining
  const defenseTimeouts = currentGameState?.defteam_timeouts_remaining
  const updatedTime = stateUpdatedAt === null
    ? 'Not updated'
    : `Updated ${new Date(stateUpdatedAt).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
    })}`

  return (
    <section className="live-predictions-page">
      <div className="live-predictions__content">
        <header className="live-predictions__heading">
          <p>NextPlay NFL</p>
          <h1>Live game predictions</h1>
          <span>Compare next-play win probabilities or explore a custom game situation.</span>
        </header>
        <div className="live-predictions__tabs" role="tablist" aria-label="Prediction mode">
          <button
            type="button"
            role="tab"
            id="manual-tab"
            aria-selected={activeTab === 'manual'}
            aria-controls="manual-panel"
            className={activeTab === 'manual' ? 'is-active' : ''}
            onClick={() => setActiveTab('manual')}
          >
            Manual input
          </button>
          <button
            type="button"
            role="tab"
            id="live-tab"
            aria-selected={activeTab === 'live'}
            aria-controls="live-panel"
            className={activeTab === 'live' ? 'is-active' : ''}
            onClick={() => setActiveTab('live')}
          >
            Live game
          </button>
        </div>

        {activeTab === 'live' ? (
          <div id="live-panel" role="tabpanel" aria-labelledby="live-tab" className="live-predictions__columns">
            <section className="live-predictions__panel live-predictions__game-panel" aria-labelledby="choose-game-heading">
              <h2 id="choose-game-heading">Choose a game</h2>
              <label className="live-predictions__field-label" htmlFor="live-game-select">Game</label>
              <select
                id="live-game-select"
                className="live-predictions__select"
                value={selectedGameId}
                onChange={(event) => selectGame(event.target.value)}
                disabled={gamesLoading && games.length === 0}
              >
                <option value="" disabled>Choose a game…</option>
                {liveGroups.map((group) => group.games.length > 0 && (
                  <optgroup key={group.key} label={group.label}>
                    {group.games.map((game) => (
                      <option key={game.id} value={game.id}>{formatOption(game)}</option>
                    ))}
                  </optgroup>
                ))}
              </select>

              {gamesError && <p className="live-predictions__error" role="alert">{gamesError}</p>}
              {gamesLoading && games.length === 0 ? (
                <p className="live-predictions__message" role="status">Loading today&apos;s scoreboard…</p>
              ) : selectedGame ? (
                <>
                  <div className="live-predictions__scoreboard">
                    <div className="live-predictions__score-team">
                      <LiveTeamCrest abbreviation={selectedGame.away_team.abbreviation} />
                      <span>{selectedGame.away_team.abbreviation}</span>
                      <strong>{selectedGame.away_score}</strong>
                      {possessionTeam?.abbreviation === selectedGame.away_team.abbreviation && (
                        <span className="live-predictions__ball-marker">● ball</span>
                      )}
                    </div>
                    <div className="live-predictions__score-clock">
                      <span>{selectedGame.state === 'in' ? formatPeriod(selectedGame.period) : selectedGame.status}</span>
                      {selectedGame.state === 'in' && <span>{selectedGame.clock}</span>}
                    </div>
                    <div className="live-predictions__score-team">
                      <LiveTeamCrest abbreviation={selectedGame.home_team.abbreviation} />
                      <span>{selectedGame.home_team.abbreviation}</span>
                      <strong>{selectedGame.home_score}</strong>
                      {possessionTeam?.abbreviation === selectedGame.home_team.abbreviation && (
                        <span className="live-predictions__ball-marker">● ball</span>
                      )}
                    </div>
                  </div>

                  {selectedGame.state === 'in' ? (
                    stateLoading ? (
                      <p className="live-predictions__message" role="status">Loading live situation…</p>
                    ) : currentGameState && possessionTeam ? (
                      <dl className="live-predictions__details">
                        <div>
                          <dt>Situation</dt>
                          <dd>{formatDown(currentGameState.down)} &amp; {currentGameState.ydstogo}, ball on {formatFieldPosition(currentGameState.yardline_100)}</dd>
                        </div>
                        <div>
                          <dt>Timeouts</dt>
                          <dd>{possessionTeam.abbreviation} {offenseTimeouts} · {possessionTeam.abbreviation === selectedGame.home_team.abbreviation ? selectedGame.away_team.abbreviation : selectedGame.home_team.abbreviation} {defenseTimeouts}</dd>
                        </div>
                        <div>
                          <dt>Pre-game spread</dt>
                          <dd>{homeSpread === null ? 'Unavailable' : formatSpread(selectedGame.home_team.abbreviation, homeSpread)}</dd>
                        </div>
                      </dl>
                    ) : (
                      <p className="live-predictions__message" role={currentStateError ? 'alert' : 'status'}>
                        {currentStateError ?? 'Waiting for a valid live possession.'}
                      </p>
                    )
                  ) : (
                    <p className="live-predictions__message">
                      {selectedGame.state === 'pre'
                        ? 'This game has not started. Live situation and predictions will be available at kickoff.'
                        : 'This game is final. Live predictions are no longer available.'}
                    </p>
                  )}
                </>
              ) : (
                <p className="live-predictions__message">
                  {gamesError ? 'The scoreboard could not be loaded.' : 'No games are listed on today’s scoreboard.'}
                </p>
              )}

              <div className="live-predictions__actions">
                <button
                  type="button"
                  className="live-predictions__action-button"
                  disabled={liveButtonDisabled}
                  onClick={predictLiveGame}
                >
                  {predictionLoading && activeTab === 'live'
                    ? 'Predicting…'
                    : secondsUntilNextPrediction > 0
                      ? `Wait ${secondsUntilNextPrediction}s`
                      : 'Predict'}
                </button>
                <label className="live-predictions__auto-refresh">
                  <input
                    type="checkbox"
                    checked={autoRefresh}
                    onChange={(event) => setAutoRefresh(event.target.checked)}
                  />
                  Auto-refresh every 30 s
                </label>
                <span className="live-predictions__updated">{updatedTime}</span>
              </div>

              {secondsUntilNextPrediction > 0 && (
                <div
                  className="live-predictions__cooldown"
                  role="progressbar"
                  aria-label="Prediction cooldown"
                  aria-valuemin={0}
                  aria-valuemax={15}
                  aria-valuenow={15 - secondsUntilNextPrediction}
                >
                  <span style={{ width: `${((15 - secondsUntilNextPrediction) / 15) * 100}%` }} />
                </div>
              )}
              <p className="live-predictions__note">
                Scoreboard and game state come from the live feed; the pre-game line is taken from the odds feed or schedule.
              </p>
            </section>

            <ProbabilityPanel
              predictions={currentLivePredictions}
              possessionLabel={possessionTeam?.abbreviation ?? 'Team with the ball'}
              loading={predictionLoading && activeTab === 'live'}
              error={livePredictionError}
            />
          </div>
        ) : (
          <div id="manual-panel" role="tabpanel" aria-labelledby="manual-tab" className="live-predictions__columns">
            <form className="live-predictions__panel live-predictions__manual-panel" onSubmit={predictManualState}>
              <h2>Game situation</h2>
              <fieldset className="live-predictions__fieldset" disabled={predictionLoading}>
                <label className="live-predictions__field-label" htmlFor="manual-preset">Start from an example</label>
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

                <div className="live-predictions__manual-grid">
                  <label className="live-predictions__input-group" htmlFor="manual-possession">
                    <span>Team with the ball</span>
                    <select
                      id="manual-possession"
                      className="live-predictions__select"
                      value={manualInputs.posteamIsHome ? 'home' : 'away'}
                      onChange={(event) => updateManualInput('posteamIsHome', event.target.value === 'home')}
                    >
                      <option value="home">Home team</option>
                      <option value="away">Away team</option>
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
                      <span>Time left in quarter</span>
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
                  <small>Own end zone on the left, opponent&apos;s end zone on the right.</small>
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
                  <small>Limited to the distance to the end zone (goal to go).</small>
                </div>

                <div className="live-predictions__range-group">
                  <label htmlFor="manual-score-differential">
                    <span>Score: team with the ball leads by</span>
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
                  <small>Negative means the team with the ball is trailing.</small>
                </div>

                <div className="live-predictions__manual-grid live-predictions__timeouts">
                  <div className="live-predictions__input-group">
                    <label htmlFor="manual-offense-timeouts">
                      <span>Timeouts, team with the ball</span>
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
                      <span>Timeouts, defense</span>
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

                <div className="live-predictions__range-group">
                  <label htmlFor="manual-home-spread">
                    <span>Pre-game spread</span>
                    <output>{formatSpread('Home', manualInputs.homeSpread)}</output>
                  </label>
                  <input
                    id="manual-home-spread"
                    type="range"
                    min="-14"
                    max="14"
                    step="0.5"
                    value={manualInputs.homeSpread}
                    onChange={(event) => updateManualInput('homeSpread', Number(event.target.value))}
                  />
                  <small>From the home team&apos;s side; positive means the home team was favored.</small>
                </div>
              </fieldset>

              <div className="live-predictions__manual-actions">
                <button
                  type="submit"
                  className="live-predictions__action-button"
                  disabled={manualButtonDisabled}
                >
                  {predictionLoading && activeTab === 'manual'
                    ? 'Predicting…'
                    : secondsUntilNextPrediction > 0
                      ? `Wait ${secondsUntilNextPrediction}s`
                      : 'Predict'}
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

              {secondsUntilNextPrediction > 0 && (
                <div
                  className="live-predictions__cooldown"
                  role="progressbar"
                  aria-label="Prediction cooldown"
                  aria-valuemin={0}
                  aria-valuemax={15}
                  aria-valuenow={15 - secondsUntilNextPrediction}
                >
                  <span style={{ width: `${((15 - secondsUntilNextPrediction) / 15) * 100}%` }} />
                </div>
              )}
            </form>

            <ProbabilityPanel
              predictions={currentManualPredictions}
              possessionLabel={manualInputs.posteamIsHome ? 'Home' : 'Away'}
              loading={predictionLoading && activeTab === 'manual'}
              error={manualPredictionError}
            />
          </div>
        )}
      </div>
    </section>
  )
}

export default LiveGamePredictions
