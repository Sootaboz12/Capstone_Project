import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import BriefForecast from '../components/BriefForecast'
import ManualForecast from '../components/ManualForecast'
import SnapPicker from '../components/SnapPicker'
import {
  callsForDown, possessionTeams, replayTeam, type BriefLayout, type BriefMode, type GameTeams, type PlayCall,
  type ReplayGame, type ReplaySnap,
} from '../data/sundayBrief'
import { useReplayForecast } from '../hooks/useReplayForecast'
import originalReplayIcon from '../app/assets/sunday-brief/replay.svg'
import './SundayBrief.css'
import './BriefLayouts.css'
import './BriefReplayDesigns.css'

type Request<T> = { status: 'loading' } | { status: 'error'; code?: number } | { status: 'success'; data: T }

function useReplayRequest<T>(url: string, refresh = 0): Request<T> {
  const [result, setResult] = useState<{ url: string; response: Request<T> }>()

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) {
          if (!controller.signal.aborted) setResult({ url, response: { status: 'error', code: response.status } })
          return
        }
        const data: T = await response.json()
        if (!controller.signal.aborted) setResult({ url, response: { status: 'success', data } })
      } catch {
        if (!controller.signal.aborted) setResult({ url, response: { status: 'error' } })
      }
    }
    void load()
    return () => controller.abort()
  }, [url, refresh])

  return result?.url === url ? result.response : { status: 'loading' }
}

