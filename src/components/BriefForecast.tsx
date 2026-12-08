import { useEffect, useRef, type ReactNode } from 'react'
import ChalkboardField, { FilmField } from './ChalkboardField'
import { fieldDragHandlers, type MoveFieldMarker } from './fieldDrag'
import {
  ballSpot, callsForDown, lineToGain, playLabels, possessionTeams, quarterLabel, replayTeam, snapSituation, yardLineLabel,
  type BriefLayout, type BriefMode, type GameTeams, type PlayCall, type ReplaySnap,
} from '../data/sundayBrief'
import type { ReplayForecast } from '../hooks/useReplayForecast'
import originalClock from '../app/assets/sunday-brief/clock.svg'
import originalPossession from '../app/assets/sunday-brief/possession.svg'
import originalRun from '../app/assets/sunday-brief/inside-run.svg'
import originalPass from '../app/assets/sunday-brief/short-pass.svg'
import studioRun from '../app/assets/sunday-brief/layouts/studio-run.svg'
import studioPass from '../app/assets/sunday-brief/layouts/studio-pass.svg'
import studioPunt from '../app/assets/sunday-brief/layouts/studio-punt.svg'
import studioFieldGoal from '../app/assets/sunday-brief/layouts/studio-field-goal.svg'
import studioModeDot from '../app/assets/sunday-brief/layouts/studio-mode-dot.svg'
import signalFastener from '../app/assets/sunday-brief/layouts/signal-fastener.svg'
import signalSpot from '../app/assets/sunday-brief/layouts/signal-spot.svg'
import deskDot from '../app/assets/sunday-brief/layouts/desk-dot.svg'

const icons = {
  original: { run: originalRun, pass: originalPass, punt: studioPunt, field_goal: studioFieldGoal },
  studio: { run: studioRun, pass: studioPass, punt: studioPunt, field_goal: studioFieldGoal },
}
const callDescriptions: Record<PlayCall, string> = {
  run: 'Advance the ball on the ground.',
  pass: 'Throw forward to a teammate.',
  punt: 'Kick the ball away to change field position.',
  field_goal: 'Kick through the uprights for three points.',
}
const modeLabels: Record<BriefMode, string> = { past: 'Replay', live: 'Live', manual: 'Manual input' }
const downNames = ['First', 'Second', 'Third', 'Fourth']
const smallNumbers = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']

function probabilityLabel(value: number | null) {
  return value === null ? '—' : `${value.toFixed(1)}%`
}

function deltaLabel(value: number | null) {
  if (value === null) return '—'
  const sign = value < 0 ? '−' : value > 0 ? '+' : ''
  return `${sign}${Math.abs(value).toFixed(1)} pp`
}

interface CallEstimate {
  call: PlayCall
  probability: number | null
  change: number | null
}

function SplitFlap({ value, percent = false }: { value: number | null; percent?: boolean }) {
  return (
    <span className="signal-flap">
      <span>{value === null ? '—' : percent ? value.toFixed(1) : value}</span>
      {percent && <small className={value === null ? 'brief-unit-placeholder' : undefined} aria-hidden={value === null}>%</small>}
    </span>
  )
}

function TeamsScore({ game, snap, layout }: { game: GameTeams; snap: ReplaySnap; layout: BriefLayout }) {
  return (
    <dl className="sunday-brief__score-teams" aria-live={layout === 'arcade' ? 'polite' : undefined}>
      {[game.away_team, game.home_team].map((id, index) => {
        const team = replayTeam(id)
        const hasBall = id === possessionTeams(game, snap)[0]
        const score = index === 0 ? snap.away_score : snap.home_score
        return (
          <div key={id} data-possession={hasBall}>
            <dt>
              <span className="brief-team-code">{id}{hasBall && <span className="sr-only"> in possession</span>}</span>
              <span className="brief-team-name">{team.name}</span>
              {layout === 'original' && hasBall && <img src={originalPossession} alt="In possession" />}
            </dt>
            <dd>{layout === 'signal' ? <SplitFlap value={score} /> : score}</dd>
          </div>
        )
      })}
    </dl>
  )
}

