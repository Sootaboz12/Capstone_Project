import { useMatch } from 'react-router-dom'
import PastGameReplay from '../components/PastGameReplay'
import LiveGamePredictions from './LiveGamePredictions'
import './FilmRoom.css'

export default function FilmRoom() {
  const live = useMatch('/live-predictions')
  const manual = useMatch('/manual-input')
  const mode = live ? 'live' : manual ? 'manual' : 'past'

  return (
    <div className="film-room">
      <PastGameReplay active={mode === 'past'} />
      <LiveGamePredictions mode={mode} />
    </div>
  )
}
