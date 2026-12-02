import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../libs/supabase'

export default function ForgotPassword() {
    const [email, setEmail] = useState('')
    const [error, setError] = useState('')
    const [message, setMessage] = useState('')
    const [loading, setLoading] = useState(false)

    async function handleForgotPassword(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        setError('')
        setMessage('')
        setLoading(true)

        try {
            const { error } = await supabase.auth.resetPasswordForEmail(
                email,
                {
                    redirectTo: `${window.location.origin}/reset-password`
                }
            )

            if (error) {
                setError(error.message)    
                console.log(error.code)
                console.log(error.message)
                return
            }

            setMessage(
                'If an account exists, you will receive a password reset email.'
            )
        } catch {
            setError('Unable to request a password reset.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="auth-page">
            <div className="auth-card">

                <h1>Forgot password</h1>

                <p className="auth-description">
                    Enter your email address and we'll send you a
                    link to reset your password.
                </p>

                <form className="auth-form" onSubmit={handleForgotPassword}>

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

                    {error && (
                        <p className="auth-error" role="alert">
                            {error}
                        </p>
                    )}

                    {message && (
                        <p className="auth-success" role="status">
                            {message}
                        </p>
                    )}

                    <button
                        className="auth-button"
                        type="submit"
                        disabled={loading}
                    >
                        {loading ? 'Sending...' : 'Send reset link'}
                    </button>

                </form>

                <p className="auth-footer">
                    <Link to="/login">Back to login</Link>
                </p>

            </div>
        </div>
    )
}
