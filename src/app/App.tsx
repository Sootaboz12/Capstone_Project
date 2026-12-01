import { Outlet, Routes, Route } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import Landing from '../pages/Landing'
import MatchupPredictor from '../pages/Matchuppredictor'
import About from '../pages/About'
import Standings from '../pages/Standings'
import './App.css'

function SiteLayout({ isReplay = false }: { isReplay?: boolean }) {
  return (
    <div className={isReplay ? 'page page--brief' : 'page'}>
      <Navbar isReplay={isReplay} />
      <main><Outlet /></main>
      <Footer isReplay={isReplay} />
    </div>
  )
}

function App() {
  return (
    <Routes>
      <Route element={<SiteLayout isReplay />}>
        <Route path="/" element={<Landing />} />
        <Route path="*" element={<Landing />} />
      </Route>
      <Route element={<SiteLayout />}>
        <Route path="/predictor" element={<MatchupPredictor />} />
        <Route path="/standings" element={<Standings />} />
        <Route path="/about" element={<About />} />
      </Route>
    </Routes>
  )
}

export default App
