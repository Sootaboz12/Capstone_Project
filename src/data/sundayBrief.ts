import { teams } from './teams'

export interface ReplayState {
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

export interface ReplaySnap {
  play_id: number
  quarter: number
  clock: string
  away_score: number
  home_score: number
  goal_to_go: boolean
  state: ReplayState
}

export interface GameTeams {
  away_team: string
  home_team: string
}

export interface ReplayGame extends GameTeams {
  game_id: string
  week: number
  gameday: string
}

export const playCalls = ['run', 'pass', 'punt', 'field_goal'] as const
export type PlayCall = typeof playCalls[number]

export const playLabels: Record<PlayCall, string> = {
  run: 'Run', pass: 'Pass', punt: 'Punt', field_goal: 'Field goal',
}

export function callsForDown(down: number): readonly PlayCall[] {
  return down === 4 ? playCalls : playCalls.slice(0, 2)
}

export const briefLayouts = {
  original: 'Original',
  film: 'Film Room After Dark',
  signal: 'Signal Board',
  studio: 'Studio',
  arcade: 'Arcade Lite',
} as const
export type BriefLayout = keyof typeof briefLayouts
export type BriefMode = 'past' | 'live' | 'manual'

export function replayTeam(abbreviation: string) {
  if (abbreviation === 'HOME' || abbreviation === 'AWAY') {
    const name = abbreviation === 'HOME' ? 'Home team' : 'Away team'
    return { abbreviation, name, city: name, displayName: name }
  }
  const aliases: Readonly<Record<string, string>> = { LA: 'LAR', SD: 'LAC', OAK: 'LV', STL: 'LAR', JAC: 'JAX', WSH: 'WAS' }
  const team = teams.find((entry) => entry.abbr === (aliases[abbreviation] ?? abbreviation))

  return {
    abbreviation,
    name: team?.name ?? abbreviation,
    city: team?.city ?? abbreviation,
    displayName: team ? `${team.city} ${team.name}` : abbreviation,
  }
}

export function possessionTeams(game: GameTeams, snap: ReplaySnap): readonly [string, string] {
  return snap.state.posteam_is_home ? [game.home_team, game.away_team] : [game.away_team, game.home_team]
}

export function ballSpot(snap: ReplaySnap) {
  return 100 - snap.state.yardline_100
}

export function lineToGain(snap: ReplaySnap) {
  return snap.goal_to_go ? 100 : Math.min(100, ballSpot(snap) + snap.state.ydstogo)
}

export function yardLineLabel(yardLine: number, [team, opponent]: readonly [string, string]) {
  if (yardLine === 50) return 'Midfield'
  return yardLine < 50 ? `${team} ${yardLine}` : `${opponent} ${100 - yardLine}`
}

export function quarterLabel(quarter: number) {
  return quarter <= 4 ? `Q${quarter}` : `OT ${quarter - 4}`
}

export function snapSituation(snap: ReplaySnap, game: GameTeams) {
  const down = ['1st', '2nd', '3rd', '4th'][snap.state.down - 1]
  const distance = lineToGain(snap) === 100 ? 'Goal' : snap.state.ydstogo
  return `${down} & ${distance} at ${yardLineLabel(ballSpot(snap), possessionTeams(game, snap))}`
}
