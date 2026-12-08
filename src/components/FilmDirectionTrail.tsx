import type { CSSProperties } from 'react'
import replay2 from '../app/assets/film-room/trail-replay-2.svg'
import replay3 from '../app/assets/film-room/trail-replay-3.svg'
import replay4 from '../app/assets/film-room/trail-replay-4.svg'
import replay5 from '../app/assets/film-room/trail-replay-5.svg'
import replay6 from '../app/assets/film-room/trail-replay-6.svg'
import replay7 from '../app/assets/film-room/trail-replay-7.svg'
import live2 from '../app/assets/film-room/trail-live-2.svg'
import live3 from '../app/assets/film-room/trail-live-3.svg'
import live4 from '../app/assets/film-room/trail-live-4.svg'
import live5 from '../app/assets/film-room/trail-live-5.svg'
import live6 from '../app/assets/film-room/trail-live-6.svg'
import live7 from '../app/assets/film-room/trail-live-7.svg'
import live8 from '../app/assets/film-room/trail-live-8.svg'
import live9 from '../app/assets/film-room/trail-live-9.svg'

const trails = {
  replay: {
    step: 91.776, fadeOut: .135, opacity: [0, .65, .52, .39, .29, .19, .105],
    chevrons: [
      [replay2, 95.4259], [replay2, 95.4259], [replay3, 88.887], [replay4, 82.3481],
      [replay5, 83.6667], [replay6, 89.3901], [replay7, 95.1134],
    ],
  },
  live: {
    step: 101.464, fadeOut: .14, opacity: [0, .65, .55, .455, .36, .28, .21, .15, .115],
    chevrons: [
      [live2, 112.027], [live2, 112.027], [live3, 104.798], [live4, 97.5687],
      [live5, 90.3394], [live6, 83.1102], [live7, 83.6036], [live8, 89.9312], [live9, 96.2589],
    ],
  },
} as const

export default function FilmDirectionTrail({ mode, ballX, attacksLeft }: {
  mode: keyof typeof trails
  ballX: number
  attacksLeft: boolean
}) {
  const { chevrons, opacity, step, fadeOut } = trails[mode]
  const direction = attacksLeft ? -1 : 1

  return (
    <g aria-hidden="true" transform={`translate(${ballX} 0) scale(${direction} 1)`}>
      {chevrons.map(([asset, width], index) => {
        // The lead frame exports as a transparent placeholder. Reuse the adjacent
        // chevron for the short fade-in that feeds the rest of the trail.
        const assetOpacity = opacity[Math.max(index, 1)]
        const endOpacity = opacity[index + 1] ?? 0
        return (
          <image key={index} className="film-field__chevron"
            data-phase={index === 0 ? 'enter' : index === chevrons.length - 1 ? 'exit' : undefined}
            href={asset} x={index * step - width} y="82" width={width} height="110"
            style={{
              '--trail-step': `${step}px`,
              '--trail-exit-stop': `${fadeOut * 100}%`,
              // Figma bakes the starting opacity into each SVG export.
              '--trail-from': opacity[index] / assetOpacity,
              '--trail-to': endOpacity / assetOpacity,
            } as CSSProperties} />
        )
      })}
    </g>
  )
}
