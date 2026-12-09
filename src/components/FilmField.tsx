import { useId } from 'react'
import FilmDirectionTrail from './FilmDirectionTrail'
import { ballSpot, lineToGain, possessionTeams, yardLineLabel, type FieldState, type GameTeams } from '../data/filmRoom'
import { fieldDragHandlers, type MoveFieldMarker } from './fieldDrag'

interface FieldProps {
  game: GameTeams
  state: FieldState
  mode: 'replay' | 'live' | 'manual'
  onMoveMarker?: MoveFieldMarker
}

const yards = Array.from({ length: 101 }, (_, yard) => yard)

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

export default function FilmField({ game, state, mode, onMoveMarker }: FieldProps) {
  const patternId = useId()
  const trailClipId = useId()
  const fixedSides = mode !== 'manual'
  const attacksLeft = fixedSides && state.posteam_is_home
  const spot = ballSpot(state)
  const target = lineToGain(state)
  const distance = target - spot
  const sides = possessionTeams(game, state)
  const ballLabel = yardLineLabel(spot, sides)
  const targetLabel = target === 100 ? 'Goal line' : yardLineLabel(target, sides)
  const point = (yard: number, y: number) => {
    const depth = (y - 50) / 198
    const fieldYard = attacksLeft ? 100 - yard : yard
    return 163 - 133 * depth + fieldYard / 100 * (701 + 235 * depth)
  }
  const border = '163,50 864,50 966,248 30,248'
  const region = `${point(spot, 50)},50 ${point(target, 50)},50 ${point(target, 248)},248 ${point(spot, 248)},248`
  const ballX = point(spot, 50)
  const targetX = point(target, 50)
  const badgeX = fixedSides
    ? Math.min(896, Math.max(106, point((spot + target) / 2, 146)))
    : Math.min(875, Math.max(130, point((spot + target) / 2, 164)))
  const targetText = target === 100 ? 'GOAL LINE' : `FIRST DOWN / ${targetLabel}`
  const yardLabels = yards.filter((yard) => yard > 0 && yard < 100 && yard % 10 === 0)
  const direction = attacksLeft ? -1 : 1
  const showGoalLine = mode === 'live' && target !== 100
  const targetLabelOnLeft = fixedSides ? attacksLeft : targetX > 810
  const labelY = showGoalLine && Math.abs(point(100, 50) - targetX) < 265 ? 39 : 24

  return (
    <figure className="film-field">
      <svg viewBox={fixedSides ? '-20 0 1042 325' : '0 0 1002 325'} role="img"
        aria-label={`${sides[0]} attacks ${attacksLeft ? 'left' : 'right'}. Ball at ${ballLabel}. ${targetLabel}, ${distance} yards to go.`}>
        <defs>
          {fixedSides && <clipPath id={trailClipId}><polygon points={border} /></clipPath>}
          <pattern id={patternId} patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(18)">
            <path d="M0 0V8" stroke="#d9efa0" strokeOpacity=".36" />
          </pattern>
        </defs>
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
        {mode !== 'manual' && (
          <g clipPath={`url(#${trailClipId})`}>
            <FilmDirectionTrail mode={mode} ballYard={spot} xAt={point} />
          </g>
        )}
        {showGoalLine && <path className="film-field__goal-line"
          d={`M ${point(100, 50)} 40 V 50 L ${point(100, 248)} 248`} />}
        <path className="film-field__ball-line" d={`M ${ballX} 40 L ${ballX} 50 L ${point(spot, 248)} 248 V 273`} />
        <path className="film-field__gain-line" d={`M ${targetX} 40 L ${targetX} 50 L ${point(target, 248)} 248 V 273`} />
        {!fixedSides && <circle cx={point(spot, 164)} cy="164" r="5" fill="#f7fcdd" />}
        <text className="film-field__label" x={ballX - direction * 7} y="24" textAnchor={attacksLeft ? 'start' : 'end'}>BALL / {ballLabel}</text>
        <text className="film-field__label" x={targetX + (targetLabelOnLeft ? -9 : 9)}
          y={fixedSides ? labelY : targetLabelOnLeft && targetX - ballX < 180 ? 39 : 24}
          textAnchor={targetLabelOnLeft ? 'end' : 'start'}
        >{targetText}</text>
        {showGoalLine && <text className="film-field__label film-field__goal-label"
          x={point(100, 50)} y="24" textAnchor="middle">{attacksLeft ? 'LEFT' : 'RIGHT'} GOAL LINE</text>}
        <g className={fixedSides ? 'film-field__distance-badge' : undefined}>
          <text className="film-field__distance" x={badgeX} y="163" textAnchor="middle">
            {fixedSides ? distance : String(distance).padStart(2, '0')}
          </text>
          <text className="film-field__label" x={badgeX} y={fixedSides ? 177 : 184} textAnchor="middle">
            {fixedSides ? 'YARDS TO GO' : 'YARDS TO GAIN'}
          </text>
        </g>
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
      {!fixedSides && <figcaption>{sides[0]} attacks right →</figcaption>}
    </figure>
  )
}
