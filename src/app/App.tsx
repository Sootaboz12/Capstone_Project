import { useState } from 'react'
import { Outlet, Routes, Route } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import Landing from '../pages/Landing'
import MatchupEdition from '../pages/MatchupEdition'
import MatchupPredictor from '../pages/Matchuppredictor'
import About from '../pages/About'
import Standings from '../pages/Standings'
import Login from '../pages/Login'
import Signup from '../pages/Signup'
import ForgotPassword from '../pages/ForgotPassword'
import ResetPassword from '../pages/ResetPassword'
import AuthProvider from '../components/AuthProvider'
import Predictions from '../pages/Predictions'
import { briefLayouts, type BriefLayout, type BriefMode } from '../data/sundayBrief'

import './App.css'
import './auth.css'

function SiteLayout() {
  return (
    <div className="page">
      <Navbar />
      <main><Outlet /></main>
      <Footer />
    </div>
  )
}

function BriefLayout() {
  const [layout, setLayout] = useState<BriefLayout>('original')
  const [mode, setMode] = useState<BriefMode>('past')
  return (
    <div className="page page--brief" data-brief-layout={layout}>
      <Navbar isReplay briefControls={(
        <nav className="brief-modes" aria-label="Forecast mode">
          <button type="button" aria-pressed={mode === 'past'} onClick={() => setMode('past')}>Past games</button>
          <button type="button" aria-pressed={mode === 'live'} onClick={() => setMode('live')}>Live</button>
          <button type="button" aria-pressed={mode === 'manual'} onClick={() => setMode('manual')}>Manual input</button>
        </nav>
      )} />
      <main><Outlet context={{ layout, mode }} /></main>
      <Footer isReplay />
      <div className="brief-layout-tools" role="group" aria-label="Preview layout">
        {(Object.keys(briefLayouts) as BriefLayout[]).map((id) => (
          <button key={id} type="button" aria-pressed={layout === id} onClick={() => setLayout(id)}>
            {briefLayouts[id]}
          </button>
        ))}
      </div>
    </div>
  )
}

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<BriefLayout />}>
          <Route path="/" element={<Landing />} />
          <Route path="*" element={<Landing />} />
        </Route>
        <Route element={<SiteLayout />}>
          <Route path="/edition" element={<MatchupEdition />} />
          <Route path="/predictor" element={<MatchupPredictor />} />
          <Route path="/standings" element={<Standings />} />
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/predictions" element={<Predictions />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}

export default App
