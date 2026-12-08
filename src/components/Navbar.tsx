import { useState, type ReactNode } from 'react'
import {
  NavLink,
  useLocation,
  useNavigate
} from 'react-router-dom'

import { useAuth } from '../hooks/useAuth'
import { supabase } from '../libs/supabase'

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/edition', label: 'Matchup edition' },
  { to: '/predictor', label: 'Predictor' },
  { to: '/standings', label: 'Standings' },
  { to: '/about', label: 'About' },
]

interface NavbarProps {
  isReplay?: boolean
  briefControls?: ReactNode
}

function Navbar({ isReplay, briefControls }: NavbarProps) {
  const [open, setOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)

  const location = useLocation()
  const navigate = useNavigate()

  const { user, loading } = useAuth()

  const isAuthPage = [
    '/login',
    '/signup',
    '/forgot-password',
    '/reset-password'
  ].includes(location.pathname)

  async function handleLogout() {
    const { error } = await supabase.auth.signOut({
      scope: 'local'
    })

    setAccountOpen(false)
    setOpen(false)

    if (error) {
      console.error(error.message)
      alert('There was a problem completing logout.')
      return
    }

    navigate('/')
  }

  if (isReplay) {
    return (
      <header className="navbar">
        <NavLink to="/" className="navbar__brand">
          <span className="navbar__brief-wordmark">The Spread.</span>
          <span className="navbar__brief-caption">Next-play forecast</span>
        </NavLink>
        {briefControls}
        {!loading && (user
          ? <button type="button" className="brief-login" onClick={handleLogout}>Log out</button>
          : <NavLink className="brief-login" to="/login">Log in</NavLink>)}
      </header>
    )
  }

  return (
    <header className="navbar">
      <NavLink
        to="/"
        className="navbar__brand"
        onClick={() => setOpen(false)}
      >
        <svg
          viewBox="0 0 40 40"
          className="navbar__mark"
          aria-hidden="true"
        >
          <ellipse
            cx="20"
            cy="20"
            rx="17"
            ry="12"
            className="navbar__mark-fill"
          />

          <path
            d="M6 20 H34 M14 15 V25 M20 13 V27 M26 15 V25"
            className="navbar__mark-lace"
          />
        </svg>
        <span className="navbar__wordmark">
          The Spread<span className="navbar__dot">.</span>
        </span>
      </NavLink>

      <button
        type="button"
        className="navbar__toggle"
        aria-label="Toggle navigation menu"
        aria-expanded={open}
        aria-controls="site-navigation"
        onClick={() => setOpen((v) => !v)}
      >
        <span />
        <span />
        <span />
      </button>

      <nav id="site-navigation" className={`navbar__links${open ? ' is-open' : ''}`}>
        {LINKS.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === '/'}
            onClick={() => {
              setOpen(false)
              setAccountOpen(false)
            }}
            className={({ isActive }) =>
              isActive ? 'is-active' : ''
            }
          >
            {link.label}
          </NavLink>
        ))}
        <NavLink to="/predictor" className="navbar__cta" onClick={() => setOpen(false)}>
          Run a matchup
        </NavLink>
        {!loading && !user && !isAuthPage && (
          <NavLink
            to="/login"
            className="navbar__cta"
            onClick={() => setOpen(false)}
          >
            Log in
          </NavLink>
        )}

        {!loading && user && (
          <div className="navbar__account">
            <button
              type="button"
              className="navbar__account-button"
              aria-expanded={accountOpen}
              onClick={() => setAccountOpen((v) => !v)}
            >
              {user.email ?? 'Account'} ▾
            </button>

            {accountOpen && (
              <div className="navbar__account-menu">
                <NavLink
                  to="/predictions"
                  onClick={() => {
                    setAccountOpen(false)
                    setOpen(false)
                  }}
                >
                  Saved predictions
                </NavLink>

                <button
                  type="button"
                  onClick={handleLogout}
                >
                  Log out
                </button>
              </div>
            )}
          </div>
        )}
      </nav>
    </header>
  )
}

export default Navbar
