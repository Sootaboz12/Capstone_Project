import { useId } from 'react'
import originalBallKey from '../app/assets/sunday-brief/ball.svg'
import studioBallKey from '../app/assets/sunday-brief/layouts/studio-ball-key.svg'
import studioBallMarker from '../app/assets/sunday-brief/layouts/studio-ball-marker.svg'
import filmTurf from '../app/assets/sunday-brief/layouts/film-turf.svg'
import { ballSpot, lineToGain, possessionTeams, yardLineLabel, type BriefLayout, type GameTeams, type ReplaySnap } from '../data/sundayBrief'
import { fieldDragHandlers, type MoveFieldMarker } from './fieldDrag'

interface FieldProps {
  game: GameTeams
  snap: ReplaySnap
  layout: BriefLayout
  fixedField: boolean
  onMoveMarker?: MoveFieldMarker
}

const WIDTH = 770
const HEIGHT = 206
const FIELD_SPAN = 35

function yardWindow(snap: ReplaySnap, fixedField: boolean) {
  const spot = ballSpot(snap)
  const target = lineToGain(snap)
  const distance = target - spot
  const preferredStart = Math.floor((spot - 5) / 10) * 10 + 2.5
  const earliestStart = Math.max(0, Math.min(spot, target - FIELD_SPAN))
  const latestStart = Math.min(spot, 100 - FIELD_SPAN)
  const start = fixedField ? 0 : Math.min(Math.max(earliestStart, preferredStart), latestStart)
  const span = fixedField ? 100 : FIELD_SPAN
  const end = start + span
  const yards = Array.from({ length: Math.floor(end) - Math.ceil(start) + 1 }, (_, index) => Math.ceil(start) + index)
  return { spot, target, distance, start, span, yards, visibleTarget: Math.min(target, end) }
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
  const hitWidth = Math.min(24, xAt(target, top) - xAt(spot, top))
  const markers = [
    { key: 'ball', yard: spot, gripY: top + (bottom - top) * .24 },
    { key: 'first-down', yard: target, gripY: top + (bottom - top) * .7 },
  ] as const

  return markers.map(({ key, yard, gripY }) => (
    <g key={key} className="brief-field-grip" data-field-marker={key} aria-hidden="true"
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

export function FilmField({ game, snap, fixedField, onMoveMarker }: Omit<FieldProps, 'layout'>) {
  const patternId = useId()
  const { spot, target, distance, start, span, yards, visibleTarget } = yardWindow(snap, fixedField)
  const sides = possessionTeams(game, snap)
  const ballLabel = yardLineLabel(spot, sides)
  const targetLabel = target === 100 ? 'Goal line' : yardLineLabel(target, sides)
  const point = (yard: number, y: number) => {
    const depth = (y - 50) / 198
    return 163 - 133 * depth + (yard - start) / span * (701 + 235 * depth)
  }
  const border = '163,50 864,50 966,248 30,248'
  const region = `${point(spot, 50)},50 ${point(visibleTarget, 50)},50 ${point(visibleTarget, 248)},248 ${point(spot, 248)},248`
  const ballX = point(spot, 50)
  const targetX = point(visibleTarget, 50)
  const showArtwork = !fixedField && distance === 6 && spot - start === 5.5
  const badgeX = (point(spot, 164) + point(visibleTarget, 164)) / 2
  const targetLabelOnLeft = targetX > 810
  const targetLabelY = targetLabelOnLeft && targetX - ballX < 180 ? 39 : 24
  const targetText = target === 100 ? 'GOAL LINE' : `FIRST DOWN / ${targetLabel}`
  const yardLabels = yards.filter((yard) => yard > 0 && yard < 100 && (fixedField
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
        {showArtwork ? <image href={filmTurf} width="1001.88" height="324.99" /> : (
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
            {target === visibleTarget && <path className="film-field__gain-line" d={`M ${targetX} 40 L ${targetX} 50 L ${point(target, 248)} 248 V 273`} />}
            <circle cx={point(spot, 164)} cy="164" r="5" fill="#f7fcdd" />
          </>
        )}
        <text className="film-field__label" x={ballX - 7} y="24" textAnchor="end">BALL / {ballLabel}</text>
        <text className="film-field__label" x={targetX + (targetLabelOnLeft ? -9 : 9)} y={targetLabelY}
          textAnchor={targetLabelOnLeft ? 'end' : 'start'}
        >{targetText}{target > visibleTarget ? ' →' : ''}</text>
        <text className="film-field__distance" x={badgeX} y={fixedField ? 163 : 184} textAnchor="middle">{String(distance).padStart(2, '0')}</text>
        <text className="film-field__label" x={badgeX} y={fixedField ? 184 : 205} textAnchor="middle">YARDS TO GAIN</text>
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

export default function ChalkboardField({ game, snap, layout, fixedField, onMoveMarker }: FieldProps) {
  const id = useId()
  const { spot, target, distance, start, span, yards, visibleTarget } = yardWindow(snap, fixedField)
  const x = (yard: number) => (yard - start) * WIDTH / span
  const ballX = x(spot)
  const targetX = x(visibleTarget)
  const sides = possessionTeams(game, snap)
  const goalToGo = target === 100
  const ballLabel = yardLineLabel(spot, sides)
  const targetLabel = goalToGo ? 'Goal line' : yardLineLabel(target, sides)
  const ballLabelOnLeft = ballX >= 93
  const targetLabelOnLeft = targetX > WIDTH - 93
  const targetLabelY = targetX - ballX < 115 && (!ballLabelOnLeft || targetLabelOnLeft) ? 54 : 34
  const yardLines = yards.filter((yard) => yard % 5 === 0)
  const badgeX = Math.min(Math.max((ballX + targetX) / 2, 42), WIDTH - 42)
  const ballKey = layout === 'original' ? originalBallKey : studioBallKey
  const { posteam_timeouts_remaining, defteam_timeouts_remaining, posteam_spread } = snap.state

  return (
    <figure className="sunday-brief__field">
      {layout === 'original' ? <p className="sunday-brief__kicker">Field position / Play type</p> : (
        <p className="sunday-brief__kicker">Before the snap
          <span>{sides[0]} attacks right →</span>
        </p>
      )}
      <h2>{layout === 'original' ? 'Chalkboard zones' : 'Field position'}</h2>
      <svg className="sunday-brief__diagram" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-labelledby={`${id}-description`}>
        <title id={`${id}-description`}>Ball at {ballLabel}. {goalToGo ? 'Goal line' : `First down at ${targetLabel}`}.</title>
        <defs><clipPath id={`${id}-field`}><rect width={WIDTH} height={HEIGHT} /></clipPath></defs>
        <g clipPath={`url(#${id}-field)`}>
          <g className="sunday-brief__yard-lines">
            <path d={`M 0 1 H ${WIDTH} M 0 ${HEIGHT - 1} H ${WIDTH}`} />
            {yardLines.map((yard) => <path key={yard} d={`M ${x(yard)} 0 V ${HEIGHT}`} />)}
            {yards.map((yard) => <path key={yard} d={`M ${x(yard)} 63 v 7 M ${x(yard)} 139 v 7`} />)}
          </g>
          <rect x={ballX} width={targetX - ballX} height={HEIGHT} fill="#9fdec5" opacity=".15" />
          <line className="sunday-brief__ball-line" x1={ballX} x2={ballX} y2={HEIGHT} />
          {target === visibleTarget && <line className="sunday-brief__gain-line" x1={targetX} x2={targetX} y2={HEIGHT} />}
          <path d={`M ${ballX} 103 H ${targetX}`} stroke="#fff1ce" opacity=".85" />
          <rect x={badgeX - 40} y="87" width="80" height="32" rx="3" fill="#102b25" />
          {layout === 'studio' && <image href={studioBallMarker} x={ballX - 4} y="99" width="8" height="8" />}
          <g className="sunday-brief__yard-numbers">
            {yardLines.filter((yard) => yard > 0 && yard < 100 && (!fixedField || yard % 10 === 0) && x(yard) >= 14 && x(yard) <= WIDTH - 14).map((yard) => (
              <text key={yard} x={x(yard)} y={HEIGHT - 22}>{Math.min(yard, 100 - yard)}</text>
            ))}
          </g>
          <text className="sunday-brief__distance" x={badgeX} y="103" dy=".35em" textAnchor="middle">{distance} YDS</text>
          <text className="sunday-brief__ball-label" x={ballX + (ballLabelOnLeft ? -14 : 14)} y="34"
            textAnchor={ballLabelOnLeft ? 'end' : 'start'}
          >{ballLabel}</text>
          <text className="sunday-brief__gain-label" x={targetX + (targetLabelOnLeft ? -14 : 14)} y={targetLabelY}
            textAnchor={targetLabelOnLeft ? 'end' : 'start'}
          >{targetLabel}{target > visibleTarget ? ' →' : ''}</text>
        </g>
        {onMoveMarker && <FieldHandles spot={spot} target={target} top={0} bottom={HEIGHT} xAt={x} onMoveMarker={onMoveMarker}
          yardAt={(svgX) => 100 * svgX / WIDTH} />}
      </svg>
      <figcaption>
        <span><img src={ballKey} alt="" /> Ball · {ballLabel}</span>
        <span className="sunday-brief__gain-key">{goalToGo ? 'Goal line' : `First down · ${targetLabel}`}</span>
        {layout === 'studio' && <span className="sunday-brief__to-gain">{distance} {distance === 1 ? 'yard' : 'yards'} to gain</span>}
      </figcaption>
      {layout === 'studio' && <p className="sunday-brief__field-meta">Timeouts {sides[0]} {posteam_timeouts_remaining} · {sides[1]} {defteam_timeouts_remaining} / Pre-game spread {sides[0]} {posteam_spread.toFixed(1)}</p>}
    </figure>
  )
}
