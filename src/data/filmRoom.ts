import { teams } from './teams'

export interface GameState {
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

export type FieldState = Pick<GameState, 'down' | 'ydstogo' | 'yardline_100' | 'posteam_is_home'>

export interface GameTeams {
  away_team: string
  home_team: string
}

export const playCalls = ['run', 'pass', 'punt', 'field_goal'] as const
export type PlayCall = typeof playCalls[number]
export type PredictionMap = Partial<Record<PlayCall, number>>

export function isPredictionMap(value: unknown): value is PredictionMap {
  if (typeof value !== 'object' || value === null) return false
  const entries = Object.entries(value)
  return entries.length > 0 && entries.every(([play, probability]) =>
    playCalls.some((call) => call === play) &&
    typeof probability === 'number' && probability >= 0 && probability <= 1,
  )
}

export const playLabels: Record<PlayCall, string> = {
  run: 'Run',
  pass: 'Pass',
  punt: 'Punt',
  field_goal: 'Field goal',
}

const aliases: Readonly<Record<string, string>> = {
  LA: 'LAR', SD: 'LAC', OAK: 'LV', STL: 'LAR', JAC: 'JAX', WSH: 'WAS',
}

function findTeam(abbreviation: string) {
  return teams.find((team) => team.abbr === (aliases[abbreviation] ?? abbreviation))
}

export function teamName(abbreviation: string) {
  return findTeam(abbreviation)?.name ?? abbreviation
}

export function offenseName(game: GameTeams, state: FieldState) {
  const [offense, defense] = possessionTeams(game, state)
  const team = findTeam(offense)
  if (!team) return offense
  return team.city === findTeam(defense)?.city ? team.name : team.city
}

export function possessionTeams(game: GameTeams, state: FieldState): readonly [string, string] {
  return state.posteam_is_home ? [game.home_team, game.away_team] : [game.away_team, game.home_team]
}

export function ballSpot(state: FieldState) {
  return 100 - state.yardline_100
}

export function lineToGain(state: FieldState) {
  return Math.min(100, ballSpot(state) + state.ydstogo)
}

export function downDistance(state: FieldState) {
  const down = ['1st', '2nd', '3rd', '4th'][state.down - 1]
  return `${down ?? state.down} & ${lineToGain(state) === 100 ? 'Goal' : state.ydstogo}`
}

export function yardLineLabel(yardLine: number, [team, opponent]: readonly [string, string]) {
  if (yardLine === 50) return 'Midfield'
  return yardLine < 50 ? `${team} ${yardLine}` : `${opponent} ${100 - yardLine}`
}

export function quarterLabel(quarter: number) {
  return quarter <= 4 ? `Q${quarter}` : `OT ${quarter - 4}`
}
