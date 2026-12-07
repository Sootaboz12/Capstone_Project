import { useEffect, useState } from 'react'
import ChalkboardField from '../components/ChalkboardField'
import LiveGamesCarousel from '../components/LiveGamesCarousel'
import SnapPicker from '../components/SnapPicker'
import { lineToGain, playCalls, possessionTeams, quarterLabel, replayTeam, snapSituation, type PlayCall, type ReplayGame, type ReplaySnap } from '../data/sundayBrief'
import { useReplayForecast, type ReplayForecast } from '../hooks/useReplayForecast'
import clockIcon from '../app/assets/sunday-brief/clock.svg'
import possessionIcon from '../app/assets/sunday-brief/possession.svg'
import shortPassIcon from '../app/assets/sunday-brief/short-pass.svg'
import insideRunIcon from '../app/assets/sunday-brief/inside-run.svg'
import deepPassIcon from '../app/assets/sunday-brief/deep-pass.svg'
import replayIcon from '../app/assets/sunday-brief/replay.svg'
import './SundayBrief.css'

type GameMode = 'live' | 'past'
const callDetails = {
  'Short pass': { icon: shortPassIcon, model: 'pass' },
  'Inside run': { icon: insideRunIcon, model: 'run' },
  'Deep pass': { icon: deepPassIcon, model: 'pass' },
} as const

function Scoreboard({ game, snap, onOpen }: { game: ReplayGame; snap: ReplaySnap; onOpen: () => void }) {
  return (
    <section className="sunday-brief__score" aria-label="Box score">
      <dl className="sunday-brief__score-teams">
        {[game.away_team, game.home_team].map((abbreviation) => {
          const team = replayTeam(abbreviation)
          const hasBall = abbreviation === possessionTeams(game, snap)[0]
          const score = abbreviation === game.home_team ? snap.home_score : snap.away_score
          return (
            <div key={team.abbreviation}>
              <dt>
                {team.name}
                {hasBall && <img src={possessionIcon} alt="In possession" />}
              </dt>
              <dd>{score}</dd>
            </div>
          )
        })}
      </dl>
      <div className="sunday-brief__situation">
        <p className="sunday-brief__clock"><img src={clockIcon} alt="" /> {quarterLabel(snap.quarter)} · {snap.clock}</p>
        <p>{snapSituation(snap, game)}</p>
      </div>
      <button type="button" className="sunday-brief__snap-trigger" onClick={onOpen}
        aria-label="Choose a snap" aria-haspopup="dialog"
      >Snap</button>
    </section>
  )
}

function Baseline({ city, value }: { city: string; value: number | null }) {
  return (
    <section className="sunday-brief__forecast" aria-label="Pre-snap forecast">
      <p className="sunday-brief__forecast-value">{value === null ? '—' : `${value}%`}</p>
      <div>
        <p className="sunday-brief__kicker">Before the snap</p>
        <p>{city} win probability</p>
        <div className="sunday-brief__meter" aria-hidden="true">
          <span style={{ width: `${value ?? 0}%` }} />
        </div>
      </div>
    </section>
  )
}

function CompareCalls({ city, forecast, selectedCall, onSelect }: {
  city: string
  forecast: ReplayForecast | null
  selectedCall: PlayCall
  onSelect: (call: PlayCall) => void
}) {
  const baseline = forecast?.baseline ?? null
  const status = !forecast ? 'Loading model estimates…'
    : Object.values(forecast).some((value) => value === null) ? 'Some model estimates are unavailable.' : ''

  return (
    <section className="sunday-brief__ledger" aria-labelledby="play-ledger">
      <h2 id="play-ledger">Compare calls</h2>
      <p className="sunday-brief__ledger-intro">
        <span>{city} win probability</span>
        {baseline !== null && <span>vs. {baseline}% baseline</span>}
      </p>
      <ul className="sunday-brief__calls">
        {playCalls.map((call) => {
          const { icon, model } = callDetails[call]
          const probability = forecast?.[model] ?? null
          const change = probability !== null && baseline !== null ? Math.round((probability - baseline) * 10) / 10 : null
          const changeText = change === null ? '—'
            : `${change < 0 ? '−' : change > 0 ? '+' : ''}${Math.abs(change)} pp`
          return (
            <li key={call}>
              <button type="button" className="sunday-brief__call" aria-pressed={call === selectedCall}
                onClick={() => onSelect(call)}
              >
                <span className="sunday-brief__call-icon" style={{ maskImage: `url("${icon}")` }} aria-hidden="true" />
                <strong>{call}</strong>
                <span className="sunday-brief__call-values">
                  <strong>{probability === null ? '—' : `${probability}%`}</strong>
                  <span className={change !== null && change < 0 ? 'is-negative' : undefined}>{changeText}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="sunday-brief__model-note">The baseline uses the pre-play model. Both passes share one estimate. pp = percentage points.</p>
      <p className="sunday-brief__model-note" role="status">{status}</p>
    </section>
  )
}

type Request<T> = { status: 'loading' } | { status: 'error' } | { status: 'success'; data: T }

function useReplayRequest<T>(url: string): Request<T> {
  const [result, setResult] = useState<{ url: string; response: Request<T> }>()

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) throw new Error(`Request failed (${response.status})`)
        const data: T = await response.json()
        if (!controller.signal.aborted) setResult({ url, response: { status: 'success', data } })
      } catch {
        if (!controller.signal.aborted) setResult({ url, response: { status: 'error' } })
      }
    }
    void load()
    return () => controller.abort()
  }, [url])

  return result?.url === url ? result.response : { status: 'loading' }
}

