import { Navigate, Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Login from './pages/Login'
import Signup from './pages/Signup'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import AuthProvider from './components/AuthProvider'
import { AccountLayout } from './components/AccountLayout'
import Predictions from './pages/Predictions'
import FilmRoom from './pages/FilmRoom'

import './App.css'
import './auth.css'

function App() {
  return (
    <AuthProvider>
      <div className="page page--film">
        <Navbar />

        <main>
          <Routes>
            <Route element={<FilmRoom />}>
              <Route index element={null} />
              <Route path="live-predictions" element={null} />
              <Route path="manual-input" element={null} />
            </Route>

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

        <Footer />
      </div>
    </AuthProvider>
  )
}

export default App
