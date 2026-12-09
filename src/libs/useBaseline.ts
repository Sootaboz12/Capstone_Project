import { useEffect, useState } from 'react'
import type { GameState } from '../data/filmRoom'

export function useBaseline(state: Omit<GameState, 'half_seconds_remaining'> | null) {
  const body = state === null ? null : JSON.stringify(state)
  const [result, setResult] = useState<{ body: string; probability: number | null }>()

  useEffect(() => {
    if (body === null) return

    const controller = new AbortController()

    async function loadBaseline(requestBody: string) {
      let probability: number | null = null
      try {
        const response = await fetch('/predict/baseline', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
          signal: controller.signal,
        })
        if (response.ok) {
          const data: unknown = await response.json()
          if (data && typeof data === 'object' && 'baseline' in data &&
            typeof data.baseline === 'number' && data.baseline >= 0 && data.baseline <= 1) {
            probability = data.baseline
          }
        }
      } catch {
        // The play predictions remain available if the baseline request fails.
      }
      if (!controller.signal.aborted) setResult({ body: requestBody, probability })
    }

    void loadBaseline(body)
    return () => controller.abort()
  }, [body])

  return result?.body === body ? result.probability : undefined
}
