import { Routes, Route } from 'react-router-dom'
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
import Predictions from '../pages/Predictions'
import LiveGamePredictions from '../pages/LiveGamePredictions'

import './App.css'
import './auth.css'

function App() {
  return (
    <AuthProvider>
      <div className="page">
        <Navbar />

        <main>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/predictor" element={<MatchupPredictor />} />
            <Route path="/live-predictions" element={<LiveGamePredictions />} />
            <Route path="/standings" element={<Standings />} />
            <Route path="/about" element={<About />} />

            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            <Route path="/predictions" element={<Predictions />} />

            <Route path="*" element={<Landing />} />
          </Routes>
        </main>

        <Footer />
      </div>
    </AuthProvider>
  )
}

export default App