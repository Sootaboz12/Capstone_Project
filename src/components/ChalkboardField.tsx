import { useId } from 'react'
import ballIcon from '../app/assets/sunday-brief/ball.svg'
import { ballSpot, lineToGain, possessionTeams, yardLineLabel, type PlayCall, type ReplayGame, type ReplaySnap } from '../data/sundayBrief'

const WIDTH = 770
const HEIGHT = 206
const CENTER = HEIGHT / 2
const callZones = {
  'Short pass': { start: -1.1, length: 12.2, height: 126, radius: 24 },
  'Inside run': { start: -1, length: 7, height: 52, radius: 20 },
  'Deep pass': { start: -1, length: 25, height: 148, radius: 35 },
} satisfies Record<PlayCall, { start: number; length: number; height: number; radius: number }>

interface ChalkboardFieldProps {
  game: ReplayGame
  snap: ReplaySnap
  call: PlayCall
}

export default function ChalkboardField({ game, snap, call }: ChalkboardFieldProps) {
  const id = useId()
  const target = lineToGain(snap)
  const spot = ballSpot(snap)
  const distance = target - spot
  const goalToGo = target === 100
  // Pan in ten-yard steps so nearby snaps share the same yard lines.
  const span = Math.min(100, Math.max(35, distance + 19))
  const preferredStart = Math.floor((spot - 5) / 10) * 10 + 2.5
  const start = Math.min(Math.max(0, preferredStart), 100 - span)
  const end = start + span
  const scale = WIDTH / span
  const x = (yard: number) => (yard - start) * scale
  const ballX = x(spot)
  const targetX = x(target)
  const teams = possessionTeams(game, snap)
  const ballLabel = yardLineLabel(spot, teams)
  const targetLabel = goalToGo ? 'Goal line' : yardLineLabel(target, teams)
  const ballLabelOnLeft = ballX >= 93
  const targetLabelOnLeft = targetX > WIDTH - 93
  const targetLabelY = targetX - ballX < 115 && (!ballLabelOnLeft || targetLabelOnLeft) ? 54 : 34
  const yards = Array.from({ length: Math.floor(end) - Math.ceil(start) + 1 }, (_, i) => Math.ceil(start) + i)
  const yardLines = yards.filter((yard) => yard % 5 === 0)
  const zone = callZones[call]
  const zoneX = ballX + zone.start * scale
  const zoneWidth = zone.length * scale
  const midpoint = (ballX + targetX) / 2
  const badgeX = Math.min(Math.max(midpoint, 42), WIDTH - 42)

  return (
    <figure className="sunday-brief__field">
      <p className="sunday-brief__kicker">Field position / Play type</p>
      <h2>Chalkboard zones</h2>
      <svg className="sunday-brief__diagram" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img" aria-labelledby={`${id}-description`}
      >
        <title id={`${id}-description`}>
          {call} illustrative area. Ball at {ballLabel}. {goalToGo ? 'Goal line' : `First down at ${targetLabel}`}.
        </title>
        <defs>
          <clipPath id={`${id}-field`}><rect width={WIDTH} height={HEIGHT} /></clipPath>
          <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          <linearGradient id={`${id}-deep`}>
            <stop offset="0%" stopColor="#b7eac8" stopOpacity=".23" />
            <stop offset="40%" stopColor="#b7eac8" stopOpacity=".3" />
            <stop offset="78%" stopColor="#b7eac8" />
          </linearGradient>
        </defs>
        <g clipPath={`url(#${id}-field)`}>
          <rect width={WIDTH} height={HEIGHT} fill="#102b25" opacity=".34" />
          {yardLines.map((yard) => (
            <rect key={yard} x={x(yard - 2.5)} width={5 * scale} height={HEIGHT}
              fill="#fff1ce" opacity={yard % 10 === 0 ? '.05' : '.03'}
            />
          ))}
          <g className="sunday-brief__yard-lines">
            <path d={`M 0 1 H ${WIDTH} M 0 ${HEIGHT - 1} H ${WIDTH}`} />
            {yardLines.map((yard) => <path key={yard} d={`M ${x(yard)} 0 V ${HEIGHT}`} />)}
            {yards.map((yard) => <path key={yard} d={`M ${x(yard)} 63 v 7 M ${x(yard)} 139 v 7`} />)}
          </g>
          <g className="sunday-brief__yard-numbers">
            {yardLines.filter((yard) => x(yard) >= 14 && x(yard) <= WIDTH - 14).map((yard) => (
              <text key={yard} x={x(yard)} y={HEIGHT - 16}>{Math.min(yard, 100 - yard)}</text>
            ))}
          </g>
          <g filter={`url(#${id}-glow)`} fill={call === 'Deep pass' ? `url(#${id}-deep)` : '#b7eac8'}>
            <rect x={zoneX} y={CENTER - zone.height / 2} width={zoneWidth}
              height={zone.height} rx={zone.radius} opacity=".32"
            />
            <rect x={zoneX + zoneWidth * 0.14} y={CENTER - zone.height * 0.39}
              width={zoneWidth * 0.72} height={zone.height * 0.78} rx={zone.radius * 0.8} opacity=".3"
            />
          </g>
          <rect x={ballX} width={targetX - ballX} height={HEIGHT} fill="#ffdb8f" opacity=".06" />
          <line className="sunday-brief__ball-line" x1={ballX} x2={ballX} y1="0" y2={HEIGHT} />
          <line className="sunday-brief__gain-line" x1={targetX} x2={targetX} y1="0" y2={HEIGHT} />
          <g className="sunday-brief__distance">
            <path d={`M ${ballX} ${CENTER} H ${targetX}`} stroke="#fff1ce" opacity=".85" />
            <path className="sunday-brief__ball-line" d={`M ${ballX} ${CENTER - 12} v 24`} />
            <path className="sunday-brief__gain-line" d={`M ${targetX} ${CENTER - 12} v 24`} />
            <rect x={badgeX - 40} y={CENTER - 16} width="80" height="32" rx="3" fill="#102b25" />
            <text x={badgeX} y={CENTER} dy=".35em" textAnchor="middle">{distance} YDS</text>
          </g>
          <text className="sunday-brief__ball-label" x={ballX + (ballLabelOnLeft ? -14 : 14)} y="34"
            textAnchor={ballLabelOnLeft ? 'end' : 'start'}
          >{ballLabel}</text>
          <text className="sunday-brief__gain-label" x={targetX + (targetLabelOnLeft ? -14 : 14)} y={targetLabelY}
            textAnchor={targetLabelOnLeft ? 'end' : 'start'}
          >{targetLabel}</text>
        </g>
      </svg>
      <figcaption>
        <span><img src={ballIcon} alt="" /> Ball · {ballLabel}</span>
        <span className="sunday-brief__gain-key">{goalToGo ? 'Goal line' : `First down · ${targetLabel}`}</span>
        <span className="sunday-brief__area-key">Illustrative area</span>
      </figcaption>
    </figure>
  )
}
