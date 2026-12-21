import type { ReactNode } from 'react'

export default function FilmGameStatus({ label, title, message, error, onRetry, children }: {
  label: string
  title: string
  message: string
  error?: boolean
  onRetry?: () => void
  children?: ReactNode
}) {
  return (
    <section className="film-status">
      <svg aria-hidden="true" width="92" height="52" viewBox="0 0 92 52" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <rect x="1" y="1" width="90" height="50" rx="7" fill="#203631" stroke="#456355" />
        <path d="M13 2v48M35 2v48M57 2v48M79 2v48" stroke="#456355" strokeWidth="1" />
        <circle cx="24" cy="36" r="4" />
        <path d="M32 36h9c11 0 0-20 13-20h5" strokeDasharray="3 5" />
        <path d="m64 12 8 8m0-8-8 8" />
      </svg>
      <p className="film-kicker">{label}</p>
      <h1>{title}</h1>
      <p className="film-status__message" role={error ? 'alert' : 'status'}>{message}</p>
      {(onRetry || children) && (
        <div className="film-status__actions">
          {children}
          {onRetry && <button type="button" className="film-control" onClick={onRetry}>Try again</button>}
        </div>
      )}
    </section>
  )
}
