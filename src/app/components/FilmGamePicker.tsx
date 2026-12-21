import { useEffect, useId, useRef, type ReactNode } from 'react'

export function FilmGamePicker({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId()

  return (
    <section className="film-picker film-picker--standalone" aria-labelledby={headingId}>
      <h1 id={headingId} className="film-picker__title">{title}</h1>
      {children}
    </section>
  )
}

export function FilmGamePickerPopover({ title, open, setOpen, disabled, children }: {
  title: string
  open: boolean
  setOpen: (open: boolean) => void
  disabled?: boolean
  children: (dismiss: () => void) => ReactNode
}) {
  const id = useId()
  const anchor = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    closeButton.current?.focus()

    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !anchor.current?.contains(event.target)) setOpen(false)
    }

    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open, setOpen])

  function dismiss() {
    setOpen(false)
    document.getElementById(`${id}-trigger`)?.focus()
  }

  return (
    <div ref={anchor} className="film-picker-anchor" onBlur={(event) => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }}>
      <button id={`${id}-trigger`} type="button" className="film-desk__browse" disabled={disabled}
        aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}>
        Change game{' '}
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M3 5L7 9L11 5" stroke="#D8F3AC" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div id={id} className="film-picker film-picker--popover" role="dialog" aria-labelledby={`${id}-heading`}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation()
              dismiss()
            }
          }}>
          <header className="film-picker__header">
            <h2 id={`${id}-heading`} className="film-picker__title">{title}</h2>
            <button ref={closeButton} type="button" aria-label="Close game picker" onClick={dismiss}>×</button>
          </header>
          {children(dismiss)}
        </div>
      )}
    </div>
  )
}

export function FilmGameRow({ matchup, detail, selected, disabled, onSelect }: {
  matchup: string
  detail: ReactNode
  selected: boolean
  disabled?: boolean
  onSelect: () => void
}) {
  return (
    <li>
      <button type="button" className="film-picker__row" aria-current={selected ? 'true' : undefined}
        disabled={disabled} onClick={onSelect}>
        <strong>{matchup}</strong>
        <span className="film-picker__detail">{detail}</span>
        <span className="film-picker__chevron" aria-hidden="true">{selected ? '✓' : '›'}</span>
      </button>
    </li>
  )
}