function Baseline({ city, value, layout }: { city: string; value: number | null; layout: BriefLayout }) {
  if (layout === 'original') {
    return (
      <div className="sunday-brief__forecast" role="group" aria-label="Pre-snap baseline">
        <p className="sunday-brief__forecast-value">{probabilityLabel(value)}</p>
        <div>
          <p className="sunday-brief__kicker">Before the snap</p>
          <p>{city} win probability</p>
          <div className="original-baseline-meter" aria-hidden="true"><span style={{ width: `${value ?? 0}%` }} /></div>
        </div>
      </div>
    )
  }

  return (
    <div className="sunday-brief__forecast" role="group" aria-label="Pre-snap baseline">
      <p className="sunday-brief__kicker">Pre-snap baseline</p>
      <p className="sunday-brief__forecast-value">{probabilityLabel(value)}</p>
    </div>
  )
}

function CallList({ estimates, selectedCall, layout, onSelect, baseline }: {
  estimates: CallEstimate[]
  selectedCall: PlayCall
  layout: BriefLayout
  onSelect: (call: PlayCall) => void
  baseline: number | null
}) {
  return (
    <ul className="sunday-brief__calls">
      {estimates.map(({ call, probability, change }) => (
        <li key={call}>
          <button type="button" className="sunday-brief__call" data-call={call} aria-pressed={call === selectedCall}
            onClick={() => onSelect(call)}
          >
            {layout === 'studio' && <img className="sunday-brief__call-icon" src={icons.studio[call]} alt="" />}
            {layout === 'original' && <span className="sunday-brief__call-icon" style={{ maskImage: `url("${icons.original[call]}")` }} aria-hidden="true" />}
            <strong className="brief-call-name">{playLabels[call]}</strong>
            {layout === 'arcade' && <ArcadeTrack probability={probability} baseline={baseline} />}
            <span className="brief-call-probability">
              {layout === 'signal' ? <SplitFlap value={probability} percent /> : probabilityLabel(probability)}
            </span>
            <span className={`brief-call-change${change !== null && change < 0 ? ' is-negative' : ''}`}>{deltaLabel(change)}</span>
          </button>
        </li>
      ))}
      {estimates.length === 2 && (
        <>
          <li className="brief-call-space" aria-hidden="true" />
          <li className="brief-call-space" aria-hidden="true" />
        </>
      )}
    </ul>
  )
}

function ArcadeTrack({ probability: marker, baseline: reference }: {
  probability: number | null
  baseline: number | null
}) {
  return (
    <span className="arcade-track" aria-hidden="true">
      <span className="arcade-track__leds" />
      {marker !== null && (
        <>
          {reference !== null && <span className="arcade-track__leds arcade-track__fill" style={{
            clipPath: `inset(0 ${100 - Math.max(marker, reference)}% 0 ${Math.min(marker, reference)}%)`,
          }} />}
          <span className="arcade-track__marker" style={{ left: `${marker}%` }} />
        </>
      )}
      {reference !== null && <span className="arcade-track__baseline" style={{ left: `${reference}%` }} />}
    </span>
  )
}

interface ReplayControls {
  snaps: ReplaySnap[]
  index: number
  onChoose: (index: number) => void
  onBrowse: () => void
}

function FilmSnapList({ game, replay }: { game: GameTeams; replay: ReplayControls }) {
  const list = useRef<HTMLDivElement>(null)
  const current = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const viewport = list.current
    const tile = current.current
    if (!viewport || !tile) return
    const bounds = viewport.getBoundingClientRect()
    const active = tile.getBoundingClientRect()
    if (active.top < bounds.top) viewport.scrollTop += active.top - bounds.top
    if (active.bottom > bounds.bottom) viewport.scrollTop += active.bottom - bounds.bottom
  }, [replay.index])

  return (
    <div className="film-snaps">
      <p className="sunday-brief__kicker">Recorded snaps</p>
      <div ref={list} className="film-snaps__list" role="group" aria-label="Recorded snaps">
        {replay.snaps.map((snap, index) => {
          const active = index === replay.index
          return (
            <button key={snap.play_id} ref={active ? current : undefined} type="button" aria-current={active ? 'step' : undefined}
              onClick={() => replay.onChoose(index)}>
              <img src={deskDot} alt="" />
              <span className="sunday-brief__kicker">Snap {String(index + 1).padStart(2, '0')}</span>
              {active && <span className="film-snaps__viewing">Viewing</span>}
              <strong>{downDistance(snap)}</strong>
              <span>Ball at {yardLineLabel(ballSpot(snap), possessionTeams(game, snap))}</span>
            </button>
          )
        })}
      </div>
      <nav className="film-snaps__controls" aria-label="Replay snaps">
        <button type="button" disabled={replay.index === 0} onClick={() => replay.onChoose(replay.index - 1)}>‹ Previous snap</button>
        <button type="button" disabled={replay.index === replay.snaps.length - 1} onClick={() => replay.onChoose(replay.index + 1)}>Next snap ›</button>
      </nav>
    </div>
  )
}

