import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../libs/supabase'

const links = [
  { to: '/', label: 'Past games' },
  { to: '/live-predictions', label: 'Live' },
  { to: '/manual-input', label: 'Manual input' },
]

function Navbar() {
  const [accountOpen, setAccountOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, loading } = useAuth()

  const isAuthPage = [
    '/login',
    '/signup',
    '/forgot-password',
    '/reset-password',
  ].includes(location.pathname)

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
        <span className="navbar__wordmark">The Spread<span className="navbar__dot">.</span></span>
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
        {!loading && !user && !isAuthPage && (
          <NavLink to="/login" className="navbar__account-button">Log in</NavLink>
        )}
        {!loading && user && (
          <div className="navbar__account">
            <button type="button" className="navbar__account-button"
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
