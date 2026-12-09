import { useId, useState } from 'react'
import FilmField from './FilmField'
import type { MoveFieldMarker } from './fieldDrag'
import {
  ballSpot, downDistance, lineToGain, offenseName, playCalls, playLabels, possessionTeams, teamName, yardLineLabel,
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
  const sides = possessionTeams(game, state)
  const offense = offenseName(game, state)
  const target = lineToGain(state)

  if (!onMoveMarker) {
    return (
      <div className="film-stage film-stage--matchup">
        <header className="film-matchup-heading">
          <div className="film-matchup-heading__away">
            <p>Away</p>
            <strong>{teamName(game.away_team)}</strong>
          </div>
          <div className="film-matchup-heading__situation">
            <p>Pre-snap</p>
            <h1>{downDistance(state)}</h1>
            <p className={snapCount ? 'sr-only' : undefined} aria-live="polite">{snapCount ? `${snapCount} · ${clock}` : clock}</p>
          </div>
          <div className="film-matchup-heading__home">
            <p>Home</p>
            <strong>{teamName(game.home_team)}</strong>
          </div>
        </header>
        <FilmField game={game} state={state} mode={snapCount ? 'replay' : 'live'} />
      </div>
    )
  }

  return (
    <div className="film-stage">
      <header>
        <p className="film-kicker">Pre-snap view</p>
        <p className="film-stage__snap" aria-live="polite">{snapCount ?? clock}{snapCount && <span className="sr-only"> · {clock}</span>}</p>
        <h1>{downDistance(state)}</h1>
        <p className="film-stage__note">The field stays fixed while you compare calls.</p>
      </header>
      <FilmField game={game} state={state} mode="manual" onMoveMarker={onMoveMarker} />
      <footer>
        <span>{offense} on offense</span>
        <span>Ball {yardLineLabel(ballSpot(state), sides)} → {target === 100 ? 'Goal line' : `First down ${yardLineLabel(target, sides)}`}</span>
      </footer>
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

function FilmEvaluationBar({ game, possessionIsHome, baseline, baselinePending, headingId }: GameForecast & {
  baseline: number | null | undefined
  baselinePending: boolean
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
      {baseline == null && <p className="film-eval__unavailable" role="status">
        {baselinePending ? 'Loading pre-snap baseline…' : 'Baseline unavailable'}
      </p>}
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
  return `${sign}${Math.abs(change).toFixed(1)} pp`
}

export function FilmCalls({ down, context, predictions, baseline, loading, error, waitingMessage }: {
  down?: number
  context: GameForecast | { offense: string }
  predictions: PredictionMap | null
  baseline: number | null | undefined
  loading: boolean
  error: string | null
  waitingMessage?: string
}) {
  const [selection, setSelection] = useState<PlayCall>('pass')
  const headingId = useId()
  const matchup = 'game' in context
  const baselinePending = baseline === undefined && Boolean(predictions)
  const calls = down === undefined || down === 4 ? playCalls : playCalls.slice(0, 2)
  const status = error ?? (loading ? 'Loading model estimates…' : !predictions ? waitingMessage : '')

  return (
    <section className="film-compare" aria-labelledby={headingId}>
      {matchup ? (
        <FilmEvaluationBar {...context} baseline={baseline} baselinePending={baselinePending} headingId={headingId} />
      ) : (
        <header className="film-compare__heading">
          <h2 id={headingId} className="film-kicker">{context.offense} win probability</h2>
          <p className="film-compare__baseline" role="status">
            {typeof baseline === 'number' ? `Pre-snap baseline ${formatProbability(baseline)}`
              : baseline === null ? 'Pre-snap baseline unavailable'
              : baselinePending ? 'Loading pre-snap baseline…' : ''}
          </p>
        </header>
      )}
      <ul className="film-calls" aria-label="Compare play calls">
        {calls.map((call) => {
          const probability = predictions?.[call]
          const change = probability !== undefined && typeof baseline === 'number'
            ? formatBaselineChange(probability, baseline)
            : null

          return (
            <li key={call}>
              <button type="button" className="film-call" aria-pressed={call === selection}
                aria-disabled={probability === undefined} onClick={() => {
                  if (probability !== undefined) setSelection(call)
                }}>
                <strong className="film-call__name">{playLabels[call]}</strong>
                <span className="film-call__probability">{probability === undefined ? '—' : formatProbability(probability)}</span>
                {(matchup || change !== null) && <span className="film-call__change">{change ?? '—'}</span>}
              </button>
            </li>
          )
        })}
      </ul>
      {predictions && typeof baseline === 'number' ? (
        <p className="film-compare__note">Changes from the baseline are shown in percentage points.</p>
      ) : !matchup && <p className="film-compare__note">
        {down !== undefined && down !== 4 ? 'Run and pass estimates are shown on downs 1–3.' : ''}
      </p>}
      <p className="film-compare__status" role={error ? 'alert' : 'status'}>{status}</p>
    </section>
  )
}
