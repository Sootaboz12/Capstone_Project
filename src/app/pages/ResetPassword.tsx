import { useState, useEffect } from 'react'
import type { SubmitEvent } from 'react'
import { Link } from 'react-router-dom'
import { AccountConfirmation } from '../components/AccountLayout'
import {
    clearInitialRecoveryPending,
    isInitialRecoveryPending,
    isRecoverySession,
    recoveryUserId,
    setRecoveryUserId,
    supabase,
} from '../lib/supabase'

export default function ResetPassword() {
    
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [error, setError] = useState('')
    const [updated, setUpdated] = useState(false)
    const [loading, setLoading] = useState(false)
    const [ready, setReady] = useState(false)
    const [checking, setChecking] = useState(true)

    useEffect(() => {
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
        const searchParams = new URLSearchParams(window.location.search)
        const hasErrorParam = hashParams.has('error') || searchParams.has('error')
        const expectingRecovery = !hasErrorParam && (
            hashParams.get('type') === 'recovery' ||
            searchParams.has('code') ||
            isInitialRecoveryPending()
        )
        let fallbackTimer: number | undefined

        const { data: { subscription } } =
            supabase.auth.onAuthStateChange((event, session) => {
                if (event === 'PASSWORD_RECOVERY' && session) {
                    setRecoveryUserId(session.user.id)
                }

                const validRecovery = Boolean(
                    session && (
                        event === 'PASSWORD_RECOVERY' ||
                        isRecoverySession(session)
                    )
                )

                if (validRecovery) {
                    if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
                    clearInitialRecoveryPending()
                    setReady(true)
                    setChecking(false)
                    return
                }

                if (event === 'INITIAL_SESSION' && expectingRecovery) {
                    fallbackTimer = window.setTimeout(() => {
                        clearInitialRecoveryPending()
                        setReady(false)
                        setChecking(false)
                    }, 4000)
                    return
                }

                if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
                clearInitialRecoveryPending()
                setReady(false)
                setChecking(false)
            })

        return () => {
            if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
            subscription.unsubscribe()
        }
    }, [])

    async function handleResetPassword(e: SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        setError('')

        if (!ready || !recoveryUserId) {
            setError('Invalid recovery session.')
            return
        }

        if (password !== confirmPassword) {
            setError('Passwords do not match.')
            return
        }

        setLoading(true)

        try {
            const { error } = await supabase.auth.updateUser({
                password
            })

            if (error) {
                setError(error.message)
                return
            }

            try {
                await supabase.auth.signOut({ scope: 'local' })
            } catch {
                // Password update already succeeded; ignore local sign-out failure.
            } finally {
                setRecoveryUserId(null)
            }

            setUpdated(true)
        } catch {
            setError('Unable to update password.')
        } finally {
            setLoading(false)
        }
    }

    if (updated) {
        return (
            <AccountConfirmation
                title="Password updated"
                description="You can now log in with your new password."
            />
        )
    }

    if (checking) {
        return (
            <div className="auth-card">
                <h1>Set a new password</h1>
                <p className="auth-description" role="status">Verifying recovery session...</p>
            </div>
        )
    }

    if (!ready && !loading) {
        return (
            <div className="auth-card">
                <h1>Set a new password</h1>
                <p className="auth-error" role="alert">Invalid or expired password reset link.</p>
                <p className="auth-footer">
                    <Link to="/forgot-password">Request another link</Link>
                </p>
            </div>
        )
    }

    return (
        <>
            <div className="auth-card auth-card--reset">

                <h1>Set a new password</h1>

                <p className="auth-description">
                    Choose a new password for your account.
                </p>

                <form
                    className="auth-form"
                    onSubmit={handleResetPassword}
                >
                    <div className="auth-field">
                        <label htmlFor="password">
                            New password
                        </label>

                        <input
                            id="password"
                            type="password"
                            placeholder="Enter a new password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete="new-password"
                            minLength={8}
                            required
                        />
                    </div>

                    <div className="auth-field">
                        <label htmlFor="confirmPassword">
                            Confirm new password
                        </label>

                        <input
                            id="confirmPassword"
                            type="password"
                            placeholder="Re-enter your new password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            autoComplete="new-password"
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
                        disabled={loading || !ready}
                    >
                        {loading ? 'Updating...' : 'Update password'}
                    </button>
                </form>

            </div>
            <Link className="auth-back auth-back--login" to="/login">
                <span aria-hidden="true">‹</span> Back to log in
            </Link>
        </>
    )
}