function ReplayBoard({ game, snaps, layout, onBrowse }: {
  game: ReplayGame
  snaps: ReplaySnap[]
  layout: BriefLayout
  onBrowse: () => void
}) {
  const [snapIndex, setSnapIndex] = useState(0)
  const [selectedCall, setSelectedCall] = useState<PlayCall>('pass')
  const [pickerOpen, setPickerOpen] = useState(false)
  const snap = snaps[snapIndex]
  const forecast = useReplayForecast(snap)
  const [offense] = possessionTeams(game, snap)

  function chooseSnap(index: number) {
    setSnapIndex(index)
    if (!callsForDown(snaps[index].state.down).includes(selectedCall)) setSelectedCall('pass')
  }

  return (
    <>
      <BriefForecast game={game} snap={snap} layout={layout} mode="past" forecast={forecast} selectedCall={selectedCall}
        onSelectCall={setSelectedCall} onChooseSnap={() => setPickerOpen(true)}
        replay={{ snaps, index: snapIndex, onChoose: chooseSnap, onBrowse }}
        controls={(
          <nav className="sunday-brief__snap-controls" aria-label="Replay snaps">
            <button type="button" disabled={snapIndex === 0} onClick={() => chooseSnap(snapIndex - 1)}>Previous snap</button>
            <span className="brief-snap-count" aria-live="polite">Snap {snapIndex + 1} of {snaps.length} · {replayTeam(offense).name} ball</span>
            <button type="button" disabled={snapIndex === snaps.length - 1} onClick={() => chooseSnap(snapIndex + 1)}>Next snap</button>
            {layout !== 'original' && (
              <>
                <button type="button" onClick={() => setPickerOpen(true)} aria-haspopup="dialog">Choose a snap</button>
                <button type="button" className="brief-browse" onClick={onBrowse}>Browse games</button>
              </>
            )}
          </nav>
        )}
      />
      {pickerOpen && (
        <SnapPicker game={game} snaps={snaps} currentSnap={snap}
          onSelect={(nextSnap) => {
            chooseSnap(snaps.indexOf(nextSnap))
            setPickerOpen(false)
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </>
  )
}

function RecordedReplay({ game, layout, onBrowse }: { game: ReplayGame; layout: BriefLayout; onBrowse: () => void }) {
  const [refresh, setRefresh] = useState(0)
  const result = useReplayRequest<ReplaySnap[]>(`/past_games/${game.game_id}/plays`, refresh)
  if (result.status !== 'success' || !result.data.length) {
    return (
      <section className="brief-replay-status">
        {layout === 'film' && <h1>{replayTeam(game.away_team).name} vs. {replayTeam(game.home_team).name}</h1>}
        {result.status === 'loading' && <p role="status">Loading recorded snaps…</p>}
        {result.status === 'error' && <p role="alert">Could not load recorded snaps for this game.</p>}
        {result.status === 'success' && <p role="status">Play-by-play data is unavailable for this game.</p>}
        <div className="brief-replay-status__actions">
          {result.status === 'error' && <button type="button" className="brief-browse" onClick={() => setRefresh((value) => value + 1)}>Retry</button>}
          {layout !== 'original' && <button type="button" className="brief-browse" onClick={onBrowse}>Change game</button>}
        </div>
      </section>
    )
  }
  return <ReplayBoard game={game} snaps={result.data} layout={layout} onBrowse={onBrowse} />
}

const now = new Date()
const latestSeason = now.getFullYear() - (now.getMonth() < 8 ? 1 : 0)
const seasons = Array.from({ length: latestSeason - 1999 + 1 }, (_, index) => latestSeason - index)

function PastGames({ layout }: { layout: BriefLayout }) {
  const [season, setSeason] = useState(latestSeason)
  const [selectedWeek, setSelectedWeek] = useState<number>()
  const [gameId, setGameId] = useState('')
  const [libraryLayout, setLibraryLayout] = useState<BriefLayout>()
  const [refresh, setRefresh] = useState(0)
  const result = useReplayRequest<ReplayGame[]>(`/past_games?season=${season}`, refresh)
  const games = result.status === 'success' ? result.data : []
  const weeks = [...new Set(games.map((game) => game.week))]
  const week = selectedWeek ?? weeks[0]
  const weekGames = games.filter((game) => game.week === week)
  const game = weekGames.find((entry) => entry.game_id === gameId) ?? weekGames[0]
  const inlineArchive = layout === 'original'
  const showLibrary = !inlineArchive && (libraryLayout === layout || !game)

  return (
    <>
      {game && (
        <div className="brief-recorded-replay" hidden={showLibrary}>
          <RecordedReplay game={game} key={game.game_id} layout={layout} onBrowse={() => setLibraryLayout(layout)} />
        </div>
      )}
      {(inlineArchive || showLibrary) && (
        <section className={`sunday-brief__index${showLibrary ? ' brief-library' : ''}`} aria-labelledby="game-index">
          <h2 id="game-index">{showLibrary ? 'Find a replay' : 'Games'}</h2>
          <div className="sunday-brief__game-filters">
            <label>
              Season
              <select value={season} onChange={(event) => {
                setSeason(Number(event.target.value))
                setSelectedWeek(undefined)
                setGameId('')
              }}>
                {seasons.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
            </label>
            <label>
              Week
              <select value={week ?? ''} disabled={!weeks.length} onChange={(event) => {
                setSelectedWeek(Number(event.target.value))
                setGameId('')
              }}>
                {!weeks.length && <option value="">No weeks</option>}
                {weeks.map((number) => <option key={number} value={number}>Week {number}</option>)}
              </select>
            </label>
          </div>
          {result.status === 'loading' && <p role="status">Loading completed games…</p>}
          {result.status === 'error' && (
            <div className="brief-replay-status__actions">
              <p role="alert">Could not load completed games for this season.</p>
              <button type="button" className="brief-browse" onClick={() => setRefresh((value) => value + 1)}>Retry</button>
            </div>
          )}
          {result.status === 'success' && !weekGames.length && <p role="status">No completed games are available for this season.</p>}
          <ul className="sunday-brief__games">
            {weekGames.map((entry) => (
              <li key={entry.game_id}>
                <button type="button" aria-pressed={entry === game} onClick={() => {
                  setGameId(entry.game_id)
                  setLibraryLayout(undefined)
                }}>
                  <strong>{replayTeam(entry.away_team).name} at {replayTeam(entry.home_team).name}</strong>
                  <span>{entry === game ? 'Current replay' : entry.gameday}</span>
                  {inlineArchive ? <img src={originalReplayIcon} alt="" />
                    : <span className="brief-open-forecast">Open forecast ›</span>}
                </button>
              </li>
            ))}
          </ul>
          {showLibrary && game && <button type="button" className="brief-browse" onClick={() => setLibraryLayout(undefined)}>Back to forecast</button>}
        </section>
      )}
    </>
  )
}

interface LiveGame {
  id: string
  name: string
  home_team: { abbreviation: string }
  away_team: { abbreviation: string }
}

function LiveGameSelect({ games, selected = '', onSelect }: { games: LiveGame[]; selected?: string; onSelect: (game: LiveGame) => void }) {
  return (
    <label className="brief-live-game">Game
      <select value={selected} onChange={(event) => {
        const game = games.find((entry) => entry.id === event.target.value)
        if (game) onSelect(game)
      }}>
        <option value="" disabled>Choose a game…</option>
        {games.map((game) => <option key={game.id} value={game.id}>{game.name}</option>)}
      </select>
    </label>
  )
}

function LiveForecast({ event, games, layout, onSelect, onBrowse }: {
  event: LiveGame
  games: LiveGame[]
  layout: BriefLayout
  onSelect: (game: LiveGame) => void
  onBrowse: () => void
}) {
  const [selectedCall, setSelectedCall] = useState<PlayCall>('pass')
  const [refreshPreference, setRefreshPreference] = useState<boolean>()
  const autoRefresh = refreshPreference ?? layout === 'arcade'
  const [refresh, setRefresh] = useState(0)
  const result = useReplayRequest<ReplaySnap>(`/games/${encodeURIComponent(event.id)}/snapshot`, refresh)
  const snap = result.status === 'success' ? result.data : null
  const forecast = useReplayForecast(snap)
  const game: GameTeams = { away_team: event.away_team.abbreviation, home_team: event.home_team.abbreviation }

  useEffect(() => {
    if (!autoRefresh) return
    const timer = window.setInterval(() => setRefresh((value) => value + 1), 30_000)
    return () => window.clearInterval(timer)
  }, [autoRefresh])

  const controls = (
    <div className="sunday-brief__snap-controls">
      <LiveGameSelect games={games} selected={event.id} onSelect={onSelect} />
      <button type="button" onClick={() => setRefresh((value) => value + 1)}>Predict</button>
      <label className="brief-live-refresh">
        <input type="checkbox" checked={autoRefresh} onChange={(event) => setRefreshPreference(event.target.checked)} />
        Auto-refresh every 30 s
      </label>
      <button type="button" className="brief-browse" onClick={onBrowse}>Browse games</button>
    </div>
  )

  if (!snap) {
    return (
      <section className="brief-live-status">
        <h1>{event.name}</h1>
        {result.status === 'loading' && <p role="status">Loading live situation…</p>}
        {result.status === 'error' && (
          <p role="alert">{result.code === 422 ? 'No pre-snap situation is available from the live feed yet.' : 'Could not load the live situation.'}</p>
        )}
        {controls}
      </section>
    )
  }

  return <BriefForecast game={game} snap={snap} layout={layout} mode="live" forecast={forecast} selectedCall={selectedCall}
    onSelectCall={setSelectedCall} controls={controls} />
}

function LiveGames({ layout }: { layout: BriefLayout }) {
  const [event, setEvent] = useState<LiveGame>()
  const [refresh, setRefresh] = useState(0)
  const result = useReplayRequest<LiveGame[]>('/live_games', refresh)

  if (event) return <LiveForecast event={event} games={result.status === 'success' ? result.data : [event]} layout={layout}
    onSelect={setEvent} onBrowse={() => {
    setEvent(undefined)
    setRefresh((value) => value + 1)
  }} />

  return (
    <section className="sunday-brief__index brief-library" aria-labelledby="live-heading">
      <h1 id="live-heading">Live games</h1>
      {result.status === 'loading' && <p role="status">Loading live games…</p>}
      {result.status === 'error' && <p role="alert">Could not load live games.</p>}
      {result.status === 'success' && !result.data.length && <p role="status">No NFL games are live right now.</p>}
      <button type="button" className="brief-browse" onClick={() => setRefresh((value) => value + 1)}>Refresh games</button>
      {result.status === 'success' && result.data.length > 0 && (
        <div className="sunday-brief__game-filters">
          <LiveGameSelect games={result.data} onSelect={setEvent} />
        </div>
      )}
    </section>
  )
}

function Landing() {
  const { layout, mode } = useOutletContext<{ layout: BriefLayout; mode: BriefMode }>()
  return (
    <div className="sunday-brief" id="top">
      {mode === 'past' && <PastGames layout={layout} />}
      {mode === 'live' && <LiveGames layout={layout} />}
      {mode === 'manual' && <ManualForecast layout={layout} />}
    </div>
  )
}

export default Landing
