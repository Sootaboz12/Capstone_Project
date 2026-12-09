import { Navigate, Routes, Route, useMatch } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import Landing from '../pages/Landing'
import MatchupPredictor from '../pages/Matchuppredictor'
import About from '../pages/About'
import Standings from '../pages/Standings'
import Login from '../pages/Login'
import Signup from '../pages/Signup'
import ForgotPassword from '../pages/ForgotPassword'
import ResetPassword from '../pages/ResetPassword'
import AuthProvider from '../components/AuthProvider'
import { AccountLayout } from '../components/AccountLayout'
import Predictions from '../pages/Predictions'
import FilmRoom from '../pages/FilmRoom'

import './App.css'
import './auth.css'

function App() {
  const past = useMatch('/')
  const live = useMatch('/live-predictions')
  const manual = useMatch('/manual-input')
  const login = useMatch('/login')
  const signup = useMatch('/signup')
  const forgotPassword = useMatch('/forgot-password')
  const resetPassword = useMatch('/reset-password')
  const predictions = useMatch('/predictions')
  const usesFilmShell = Boolean(
    past || live || manual || login || signup || forgotPassword || resetPassword || predictions
  )

  return (
    <AuthProvider>
      <div className={usesFilmShell ? 'page page--film' : 'page'}>
        <Navbar />

        <main>
          <Routes>
            <Route element={<FilmRoom />}>
              <Route index element={null} />
              <Route path="live-predictions" element={null} />
              <Route path="manual-input" element={null} />
            </Route>
            <Route path="/edition" element={<Landing />} />
            <Route path="/predictor" element={<MatchupPredictor />} />
            <Route path="/standings" element={<Standings />} />
            <Route path="/about" element={<About />} />

            <Route element={<AccountLayout />}>
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
            </Route>

            <Route path="/predictions" element={<Predictions />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <Footer variant={usesFilmShell ? 'film' : 'default'} />
      </div>
    </AuthProvider>
  )
}

export default App
