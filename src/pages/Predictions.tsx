import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export default function Predictions() {
    const { user, loading } = useAuth()

    if (loading) {
        return <p>Loading...</p>
    }

    if (!user) {
        return <Navigate to="/login" replace />
    }

    return (
        <section className="predictor-page">
            <h1>Saved predictions</h1>

            <p>Account: {user.email}</p>

            <p>Your saved predictions will appear here.</p>
        </section>
    )
}