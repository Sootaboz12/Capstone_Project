import { useEffect, useId, useRef, useState } from 'react'
import { possessionTeams, quarterLabel, snapSituation, type ReplayGame, type ReplaySnap } from '../data/sundayBrief'
import radio from '../app/assets/sunday-brief/radio.svg'
import selectedRadio from '../app/assets/sunday-brief/radio-selected.svg'
import radioDot from '../app/assets/sunday-brief/radio-dot.svg'

interface SnapPickerProps {
  game: ReplayGame
  snaps: readonly ReplaySnap[]
  currentSnap: ReplaySnap
  onSelect: (snap: ReplaySnap) => void
  onClose: () => void
}

function SnapPicker({ game, snaps, currentSnap, onSelect, onClose }: SnapPickerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const radioGroup = useId()
  const [quarter, setQuarter] = useState(currentSnap.quarter)
  const [selectedSnap, setSelectedSnap] = useState<ReplaySnap | undefined>(currentSnap)
  const quarters = [...new Set(snaps.map((snap) => snap.quarter))]
  const options = snaps.filter((snap) => snap.quarter === quarter)

  useEffect(() => {
    const dialog = dialogRef.current
    const opener = document.activeElement
    dialog?.showModal()
    return () => {
      dialog?.close()
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [])

  function chooseQuarter(nextQuarter: number) {
    if (nextQuarter === quarter) return
    setQuarter(nextQuarter)
    setSelectedSnap(nextQuarter === currentSnap.quarter ? currentSnap : undefined)
  }

  return (
    <dialog ref={dialogRef} className="snap-picker" aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <header className="snap-picker__header">
        <p className="sunday-brief__kicker">The replay desk / {game.away_team} at {game.home_team}</p>
        <h2 id={titleId}>Choose a snap</h2>
        <p className="snap-picker__intro">Pick the moment. Compare the calls before the ball is snapped.</p>
        <button type="button" className="snap-picker__close" onClick={onClose}>Close</button>
      </header>
      <div className="snap-picker__filters">
        <div className="snap-picker__quarters" role="group" aria-label="Quarter">
          {quarters.map((value) => (
            <button key={value} type="button" aria-pressed={quarter === value}
              onClick={() => chooseQuarter(value)}
            >
              {quarterLabel(value)}
            </button>
          ))}
        </div>
        <p>{options.length} {options.length === 1 ? 'snap' : 'snaps'}</p>
      </div>
      {options.length > 0 ? (
        <fieldset className="snap-picker__options">
          <legend className="sr-only">Snaps in {quarterLabel(quarter)}</legend>
          <div className="snap-picker__columns" aria-hidden="true">
            <span>Clock</span><span>Before the snap</span>
            <span>Score / {game.away_team}–{game.home_team}</span>
          </div>
          {options.map((snap) => (
            <label key={snap.play_id} className="snap-picker__option">
              <input className="sr-only" type="radio" name={radioGroup} checked={snap === selectedSnap}
                onChange={() => setSelectedSnap(snap)}
              />
              <span className="snap-picker__radio" aria-hidden="true">
                <img src={snap === selectedSnap ? selectedRadio : radio} width="20" height="20" alt="" />
                {snap === selectedSnap && <img src={radioDot} width="10" height="10" alt="" />}
              </span>
              <span><strong>{snap.clock}</strong><small>{quarterLabel(snap.quarter)}</small></span>
              <span><strong>{snapSituation(snap, game)}</strong><small>{possessionTeams(game, snap)[0]} possession</small></span>
              <span>
                <strong>{`${snap.away_score}–${snap.home_score}`}</strong>
                <small className={snap === currentSnap ? 'snap-picker__current' : undefined}>
                  {snap === currentSnap ? 'Current snap' : 'Before the play'}
                </small>
              </span>
            </label>
          ))}
        </fieldset>
      ) : (
        <p className="snap-picker__empty" role="status">No snaps are available for {quarterLabel(quarter)}.</p>
      )}

      <div className="snap-picker__summary" aria-live="polite">
        {selectedSnap && (
          <>
            <p className="sunday-brief__kicker">Selected / {quarterLabel(selectedSnap.quarter)} · {selectedSnap.clock}</p>
            <strong>
              {possessionTeams(game, selectedSnap)[0]} ball · {snapSituation(selectedSnap, game)} ·{' '}
              {game.away_team} {selectedSnap.away_score}–{selectedSnap.home_score} {game.home_team}
            </strong>
            <p>The field and model forecasts use this pre-snap situation.</p>
          </>
        )}
      </div>
      <footer className="snap-picker__footer">
        <div>
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="button" className="snap-picker__apply" disabled={!selectedSnap}
            onClick={() => selectedSnap && onSelect(selectedSnap)}
          >
            Use this snap
          </button>
        </div>
      </footer>
    </dialog>
  )
}

export default SnapPicker
