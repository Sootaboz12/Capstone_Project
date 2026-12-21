import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { recoveryUserId, setRecoveryUserId, supabase } from '../lib/supabase'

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
            if (recoveryUserId) {
                await supabase.auth.signOut({ scope: 'local' })
                setRecoveryUserId(null)
            }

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
        <div className="auth-card">
            <h1>Log in</h1>
            <p className="auth-description">Log in to NextPlay NFL.</p>

            <form className="auth-form" onSubmit={handleLogin}>
                <div className="auth-field">
                    <label htmlFor="email">Email</label>
                    <input
                        id="email"
                        type="email"
                        placeholder="you@example.com"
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

                <Link className="auth-forgot" to="/forgot-password">Forgot password?</Link>

                <button className="auth-button" type="submit" disabled={loading}>
                    {loading ? 'Logging in...' : 'Log in'}
                </button>
            </form>

            <p className="auth-footer">
                New here?{' '}<Link to="/signup">Create an account</Link>
            </p>
            {error && <p className="auth-error" role="alert">{error}</p>}
        </div>
    )
}
