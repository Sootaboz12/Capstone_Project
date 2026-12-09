import { useId, useState } from 'react'
import FilmField from './FilmField'
import type { MoveFieldMarker } from './fieldDrag'
import {
  downDistance, playCalls, playLabels, teamName,
  type FieldState, type GameTeams, type PlayCall, type PredictionMap,
} from '../data/filmRoom'

function formatProbability(probability: number) {
  return `${(probability * 100).toFixed(1)}%`
}

export function FilmStage({ game, state, clock, snapCount, onMoveMarker }: {
  game: GameTeams
  state: FieldState
  clock: string
  snapCount?: string
  onMoveMarker?: MoveFieldMarker
}) {
  const awayName = teamName(game.away_team)
  const homeName = teamName(game.home_team)

  return (
    <div className="film-stage">
      <header className="film-matchup-heading">
        <div className="film-matchup-heading__away">
          <p className={awayName === 'Away' ? 'film-matchup-heading__side--duplicate' : undefined}>Away</p>
          <strong>{awayName}</strong>
        </div>
        <div className="film-matchup-heading__situation">
          <p>Pre-snap</p>
          <h1>{downDistance(state)}</h1>
          <p aria-live="polite">{clock}{snapCount && <span className="sr-only"> · {snapCount}</span>}</p>
        </div>
        <div className="film-matchup-heading__home">
          <p className={homeName === 'Home' ? 'film-matchup-heading__side--duplicate' : undefined}>Home</p>
          <strong>{homeName}</strong>
        </div>
      </header>
      <FilmField game={game} state={state} onMoveMarker={onMoveMarker} />
    </div>
  )
}

export function FilmScore({ game, awayScore, homeScore, offense }: {
  game: GameTeams
  awayScore: number
  homeScore: number
  offense?: string
}) {
  return (
    <dl className="film-score" aria-label="Game score">
      {([[game.away_team, awayScore], [game.home_team, homeScore]] as const).map(([team, score]) => (
        <div key={team}>
          <dt>{team}{team === offense && <span className="sr-only"> in possession</span>}</dt>
          <dd>{score}</dd>
        </div>
      ))}
    </dl>
  )
}

interface GameForecast {
  game: GameTeams
  possessionIsHome: boolean
}

function FilmEvaluationBar({ game, possessionIsHome, baseline, baselineStatus, headingId }: GameForecast & {
  baseline: number | null | undefined
  baselineStatus: string
  headingId: string
}) {
  const teamSides = [
    { side: 'away', name: teamName(game.away_team), hasBall: !possessionIsHome },
    { side: 'home', name: teamName(game.home_team), hasBall: possessionIsHome },
  ].map((team) => ({
    ...team,
    probability: baseline == null ? null : team.hasBall ? baseline : 1 - baseline,
  }))

  return (
    <header className="film-eval">
      <h2 id={headingId} className="film-eval__caption">Pre-snap win probability</h2>
      {teamSides.map(({ side, name, hasBall, probability }) => (
        <div key={side} className={`film-eval__team film-eval__team--${side}`}>
          <span className="sr-only">{name} ({side})</span>
          {probability !== null && <strong>{formatProbability(probability)}</strong>}
          {hasBall && <span className="film-eval__possession">Has ball</span>}
        </div>
      ))}
      {baseline == null && <p className="film-eval__unavailable" role="status">{baselineStatus}</p>}
      <div className="film-eval__track" aria-hidden="true">
        {teamSides.map(({ side, probability }) => probability !== null && probability > 0 && (
          <span key={side} className={`film-eval__segment--${side}`} style={{ flexGrow: probability }} />
        ))}
      </div>
      {baseline != null && <span className="film-eval__midpoint" aria-hidden="true">50%</span>}
    </header>
  )
}

function formatBaselineChange(probability: number, baseline: number) {
  const change = Number(((probability - baseline) * 100).toFixed(1))
  const sign = change < 0 ? '−' : change > 0 ? '+' : ''
  return { value: `${sign}${Math.abs(change).toFixed(1)}`, isNegative: change < 0 }
}

export function FilmCalls({ down, context, predictions, baseline, loading, error, waitingMessage, loadingMessage, snapId }: {
  down?: number
  context: GameForecast
  predictions: PredictionMap | null
  baseline: number | null | undefined
  loading: boolean
  error: string | null
  waitingMessage?: string
  loadingMessage?: string
  snapId?: number
}) {
  const [selection, setSelection] = useState<{ call: PlayCall; snapId?: number }>()
  const headingId = useId()
  const calls = down === undefined || down === 4 ? playCalls : playCalls.slice(0, 2)
  const bestProbability = Math.max(...calls.map((call) => predictions?.[call] ?? -Infinity))
  const bestCall = calls.find((call) => predictions?.[call] === bestProbability)
  const chosenCall = selection?.snapId === snapId ? selection?.call : undefined
  const selectedCall = chosenCall && calls.includes(chosenCall) && predictions?.[chosenCall] !== undefined
    ? chosenCall : bestCall
  const baselineStatus = baseline === null || error ? 'Baseline unavailable'
    : loading || predictions ? 'Calculating…' : 'Awaiting prediction'
  const status = error ?? (loading ? loadingMessage ?? 'Loading model estimates…'
    : !predictions ? waitingMessage
    : typeof baseline === 'number' ? 'Changes from the baseline are shown in percentage points.' : '')

  return (
    <section className="film-compare" aria-labelledby={headingId}>
      <FilmEvaluationBar {...context} baseline={baseline} baselineStatus={baselineStatus} headingId={headingId} />
      <ul className="film-calls" aria-label="Compare play calls">
        {calls.map((call) => {
          const probability = predictions?.[call]
          const change = probability !== undefined && typeof baseline === 'number'
            ? formatBaselineChange(probability, baseline)
            : null

          return (
            <li key={call}>
              <button type="button" className="film-call" data-best={call === bestCall || undefined}
                aria-pressed={call === selectedCall}
                aria-disabled={probability === undefined} onClick={() => {
                  if (probability !== undefined) setSelection({ call, snapId })
                }}>
                <strong className="film-call__name">{playLabels[call]}</strong>
                <span className="film-call__probability">{probability === undefined ? '—' : formatProbability(probability)}</span>
                <span className="film-call__change" data-negative={change?.isNegative || undefined}>
                  {change ? <>{change.value}<span>{' pp'}</span></> : '—'}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="film-compare__status" role={error ? 'alert' : 'status'}>{status}</p>
    </section>
  )
}
