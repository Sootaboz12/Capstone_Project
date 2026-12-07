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

export interface ReplayGame {
  game_id: string
  week: number
  gameday: string
  away_team: string
  home_team: string
}

export const playCalls = ['Short pass', 'Inside run', 'Deep pass'] as const
export type PlayCall = typeof playCalls[number]

export function replayTeam(abbreviation: string) {
  const aliases: Readonly<Record<string, string>> = { LA: 'LAR', SD: 'LAC', OAK: 'LV', STL: 'LAR' }
  const team = teams.find((entry) => entry.abbr === (aliases[abbreviation] ?? abbreviation))

  return {
    abbreviation,
    name: team?.name ?? abbreviation,
    city: team?.city ?? abbreviation,
    displayName: team ? `${team.city} ${team.name}` : abbreviation,
  }
}

export function possessionTeams(game: ReplayGame, snap: ReplaySnap): readonly [string, string] {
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

export function snapSituation(snap: ReplaySnap, game: ReplayGame) {
  const down = ['1st', '2nd', '3rd', '4th'][snap.state.down - 1]
  const distance = lineToGain(snap) === 100 ? 'Goal' : snap.state.ydstogo
  return `${down} & ${distance} at ${yardLineLabel(ballSpot(snap), possessionTeams(game, snap))}`
}
