import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../libs/supabase'

export default function Login() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    const navigate = useNavigate()

    async function handleLogin(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        setError('')
        setLoading(true)

        try {
            const { error } = await supabase.auth.signInWithPassword({
                email,
                password
            })

            if (error) {
                setError(error.message)
                return
            }

            navigate('/')
        } catch {
            setError('Unable to log in. Please try again.')
        } finally {
            setLoading(false)
        }
    }

return (
    <div className="auth-page">
        <div className="auth-card">

            <h1>Log in</h1>

            <p className="auth-description">
                Welcome back to The Spread.
            </p>

            <form className="auth-form" onSubmit={handleLogin}>

                <div className="auth-field">
                    <label htmlFor="email">Email</label>
                    <input
                        id="email"
                        type="email"
                        placeholder="Enter your email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        required
                    />
                </div>

                <div className="auth-field">
                    <label htmlFor="password">Password</label>
                    <input
                        id="password"
                        type="password"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                        required
                    />
                </div>

                <div className="auth-forgot">
                    <Link to="/forgot-password">
                        Forgot password?
                    </Link>
                </div>

                {error && (
                    <p className="auth-error" role="alert">
                        {error}
                    </p>
                )}

                <button
                    className="auth-button"
                    type="submit"
                    disabled={loading}
                >
                    {loading ? 'Logging in...' : 'Log in'}
                </button>

            </form>

            <p className="auth-footer">
                Don't have an account? 
                {' '}
                <Link to="/signup">Sign up</Link>
            </p>

        </div>
    </div>
)
}