import { useState, type FormEvent } from 'react'
import BriefForecast from './BriefForecast'
import type { FieldMarker } from './fieldDrag'
import { callsForDown, type BriefLayout, type PlayCall, type ReplaySnap } from '../data/sundayBrief'
import { useReplayForecast } from '../hooks/useReplayForecast'

const game = { home_team: 'HOME', away_team: 'AWAY' }
const MAX_YARDS_TO_GO = 30

interface Situation {
  possession: 'home' | 'away'
  down: number
  quarter: number
  clock: number
  margin: number
  yardsToEndZone: number
  distance: number
  homeSpread: number
  offenseTimeouts: number
  defenseTimeouts: number
}

const defaults: Situation = {
  possession: 'home', down: 2, quarter: 4, clock: 600, margin: 2,
  yardsToEndZone: 50, distance: 6, homeSpread: 3, offenseTimeouts: 3, defenseTimeouts: 3,
}

const presets = {
  '2nd6': {
    label: '2nd & 6, opp 45, 10:00 left in Q4, up 2',
    inputs: { ...defaults, yardsToEndZone: 45 },
  },
  '4th2': {
    label: '4th & 2, opp 35, 10:00 left in Q4, down 3',
    inputs: { ...defaults, down: 4, margin: -3, yardsToEndZone: 35, distance: 2, homeSpread: -1, offenseTimeouts: 2 },
  },
  open: {
    label: 'Opening drive, own 25, 1st & 10',
    inputs: { ...defaults, possession: 'away', down: 1, quarter: 1, clock: 900, margin: 0, yardsToEndZone: 75, distance: 10 },
  },
  late: {
    label: 'Late lead: Q4, 2:00 left, up 4, own 40',
    inputs: { ...defaults, down: 1, clock: 120, margin: 4, yardsToEndZone: 60, distance: 10, homeSpread: -2.5, offenseTimeouts: 1, defenseTimeouts: 2 },
  },
} satisfies Record<string, { label: string; inputs: Situation }>

function formatClock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function formatYardLine(yards: number) {
  if (yards === 50) return 'Midfield'
  return yards > 50 ? `Own ${100 - yards}` : `Opp ${yards}`
}

function formatSpread(spread: number) {
  if (spread === 0) return 'Pick’em'
  return `${spread > 0 ? 'Home' : 'Away'} −${Math.abs(spread)}`
}

function toSnap(situation: Situation): ReplaySnap {
  const { clock, quarter, possession, distance, yardsToEndZone } = situation
  const homeHasBall = possession === 'home'
  return {
    play_id: 0,
    quarter,
    clock: formatClock(clock),
    away_score: 0,
    home_score: 0,
    goal_to_go: distance === yardsToEndZone,
    state: {
      down: situation.down,
      ydstogo: distance,
      yardline_100: yardsToEndZone,
      game_seconds_remaining: (4 - quarter) * 900 + clock,
      half_seconds_remaining: (quarter % 2) * 900 + clock,
      score_differential: situation.margin,
      posteam_timeouts_remaining: situation.offenseTimeouts,
      defteam_timeouts_remaining: situation.defenseTimeouts,
      posteam_is_home: homeHasBall,
      posteam_spread: homeHasBall ? situation.homeSpread : -situation.homeSpread,
    },
  }
}

type SliderField = {
  key: Exclude<keyof Situation, 'possession' | 'down' | 'quarter'>
  label: string
  min: number
  max: number
  step?: number
  format?: (value: number) => string
}

const sliders: readonly SliderField[] = [
  { key: 'clock', label: 'Time left in quarter', min: 0, max: 900, step: 5, format: formatClock },
  { key: 'yardsToEndZone', label: 'Ball on', min: 1, max: 99, format: formatYardLine },
  { key: 'distance', label: 'Yards to go for a first down', min: 1, max: MAX_YARDS_TO_GO },
  { key: 'margin', label: 'Score: team with the ball leads by', min: -35, max: 35, format: (value) => value === 0 ? 'Tied' : value > 0 ? `+${value}` : `−${Math.abs(value)}` },
  { key: 'offenseTimeouts', label: 'Timeouts, team with the ball', min: 0, max: 3 },
  { key: 'defenseTimeouts', label: 'Timeouts, defense', min: 0, max: 3 },
  { key: 'homeSpread', label: 'Pre-game spread', min: -20, max: 20, step: .5, format: formatSpread },
]

