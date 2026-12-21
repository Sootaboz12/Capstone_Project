import { useEffect, useRef, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/useAuth'
import { supabase } from '../lib/supabase'

const links = [
  { to: '/', label: 'Past games' },
  { to: '/live-predictions', label: 'Live' },
  { to: '/manual-input', label: 'Manual input' },
]

function Navbar() {
  const [accountOpen, setAccountOpen] = useState(false)
  const accountMenuRef = useRef<HTMLDivElement>(null)
  const accountButtonRef = useRef<HTMLButtonElement>(null)
  const navigate = useNavigate()
  const { user, loading } = useAuth()

  useEffect(() => {
    if (!accountOpen) return

    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !accountMenuRef.current?.contains(event.target)) {
        setAccountOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setAccountOpen(false)
        accountButtonRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [accountOpen])

  async function handleLogout() {
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    setAccountOpen(false)

    if (error) {
      console.error(error.message)
      alert('There was a problem completing logout.')
      return
    }

    navigate('/')
  }

  return (
    <header className="navbar">
      <NavLink to="/" className="navbar__brand" onClick={() => setAccountOpen(false)}>
        <span className="navbar__wordmark">NextPlay NFL<span className="navbar__dot" aria-hidden="true">.</span></span>
        <span className="navbar__film-label">Next-play forecast</span>
      </NavLink>

      <nav className="navbar__modes" aria-label="Forecast mode">
        {links.map(({ to, label }) => (
          <NavLink key={to} to={to} end onClick={() => setAccountOpen(false)}>
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="navbar__session">
        {!loading && !user && (
          <NavLink to="/login" className="navbar__account-button">Log in</NavLink>
        )}
        {!loading && user && (
          <div ref={accountMenuRef} className="navbar__account">
            <button ref={accountButtonRef} type="button" className="navbar__account-button"
              aria-expanded={accountOpen} onClick={() => setAccountOpen((open) => !open)}>
              {user.email ?? 'Account'} ▾
            </button>
            {accountOpen && (
              <div className="navbar__account-menu">
                <NavLink to="/predictions" onClick={() => setAccountOpen(false)}>Saved predictions</NavLink>
                <button type="button" onClick={handleLogout}>Log out</button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  )
}

export default Navbar
