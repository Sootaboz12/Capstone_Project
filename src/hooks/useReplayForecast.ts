import { useEffect, useState } from 'react'
import type { PlayCall, ReplaySnap } from '../data/sundayBrief'

export interface ReplayForecast {
  baseline: number | null
  calls: Record<PlayCall, number | null>
}

async function predict(path: string, inputs: object, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(inputs),
    signal,
  })
  if (!response.ok) throw new Error(`Prediction request failed (${response.status})`)
  return response.json()
}

function percent(probability: unknown) {
  return typeof probability === 'number' && probability >= 0 && probability <= 1
    ? Math.round(1000 * probability) / 10
    : null
}

async function getForecast(snap: ReplaySnap, signal: AbortSignal): Promise<ReplayForecast> {
  const { state } = snap
  const [baseline, calls] = await Promise.allSettled([
    predict('/predict/old', {
      game_seconds_remaining: state.game_seconds_remaining,
      down: state.down,
      ydstogo: state.ydstogo,
      home_yardline_100: state.posteam_is_home ? state.yardline_100 : 100 - state.yardline_100,
    }, signal).then((result) => Array.isArray(result) ? percent(result[state.posteam_is_home ? 0 : 1]) : null),
    predict('/predict', state, signal).then((result) => result as Partial<Record<PlayCall, unknown>> | null),
  ])

  const playProbabilities = calls.status === 'fulfilled' ? calls.value : null
  return {
    baseline: baseline.status === 'fulfilled' ? baseline.value : null,
    calls: {
      run: percent(playProbabilities?.run),
      pass: percent(playProbabilities?.pass),
      punt: percent(playProbabilities?.punt),
      field_goal: percent(playProbabilities?.field_goal),
    },
  }
}

export function useReplayForecast(snap: ReplaySnap | null) {
  const [result, setResult] = useState<{ snap: ReplaySnap; forecast: ReplayForecast }>()

  useEffect(() => {
    if (!snap) return
    const controller = new AbortController()
    void getForecast(snap, controller.signal).then((forecast) => {
      if (!controller.signal.aborted) setResult({ snap, forecast })
    })
    return () => controller.abort()
  }, [snap])

  return result?.snap === snap ? result.forecast : null
}
