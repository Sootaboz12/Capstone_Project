import { useMatch } from 'react-router-dom'
import PastGameReplay from '../components/PastGameReplay'
import LiveGamePredictions from './LiveGamePredictions'
import './FilmRoom.css'

export default function FilmRoom() {
  const live = useMatch('/live-predictions')
  const manual = useMatch('/manual-input')

  return (
    <div className="film-room">
      {live || manual ? <LiveGamePredictions mode={live ? 'live' : 'manual'} /> : <PastGameReplay />}
    </div>
  )
}
