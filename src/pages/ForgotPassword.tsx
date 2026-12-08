import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link } from 'react-router-dom'
import { AccountConfirmation } from '../components/AccountLayout'
import { supabase } from '../libs/supabase'

export default function ForgotPassword() {
    const [email, setEmail] = useState('')
    const [error, setError] = useState('')
    const [sent, setSent] = useState(false)
    const [loading, setLoading] = useState(false)

    async function handleForgotPassword(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        setError('')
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

            setSent(true)
        } catch {
            setError('Unable to request a password reset.')
        } finally {
            setLoading(false)
        }
    }

    if (sent) {
        return (
            <AccountConfirmation
                title="Check your email"
                description="If there’s an account for that email, you’ll receive a link to reset your password."
                emailSent
            />
        )
    }

    return (
        <>
            <div className="auth-card auth-card--request">
                <h1>Reset your password</h1>
                <p className="auth-description">
                    Enter your email and we’ll send you a reset link.
                </p>

                <form className="auth-form" onSubmit={handleForgotPassword}>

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
                        {loading ? 'Sending...' : 'Send reset link'}
                    </button>

                </form>

            </div>
            <Link className="auth-back auth-back--login" to="/login">
                <span aria-hidden="true">‹</span> Back to log in
            </Link>
        </>
    )
}
