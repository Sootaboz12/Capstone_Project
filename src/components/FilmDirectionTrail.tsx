import { useId, useSyncExternalStore } from 'react'

const motionPreference = '(prefers-reduced-motion: no-preference)'

function subscribeToMotionPreference(onChange: () => void) {
  const media = window.matchMedia(motionPreference)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

const trails = {
  replay: { spacing: 11.3, opacity: [.65, .52, .39, .29, .19, .105] },
  live: { spacing: 12.5, opacity: [.65, .55, .455, .36, .28, .21, .15, .115] },
}

// The Figma outline in field coordinates: downfield yards and SVG depth.
const outline = [[2, 82], [10, 132], [2, 190], [0, 180], [6.8, 132], [0, 90]] as const

export default function FilmDirectionTrail({ mode, ballYard, xAt }: {
  mode: keyof typeof trails
  ballYard: number
  xAt: (yard: number, y: number) => number
}) {
  const gradientId = useId()
  const animate = useSyncExternalStore(subscribeToMotionPreference, () => window.matchMedia(motionPreference).matches, () => false)
  const { spacing, opacity } = trails[mode]
  const remaining = Math.max(0, 100 - ballYard)

  function pathAt(distance: number) {
    return outline.map(([yard, y], index) =>
      `${index === 0 ? 'M' : 'L'} ${xAt(ballYard + distance + yard, y)} ${y}`,
    ).join(' ') + ' Z'
  }

  function opacityAt(distance: number) {
    const slot = distance / spacing
    const index = Math.min(Math.floor(slot), opacity.length - 1)
    const current = opacity[index]
    const next = opacity[index + 1] ?? current
    const brightness = current + (next - current) * (slot - index)
    const fadeIn = Math.min(1, slot / .15)
    const fadeOut = Math.max(0, Math.min(1, (remaining - distance) / (spacing * .55)))
    return brightness * fadeIn * fadeOut
  }

  return (
    <g aria-hidden="true" fill={`url(#${gradientId})`}>
      <defs>
        <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="82" y2="190">
          <stop offset="0" stopColor="#adc7a1" stopOpacity=".62" />
          <stop offset=".55" stopColor="#adc7a1" stopOpacity=".91" />
          <stop offset="1" stopColor="#adc7a1" stopOpacity=".79" />
        </linearGradient>
      </defs>
      {Array.from({ length: Math.ceil(remaining / spacing) }, (_, index) => {
        const start = index * spacing
        const end = (index + 1) * spacing
        const opacityFrames = [start, start + spacing * .15, start + spacing * .5, end].map(opacityAt)
        // Adjacent slots meet at the same projected outline and opacity.
        // The only chevrons that enter or leave the train do so at zero opacity.
        return (
          <path key={index} className="film-field__chevron" d={pathAt(start)}
            opacity={animate ? opacityFrames[0] : opacityAt(start + spacing * .15)}>
            {animate && (
              <>
                <animate attributeName="d" from={pathAt(start)} to={pathAt(end)} dur="2.5s" repeatCount="indefinite" />
                <animate attributeName="opacity" values={opacityFrames.join(';')} keyTimes="0;.15;.5;1"
                  dur="2.5s" repeatCount="indefinite" />
              </>
            )}
          </path>
        )
      })}
    </g>
  )
}
