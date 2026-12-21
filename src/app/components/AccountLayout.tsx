import { useEffect, useRef } from 'react'
import { Link, Outlet } from 'react-router-dom'

export function AccountLayout() {
  return (
    <div className="auth-page">
      <Link className="auth-back auth-back--games" to="/">
        <span aria-hidden="true">‹</span> Back to games
      </Link>
      <Outlet />
    </div>
  )
}

export function AccountConfirmation({ title, description, emailSent = false }: {
  title: string
  description: string
  emailSent?: boolean
}) {
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    heading.current?.focus()
  }, [])

  return (
    <div className={emailSent ? 'auth-card auth-card--confirmation auth-card--email-sent' : 'auth-card auth-card--confirmation'}>
      <h1 ref={heading} tabIndex={-1} aria-describedby="auth-confirmation">{title}</h1>
      <p className="auth-description" id="auth-confirmation">{description}</p>
      <Link className="auth-button" to="/login">Back to log in</Link>
    </div>
  )
}