export default function ManualForecast({ layout }: { layout: BriefLayout }) {
  const [preset, setPreset] = useState<keyof typeof presets | ''>('')
  const [situation, setSituation] = useState(defaults)
  const [submitted, setSubmitted] = useState<{ inputs: Situation; snap: ReplaySnap }>()
  const [selectedCall, setSelectedCall] = useState<PlayCall>('pass')
  const forecast = useReplayForecast(submitted?.snap ?? null)
  const dirty = submitted && JSON.stringify(submitted.inputs) !== JSON.stringify(situation)

  function edit<K extends keyof Situation>(key: K, value: Situation[K]) {
    setSituation((previous) => {
      const next = { ...previous, [key]: value }
      return { ...next, distance: Math.min(next.distance, next.yardsToEndZone) }
    })
    setPreset('')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted({ inputs: situation, snap: toSnap(situation) })
    if (!callsForDown(situation.down).includes(selectedCall)) setSelectedCall('pass')
  }

  function moveMarker(marker: FieldMarker, yard: number) {
    const position = Math.round(yard)
    setSituation((previous) => {
      if (marker === 'ball') {
        const yardsToEndZone = Math.min(99, Math.max(1, 100 - position))
        return { ...previous, yardsToEndZone, distance: Math.min(previous.distance, yardsToEndZone) }
      }
      const spot = 100 - previous.yardsToEndZone
      const distance = Math.min(MAX_YARDS_TO_GO, previous.yardsToEndZone, Math.max(1, position - spot))
      return { ...previous, distance }
    })
    setPreset('')
  }

  return (
    <>
      <section className="manual-forecast" aria-labelledby="manual-heading">
        <p className="sunday-brief__kicker">Manual input</p>
        <h1 id="manual-heading">Build a game situation.</h1>
        <p>Set the inputs or drag the field markers, then select Predict.</p>
        <form onSubmit={submit}>
          <header>
            <h2 className="sunday-brief__kicker">Game situation</h2>
            <button type="button" onClick={() => {
              setPreset('')
              setSituation(defaults)
              setSubmitted(undefined)
              setSelectedCall('pass')
            }}>Reset</button>
          </header>
          <label>Start from an example
            <select value={preset} onChange={(event) => {
              const next = event.target.value as keyof typeof presets | ''
              setPreset(next)
              if (next) setSituation(presets[next].inputs)
            }}>
              <option value="">Choose a preset…</option>
              {Object.entries(presets).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label>Team with the ball
            <select value={situation.possession} onChange={(event) => edit('possession', event.target.value === 'home' ? 'home' : 'away')}>
              <option value="home">Home team</option><option value="away">Away team</option>
            </select>
          </label>
          <label>Down
            <select value={situation.down} onChange={(event) => edit('down', Number(event.target.value))}>
              {[1, 2, 3, 4].map((down) => <option key={down}>{down}</option>)}
            </select>
          </label>
          <label>Quarter
            <select value={situation.quarter} onChange={(event) => edit('quarter', Number(event.target.value))}>
              {['1st', '2nd', '3rd', '4th'].map((label, index) => <option key={label} value={index + 1}>{label}</option>)}
            </select>
          </label>
          {sliders.map(({ key, label, min, max, step = 1, format }) => {
            const value = situation[key]
            const valueText = format?.(value)
            return (
              <label className="manual-slider" key={key}>
                <span>{label}</span>
                <output aria-hidden="true">{valueText ?? value}</output>
                <input type="range" name={key} min={min} max={key === 'distance' ? Math.min(max, situation.yardsToEndZone) : max} step={step}
                  value={value} aria-valuetext={valueText} onChange={(event) => edit(key, event.target.valueAsNumber)} />
              </label>
            )
          })}
          <button type="submit">Predict</button>
          <p className="manual-draft-status" role="status">{dirty ? 'Inputs changed.' : ''}</p>
        </form>
      </section>
      <BriefForecast game={game} snap={toSnap(situation)} layout={layout} mode="manual" forecast={dirty ? null : forecast}
        awaitingInput={!submitted || dirty} onMoveMarker={moveMarker} selectedCall={selectedCall} onSelectCall={setSelectedCall} />
    </>
  )
}