function downDistance(snap: ReplaySnap) {
  return `${['1st', '2nd', '3rd', '4th'][snap.state.down - 1]} & ${lineToGain(snap) === 100 ? 'Goal' : snap.state.ydstogo}`
}

interface BriefForecastProps {
  layout: BriefLayout
  mode: BriefMode
  game: GameTeams
  snap: ReplaySnap
  forecast: ReplayForecast | null
  awaitingInput?: boolean
  selectedCall: PlayCall
  onSelectCall: (call: PlayCall) => void
  onChooseSnap?: () => void
  onMoveMarker?: MoveFieldMarker
  controls?: ReactNode
  replay?: ReplayControls
}

export default function BriefForecast({ layout, mode, game, snap, forecast, awaitingInput, selectedCall, onSelectCall, onChooseSnap, onMoveMarker, controls, replay }: BriefForecastProps) {
  const { down, ydstogo } = snap.state
  const fixedField = mode !== 'live'
  const showScoreStrip = layout === 'original'
  const sides = possessionTeams(game, snap)
  const offense = replayTeam(sides[0])
  const city = offense.city === replayTeam(sides[1]).city ? offense.name : offense.city
  const matchup = `${replayTeam(game.away_team).name} vs. ${replayTeam(game.home_team).name}`
  const clock = `${quarterLabel(snap.quarter)} · ${snap.clock}`
  const goalToGo = lineToGain(snap) === 100
  const baseline = forecast?.baseline ?? null
  const estimates = callsForDown(down).map((call) => {
    const probability = forecast?.calls[call] ?? null
    const change = probability === null || baseline === null ? null : Math.round((probability - baseline) * 10) / 10
    return { call, probability, change }
  })
  const selected = estimates.find(({ call }) => call === selectedCall) ?? estimates[0]
  const selectList = <CallList estimates={estimates} onSelect={onSelectCall} layout={layout} selectedCall={selected.call} baseline={baseline} />
  const baselineCard = <Baseline value={baseline} city={city} layout={layout} />
  const chooseSnap = onChooseSnap && (
    <button className="sunday-brief__snap-trigger" type="button" onClick={onChooseSnap} aria-haspopup="dialog" aria-label="Choose a snap">
      {layout === 'original' ? 'Snap' : 'Choose a snap'}
    </button>
  )
  const predictionStatus = awaitingInput ? 'Select Predict to calculate win probabilities.' : !forecast ? 'Loading model estimates…'
    : estimates.some(({ probability }) => probability === null) ? 'Some play estimates are unavailable.'
      : baseline === null ? 'Pre-snap baseline is unavailable.' : ''
  const status = <p className="sunday-brief__model-note brief-forecast-status" role="status">{predictionStatus}</p>

  if (layout === 'signal') {
    const spot = ballSpot(snap)
    const target = lineToGain(snap)
    return (
      <article className="signal-replay" aria-labelledby="replay-heading">
        <header className="signal-heading">
          <p className="sunday-brief__kicker">Signal Board</p>
          <h1 id="replay-heading">{mode === 'manual' ? 'Game situation' : matchup}</h1>
          <p className="signal-clock">{clock}</p>
        </header>
        <div className="signal-board">
          {['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((corner) => (
            <img className={`signal-fastener signal-fastener--${corner}`} key={corner} src={signalFastener} alt="" />
          ))}
          <div className="signal-situation">
            {mode !== 'manual' && (
              <>
                <p className="sunday-brief__kicker">Game score</p>
                <TeamsScore game={game} snap={snap} layout={layout} />
              </>
            )}
            <strong>{['1st', '2nd', '3rd', '4th'][down - 1]} &amp; {goalToGo ? 'Goal' : ydstogo}</strong>
            <p>{city} on offense</p>
            <div className={`signal-field${fixedField ? ' signal-field--fixed' : ''}${onMoveMarker ? ' signal-field--editable' : ''}`}>
              <span>{yardLineLabel(spot, sides)}</span>
              <span>{goalToGo ? 'Goal line' : yardLineLabel(target, sides)}</span>
              {fixedField ? (
                <div className="signal-field__track" aria-hidden="true">
                  <span style={{ insetInlineStart: `${spot}%`, width: `${target - spot}%` }} />
                  {([['ball', spot], ['first-down', target]] as const).map(([marker, position]) => onMoveMarker ? (
                    <div key={marker} className="brief-field-grip signal-field__grip" data-field-marker={marker}
                      style={{ insetInlineStart: `${position}%` }}
                      {...fieldDragHandlers<HTMLDivElement>((event) => {
                        const track = event.currentTarget.parentElement?.getBoundingClientRect()
                        if (track?.width) onMoveMarker(marker, 100 * (event.clientX - track.left) / track.width)
                      })}
                    ><img src={signalSpot} alt="" draggable={false} /></div>
                  ) : <img key={marker} src={signalSpot} alt="" style={{ insetInlineStart: `${position}%` }} />)}
                </div>
              ) : <div aria-hidden="true"><img src={signalSpot} alt="" /><span /><img src={signalSpot} alt="" /></div>}
            </div>
          </div>
          <header className="signal-selection">
            <p className="sunday-brief__kicker">{city} win probability</p>
            <h2>{playLabels[selected.call]}</h2>
            <p className="signal-call-note">{callDescriptions[selected.call]}</p>
            {baselineCard}
          </header>
          <section className="signal-estimate" aria-label="Selected play call">
            <p className="sunday-brief__kicker">Selected play call</p>
            <SplitFlap value={selected.probability} percent />
            <p>{selected.change === null ? '—' : `${deltaLabel(selected.change)} vs. baseline`}</p>
          </section>
          <section className="signal-calls" aria-label="Change the play call">
            <h2 className="sunday-brief__kicker">Change the play call</h2>
            {selectList}
          </section>
        </div>
        {status}
        {controls}
      </article>
    )
  }

  if (layout === 'film') {
    return (
      <article className="film-replay" aria-labelledby="replay-heading">
        <aside className="film-desk">
            <p className="sunday-brief__kicker">{mode === 'past' ? 'Game replay' : modeLabels[mode]}</p>
            <h2>{mode === 'manual' ? 'Game situation' : matchup}</h2>
            {mode !== 'manual' && <TeamsScore game={game} snap={snap} layout={layout} />}
            {replay && <>
              <button type="button" className="film-desk__browse" onClick={replay.onBrowse}>Change game <span aria-hidden="true">›</span></button>
              <FilmSnapList game={game} replay={replay} />
            </>}
            {!replay && controls}
        </aside>
        <div className="film-content">
          <div className="film-stage">
            <header>
              <p className="sunday-brief__kicker">Pre-snap view</p>
              <p className="film-stage__snap" aria-live="polite">{replay ? `Snap ${String(replay.index + 1).padStart(2, '0')}/${replay.snaps.length}` : clock}</p>
              <h1 id="replay-heading">{downDistance(snap)}</h1>
              <p className="film-stage__note">The field stays fixed while you compare calls.</p>
            </header>
            <FilmField game={game} snap={snap} fixedField={fixedField} onMoveMarker={onMoveMarker} />
            <footer>
              <span>{city} on offense</span>
              <span>Ball {yardLineLabel(ballSpot(snap), sides)} → {goalToGo ? 'Goal line' : `First down ${yardLineLabel(lineToGain(snap), sides)}`}</span>
            </footer>
          </div>
          <section className="film-compare" aria-labelledby="play-ledger">
            <header>
              <h2 id="play-ledger" className="sunday-brief__kicker">{city} win probability</h2>
              <p>{baseline === null ? 'Pre-snap baseline unavailable' : `Pre-snap baseline: ${probabilityLabel(baseline)}`}</p>
            </header>
            {selectList}
            <p className="film-compare__note">{baseline === null && down !== 4
              ? 'Run and pass estimates are shown on downs 1–3.'
              : 'Changes are shown against the same pre-snap baseline.'}</p>
            {status}
          </section>
        </div>
      </article>
    )
  }

  if (layout === 'arcade') {
    const margin = snap.state.score_differential
    return (
      <article className="arcade-replay" aria-labelledby="replay-heading">
        {replay && <button type="button" className="arcade-change-game" onClick={replay.onBrowse}>Change game ›</button>}
        <header className="arcade-heading">
          <div>
            <p className="sunday-brief__kicker">{mode === 'past' ? 'Game replay' : modeLabels[mode]}</p>
            <h1 id="replay-heading">{mode === 'manual' ? 'Game situation' : (
              <><span>{replayTeam(game.away_team).name}</span> vs. <span>{replayTeam(game.home_team).name}</span></>
            )}</h1>
            <p className="arcade-heading__situation">{clock} / {snapSituation(snap, game)} / {city} on offense</p>
          </div>
          {mode === 'manual' ? (
            <dl className="arcade-heading__margin">
              <dt>{city} score margin</dt>
              <dd>{margin > 0 ? `+${margin}` : margin}</dd>
            </dl>
          ) : <TeamsScore layout={layout} game={game} snap={snap} />}
        </header>
        <section className="arcade-lanes" aria-labelledby="play-ledger">
          <header>
            <div>
              <p className="sunday-brief__kicker">Forecast lanes</p>
              <h2 id="play-ledger">{city} win probability</h2>
            </div>
            {baselineCard}
          </header>
          <div className="arcade-lanes__columns" aria-hidden="true">
            <span>Play call</span>
            <span className="arcade-lanes__scale">Shared scale{baseline !== null && <span style={{ left: `${baseline}%` }}>Baseline</span>}</span>
            <span>Win %</span><span>vs. baseline</span>
          </div>
          {selectList}
          <div className="arcade-lanes__axis" aria-label="Shared scale from 0% to 100%">
            <div>
              {[0, 25, 50, 75, 100].map((tick) => (
                <span key={tick} style={{ left: `${tick}%` }}>{tick}%</span>
              ))}
            </div>
          </div>
          {status}
        </section>
        {onMoveMarker && <ChalkboardField game={game} snap={snap} layout={layout} fixedField={fixedField} onMoveMarker={onMoveMarker} />}
        {controls}
      </article>
    )
  }

  const showHeadline = mode !== 'manual' || layout !== 'studio'
  return (
    <article className="sunday-brief__replay" aria-labelledby={showHeadline ? 'replay-heading' : 'play-ledger'}>
      {showHeadline && <header className="sunday-brief__headline">
        <p className="sunday-brief__kicker">
          {layout === 'studio' ? <><img src={studioModeDot} alt="" />{modeLabels[mode]} / {clock}</>
            : mode === 'manual' ? 'Manual input' : `${replayTeam(game.away_team).displayName} / ${replayTeam(game.home_team).displayName}`}
        </p>
        <h1 id="replay-heading">
          {layout === 'studio' ? `${downNames[down - 1]} & ${goalToGo ? 'goal' : smallNumbers[ydstogo] ?? ydstogo}.`
            : goalToGo ? 'Goal to go.' : `${ydstogo === 6 ? 'Six' : ydstogo} ${ydstogo === 1 ? 'yard' : 'yards'} to go.`}
        </h1>
        {showScoreStrip ? <p className="sunday-brief__kicker sunday-brief__replay-type">Football / {modeLabels[mode]}</p>
          : <p className="studio-situation-note">{city} on offense · Ball on {yardLineLabel(ballSpot(snap), sides)}</p>}
      </header>}
      {(mode !== 'manual' || showScoreStrip) && (
        <section className="sunday-brief__score" aria-label="Score and situation">
          {mode !== 'manual' && <TeamsScore game={game} snap={snap} layout={layout} />}
          {showScoreStrip && (
            <>
              <div className="sunday-brief__situation">
                <p className="sunday-brief__clock"><img src={originalClock} alt="" /> {clock}</p>
                <p>{snapSituation(snap, game)}</p>
              </div>
              {chooseSnap}
            </>
          )}
        </section>
      )}
      {showScoreStrip && baselineCard}
      <ChalkboardField game={game} snap={snap} layout={layout} fixedField={fixedField} onMoveMarker={onMoveMarker} />
      <section className="sunday-brief__ledger" aria-labelledby="play-ledger">
        <h2 id="play-ledger">Compare calls</h2>
        <p className="sunday-brief__ledger-intro">
          <span>{city} win probability</span>
          {layout === 'original' && <span>vs. {baseline === null ? '' : `${probabilityLabel(baseline)} `}baseline</span>}
        </p>
        {layout === 'studio' && (
          <>
            {baselineCard}
            <div className="studio-columns" aria-hidden="true"><span>Play call</span><span>Win %</span><span>vs. baseline</span></div>
          </>
        )}
        {selectList}
        {layout === 'studio' && <p className="studio-call-note"><img src={studioModeDot} alt="" />{playLabels[selected.call]} · {callDescriptions[selected.call]}</p>}
        {status}
      </section>
      {controls}
    </article>
  )
}