function ReplayBoard({ game, snaps }: { game: ReplayGame; snaps: ReplaySnap[] }) {
  const [snapIndex, setSnapIndex] = useState(0)
  const [selectedCall, setSelectedCall] = useState<PlayCall>('Short pass')
  const [pickerOpen, setPickerOpen] = useState(false)
  const snap = snaps[snapIndex]
  const forecast = useReplayForecast(snap)
  const [offense] = possessionTeams(game, snap)
  const { city, name } = replayTeam(offense)
  const yards = snap.state.ydstogo
  const distance = yards === 6 ? 'Six' : yards
  const headline = lineToGain(snap) === 100 ? 'Goal to go.'
    : `${distance} ${yards === 1 ? 'yard' : 'yards'} to go.`

  return (
    <article className="sunday-brief__replay" aria-labelledby="replay-heading">
      <header className="sunday-brief__headline">
        <p className="sunday-brief__kicker">{replayTeam(game.away_team).displayName} / {replayTeam(game.home_team).displayName}</p>
        <h1 id="replay-heading">{headline}</h1>
        <p className="sunday-brief__kicker sunday-brief__replay-type">Football / Replay</p>
      </header>
      <Scoreboard game={game} snap={snap} onOpen={() => setPickerOpen(true)} />
      <Baseline city={city} value={forecast?.baseline ?? null} />
      <ChalkboardField game={game} snap={snap} call={selectedCall} />
      <CompareCalls city={city} forecast={forecast} selectedCall={selectedCall} onSelect={setSelectedCall} />
      <nav className="sunday-brief__snap-controls" aria-label="Replay snaps">
        <button type="button" disabled={snapIndex === 0} onClick={() => setSnapIndex(snapIndex - 1)}>Previous snap</button>
        <span aria-live="polite">Snap {snapIndex + 1} of {snaps.length} · {name} ball</span>
        <button type="button" disabled={snapIndex === snaps.length - 1} onClick={() => setSnapIndex(snapIndex + 1)}>Next snap</button>
      </nav>
      {pickerOpen && (
        <SnapPicker game={game} snaps={snaps} currentSnap={snap}
          onSelect={(nextSnap) => {
            setSnapIndex(snaps.indexOf(nextSnap))
            setPickerOpen(false)
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </article>
  )
}

function RecordedReplay({ game }: { game: ReplayGame }) {
  const result = useReplayRequest<ReplaySnap[]>(`/past_games/${game.game_id}/plays`)
  if (result.status === 'loading') return <p role="status">Loading recorded snaps…</p>
  if (result.status === 'error') return <p role="alert">Could not load recorded snaps for this game.</p>
  if (!result.data.length) return <p role="status">Play-by-play data is unavailable for this game.</p>
  return <ReplayBoard game={game} snaps={result.data} />
}

const now = new Date()
const latestSeason = now.getFullYear() - (now.getMonth() < 8 ? 1 : 0)
const seasons = Array.from({ length: latestSeason - 1999 + 1 }, (_, index) => latestSeason - index)

function Landing() {
  const [season, setSeason] = useState(latestSeason)
  const [selectedWeek, setSelectedWeek] = useState<number>()
  const [gameId, setGameId] = useState('')
  const [mode, setMode] = useState<GameMode>('past')
  const result = useReplayRequest<ReplayGame[]>(`/past_games?season=${season}`)
  const games = result.status === 'success' ? result.data : []
  const weeks = [...new Set(games.map((game) => game.week))]
  const week = selectedWeek ?? weeks[0]
  const weekGames = games.filter((game) => game.week === week)
  const game = weekGames.find((entry) => entry.game_id === gameId) ?? weekGames[0]

  return (
    <div className="sunday-brief" id="top">
      {game ? <RecordedReplay game={game} key={game.game_id} /> : <h1 className="sunday-brief__title">The Sunday Brief</h1>}
      <aside className="sunday-brief__index" id="past-games" aria-labelledby="game-index">
        <h2 id="game-index">Games</h2>
        <div className="sunday-brief__modes" role="group" aria-label="Game type">
          <button type="button" aria-pressed={mode === 'live'} onClick={() => setMode('live')}>Live</button>
          <button type="button" aria-pressed={mode === 'past'} onClick={() => setMode('past')}>Past games</button>
        </div>
        {mode === 'live' ? <div className="sunday-brief__live"><LiveGamesCarousel /></div> : (
          <>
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
            {result.status === 'error' && <p role="alert">Could not load completed games for this season.</p>}
            {result.status === 'success' && !weekGames.length && <p role="status">No completed games are available for this season.</p>}
            <ul className="sunday-brief__games">
              {weekGames.map((entry) => (
                <li key={entry.game_id}>
                  <button type="button" aria-pressed={entry === game} onClick={() => setGameId(entry.game_id)}>
                    <strong>{replayTeam(entry.away_team).name} at {replayTeam(entry.home_team).name}</strong>
                    <span>{entry === game ? 'Current replay' : entry.gameday}</span>
                    <img src={replayIcon} alt="" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>
    </div>
  )
}

export default Landing
