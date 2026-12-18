import { useEffect, useState } from 'react'
import type { GameState } from '../data/filmRoom'
import { apiFetch } from './api'

export async function fetchBaseline(body: string, signal: AbortSignal): Promise<number | null> {
  try {
    const response = await apiFetch('/predict/baseline', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal,
    })
    if (response.ok) {
      const data: unknown = await response.json()
      if (data && typeof data === 'object' && 'baseline' in data &&
        typeof data.baseline === 'number' && data.baseline >= 0 && data.baseline <= 1) {
        return data.baseline
      }
    }
  } catch {
    // The play predictions remain available if the baseline request fails.
  }
  return null
}

export function useBaseline(state: Omit<GameState, 'half_seconds_remaining'> | null) {
  const body = state === null ? null : JSON.stringify(state)
  const [result, setResult] = useState<{ body: string; probability: number | null }>()

  useEffect(() => {
    if (body === null) return

    const controller = new AbortController()

    void fetchBaseline(body, controller.signal).then((probability) => {
      if (!controller.signal.aborted) setResult({ body, probability })
    })
    return () => controller.abort()
  }, [body])

  return result?.body === body ? result.probability : undefined
}
