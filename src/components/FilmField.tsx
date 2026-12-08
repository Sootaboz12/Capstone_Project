import { useId } from 'react'
import turf from '../app/assets/film-room/turf.svg'
import { ballSpot, lineToGain, possessionTeams, yardLineLabel, type FieldState, type GameTeams } from '../data/filmRoom'
import { fieldDragHandlers, type MoveFieldMarker } from './fieldDrag'

interface FieldProps {
  game: GameTeams
  state: FieldState
  fullField: boolean
  onMoveMarker?: MoveFieldMarker
}

const FIELD_SPAN = 35

function yardWindow(state: FieldState, fullField: boolean) {
  const spot = ballSpot(state)
  const target = lineToGain(state)
  const span = fullField ? 100 : Math.min(100, Math.max(FIELD_SPAN, target - spot + 10))
  const preferredStart = Math.floor((spot - 5) / 10) * 10 + 2.5
  const earliestStart = Math.max(0, target - span)
  const latestStart = Math.min(spot, 100 - span)
  const start = fullField ? 0 : Math.min(Math.max(preferredStart, earliestStart), latestStart)
  const end = start + span
  const yards = Array.from({ length: Math.floor(end) - Math.ceil(start) + 1 }, (_, index) => Math.ceil(start) + index)
  return { spot, target, distance: target - spot, start, span, yards }
}

function FieldHandles({ spot, target, top, bottom, xAt, yardAt, onMoveMarker }: {
  spot: number
  target: number
  top: number
  bottom: number
  xAt: (yard: number, y: number) => number
  yardAt: (x: number, y: number) => number
  onMoveMarker: MoveFieldMarker
}) {
  const hitWidth = Math.max(12, Math.min(24, xAt(target, top) - xAt(spot, top)))
  const markers = [
    { key: 'ball', yard: spot, gripY: top + (bottom - top) * .24 },
    { key: 'first-down', yard: target, gripY: top + (bottom - top) * .7 },
  ] as const

  return markers.map(({ key, yard, gripY }) => (
    <g key={key} className="film-field__grip" data-field-marker={key} aria-hidden="true"
      {...fieldDragHandlers<SVGGElement>((event) => {
        const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM()
        if (!matrix) return
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
        onMoveMarker(key, yardAt(point.x, point.y))
      })}
    >
      <path d={`M ${xAt(yard, top)} ${top} L ${xAt(yard, bottom)} ${bottom}`} stroke="transparent" strokeWidth={hitWidth} />
      <circle cx={xAt(yard, gripY)} cy={gripY} r="9" />
    </g>
  ))
}

export default function FilmField({ game, state, fullField, onMoveMarker }: FieldProps) {
  const patternId = useId()
  const { spot, target, distance, start, span, yards } = yardWindow(state, fullField)
  const showArtwork = !fullField && distance === 6 && spot - start === 5.5
  const sides = possessionTeams(game, state)
  const ballLabel = yardLineLabel(spot, sides)
  const targetLabel = target === 100 ? 'Goal line' : yardLineLabel(target, sides)
  const point = (yard: number, y: number) => {
    const depth = (y - 50) / 198
    return 163 - 133 * depth + (yard - start) / span * (701 + 235 * depth)
  }
  const border = '163,50 864,50 966,248 30,248'
  const region = `${point(spot, 50)},50 ${point(target, 50)},50 ${point(target, 248)},248 ${point(spot, 248)},248`
  const ballX = point(spot, 50)
  const targetX = point(target, 50)
  const badgeX = Math.min(875, Math.max(130, (point(spot, 164) + point(target, 164)) / 2))
  const targetLabelOnLeft = targetX > 810
  const targetText = target === 100 ? 'GOAL LINE' : `FIRST DOWN / ${targetLabel}`
  const yardLabels = yards.filter((yard) => yard > 0 && yard < 100 && (fullField
    ? yard % 10 === 0
    : yard % 5 === 0 && Math.abs(point(yard, 217) - badgeX) > 57))

  return (
    <figure className="film-field">
      <svg viewBox="0 0 1002 325" role="img" aria-label={`Ball at ${ballLabel}. ${targetLabel}, ${distance} yards to gain.`}>
        <defs>
          <pattern id={patternId} patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(18)">
            <path d="M0 0V8" stroke="#d9efa0" strokeOpacity=".36" />
          </pattern>
        </defs>
        {showArtwork ? (
          <image href={turf} width="1001.88" height="324.99" />
        ) : (
          <>
            <polygon className="film-field__edge" points="30,248 966,248 966,273 30,273" />
            <polygon className="film-field__turf" points={border} />
            {yards.filter((yard) => yard % 5 === 0).map((yard) => (
              <path key={yard} className="film-field__grid" d={`M ${point(yard, 50)} 50 L ${point(yard, 248)} 248`} />
            ))}
            {yards.map((yard) => (
              <path key={yard} className="film-field__grid" d={[80, 132, 185, 225].map((y) =>
                `M ${point(yard, y)} ${y} L ${point(yard, y + 7)} ${y + 7}`
              ).join(' ')} />
            ))}
            <polygon className="film-field__gain" points={region} />
            <polygon points={region} fill={`url(#${patternId})`} />
            <path className="film-field__ball-line" d={`M ${ballX} 40 L ${ballX} 50 L ${point(spot, 248)} 248 V 273`} />
            <path className="film-field__gain-line" d={`M ${targetX} 40 L ${targetX} 50 L ${point(target, 248)} 248 V 273`} />
            <circle cx={point(spot, 164)} cy="164" r="5" fill="#f7fcdd" />
          </>
        )}
        <text className="film-field__label" x={ballX - 7} y="24" textAnchor="end">BALL / {ballLabel}</text>
        <text className="film-field__label" x={targetX + (targetLabelOnLeft ? -9 : 9)} y={targetLabelOnLeft && targetX - ballX < 180 ? 39 : 24}
          textAnchor={targetLabelOnLeft ? 'end' : 'start'}
        >{targetText}</text>
        <text className="film-field__distance" x={badgeX} y={fullField ? 163 : 184} textAnchor="middle">{String(distance).padStart(2, '0')}</text>
        <text className="film-field__label" x={badgeX} y={fullField ? 184 : 205} textAnchor="middle">YARDS TO GAIN</text>
        {yardLabels.map((yard) => (
          <text className="film-field__yard" key={yard} x={point(yard, 217)} y="217" textAnchor="middle">
            {Math.min(yard, 100 - yard)}
          </text>
        ))}
        {onMoveMarker && <FieldHandles spot={spot} target={target} top={50} bottom={248} xAt={point} onMoveMarker={onMoveMarker}
          yardAt={(x, y) => {
            const fieldY = Math.min(248, Math.max(50, y))
            return 100 * (x - point(0, fieldY)) / (point(100, fieldY) - point(0, fieldY))
          }} />}
      </svg>
      <figcaption>{sides[0]} attacks right →</figcaption>
    </figure>
  )
}
