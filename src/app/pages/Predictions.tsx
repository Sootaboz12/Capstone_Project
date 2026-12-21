import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/useAuth'
import { exportPredictions } from '../lib/exportPredictions'
import './Predictions.css'
import { apiFetch } from '../lib/api'


export type Prediction = {
    id: number
    user_id: string
    game_state: Record<string, number | boolean>
    play_predictions: Record<string, number>
    prediction_type: 'manual' | 'live'
    home_team: string | null
    away_team: string | null
    game_id: string | null
    created_at: string
}


const featureLabels: Record<string, string> = {
    game_seconds_remaining: 'Game time remaining',
    half_seconds_remaining: 'Half time remaining',
    down: 'Down',
    ydstogo: 'Yards to go',
    yardline_100: 'Field position',
    score_differential: 'Score differential',
    posteam_timeouts_remaining: 'Offensive timeouts',
    defteam_timeouts_remaining: 'Defensive timeouts',
    posteam_is_home: 'Possession',
    posteam_spread: 'Possession team spread',
    goal_to_go: 'Goal to go'
}


function formatDown(down: number) {
    const names = ['1st', '2nd', '3rd', '4th']

    return names[down - 1] ?? String(down)
}


function formatGameState(
    feature: string,
    value: number | boolean
): string {

    switch (feature) {

        case 'game_seconds_remaining':
        case 'half_seconds_remaining': {
            const seconds = Math.floor(Number(value))
            const minutes = Math.floor(seconds / 60)
            const remaining = seconds % 60

            return `${minutes}:${String(remaining).padStart(2, '0')}`
        }

        case 'down':
            return formatDown(Number(value))

        case 'ydstogo':
            return `${value} ${value === 1 ? 'yard' : 'yards'}`

        case 'yardline_100': {
            const yardline = Number(value)

            if (yardline === 50) {
                return 'Midfield'
            }

            if (yardline === 0) {
                return "Opponent's goal line"
            }

            if (yardline === 100) {
                return 'Own goal line'
            }

            if (yardline > 50) {
                return `Own ${100 - yardline}-yard line`
            }

            return `Opponent's ${yardline}-yard line`
        }

        case 'posteam_is_home':
            return value ? 'Home team' : 'Away team'

        case 'score_differential':
            return `${Number(value) > 0 ? '+' : ''}${value} points`

        case 'posteam_spread': {
            const spread = Number(value)
            if (spread === 0) return 'Even (PK)'
            return spread > 0
                ? `Favored by ${spread}`
                : `Underdog by ${Math.abs(spread)}`
        }

        case 'goal_to_go':
            return value ? 'Yes' : 'No'

        default:
            return String(value)
    }
}


function getPredictionTitle(prediction: Prediction): string {

    if (prediction.prediction_type === 'live') {

        if (prediction.home_team && prediction.away_team) {
            return `${prediction.away_team} @ ${prediction.home_team}`
        }

        return 'Live prediction'
    }

    const { down, ydstogo, yardline_100 } = prediction.game_state

    if (typeof down !== 'number' || typeof ydstogo !== 'number') {
        return 'Manual prediction'
    }

    const distance = typeof yardline_100 === 'number' && ydstogo >= yardline_100
        ? 'Goal'
        : String(ydstogo)

    return `Manual prediction — ${formatDown(down)} & ${distance}`
}


export default function Predictions() {

    const { user, session, loading } = useAuth()

    const [predictions, setPredictions] = useState<Prediction[]>([])
    const [fetching, setFetching] = useState(true)
    const [error, setError] = useState('')

    const [deleting, setDeleting] = useState(false)
    const [deleteError, setDeleteError] = useState('')

    const [sortOrder, setSortOrder] = useState('newest')
    const [currentPage, setCurrentPage] = useState(1)

    const [predictionsPerPage, setPredictionsPerPage] = useState(10)
    const [fetchAttempt, setFetchAttempt] = useState(0)
    const loadedKeyRef = useRef<string | null>(null)
    const accessToken = session?.access_token
    const userId = user?.id


    // Retrieve saved predictions

    useEffect(() => {

        if (!accessToken || !userId) return

        const loadKey = `${userId}:${fetchAttempt}`
        if (loadedKeyRef.current === loadKey) return

        const controller = new AbortController()

        async function fetchPredictions() {

            setFetching(true)
            setError('')

            try {
                const response = await apiFetch('/api/predictions', {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${accessToken}`
                    },
                    signal: controller.signal
                })

                if (!response.ok) {
                    throw new Error('Unable to retrieve predictions')
                }

                const data: Prediction[] = await response.json()

                if (!controller.signal.aborted) {
                    loadedKeyRef.current = loadKey
                    setPredictions(data)
                }

            } catch {
                if (!controller.signal.aborted) {
                    setError('Failed to load predictions.')
                }
            } finally {
                if (!controller.signal.aborted) {
                    setFetching(false)
                }
            }
        }

        fetchPredictions()

        return () => controller.abort()

    }, [accessToken, userId, fetchAttempt])


    // Sort predictions

    const sortedPredictions = [...predictions].sort((a, b) => {

        const difference =
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime()

        const order = difference || b.id - a.id

        return sortOrder === 'newest' ? order : -order
    })


    // Pagination

    const totalPages = Math.max(
        1,
        Math.ceil(sortedPredictions.length / predictionsPerPage)
    )

    const activePage = Math.min(currentPage, totalPages)

    const startIndex = (activePage - 1) * predictionsPerPage
    const endIndex = startIndex + predictionsPerPage

    const displayedPredictions = sortedPredictions.slice(
        startIndex,
        endIndex
    )


    // Delete an individual prediction

    async function deletePrediction(predictionId: number) {

        if (!accessToken || deleting || fetching) return

        if (!window.confirm('Delete this prediction?')) return

        setDeleting(true)
        setDeleteError('')

        try {
            const response = await apiFetch(
                `/api/predictions/${predictionId}`,
                {
                    method: 'DELETE',
                    headers: {
                        Authorization: `Bearer ${accessToken}`
                    }
                }
            )

            if (!response.ok) {
                throw new Error('Unable to delete prediction')
            }

            setPredictions(previous =>
                previous.filter(p => p.id !== predictionId)
            )

            const remainingPages = Math.max(
                1,
                Math.ceil(
                    (predictions.length - 1) / predictionsPerPage
                )
            )

            setCurrentPage(Math.min(activePage, remainingPages))

        } catch {
            setDeleteError('Failed to delete prediction.')
        } finally {
            setDeleting(false)
        }
    }


    // Clear all saved predictions

    async function clearPredictions() {

        if (!accessToken || deleting || fetching) return

        if (!window.confirm(
            'Delete all saved predictions? This cannot be undone.'
        )) return

        setDeleting(true)
        setDeleteError('')

        try {
            const response = await apiFetch('/api/predictions', {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${accessToken}`
                }
            })

            if (!response.ok) {
                throw new Error('Unable to clear predictions')
            }

            setPredictions([])
            setCurrentPage(1)

        } catch {
            setDeleteError('Failed to clear predictions.')
        } finally {
            setDeleting(false)
        }
    }


    // Authentication guard

    if (loading) {
        return (
            <section className="predictions-page">
                <p className="predictions-status" role="status">Loading predictions…</p>
            </section>
        )
    }

    if (!user || !accessToken) {
        return <Navigate to="/login" replace />
    }


    // Render saved predictions page

    return (
        <section className="predictions-page">

            <header className="predictions-header">

                <div>
                    <h1>Saved predictions</h1>
                    <p>{user.email}</p>
                </div>

                {!fetching && !error && (
                    <p className="predictions-count">
                        {predictions.length} saved {predictions.length === 1 ? 'prediction' : 'predictions'}
                    </p>
                )}

            </header>


            {/* Sorting and export */}

            <div className="predictions-toolbar">

                <select
                    className="prediction-sort"
                    aria-label="Sort predictions"
                    value={sortOrder}
                    onChange={event => {
                        setSortOrder(event.target.value)
                        setCurrentPage(1)
                    }}
                >
                    <option value="newest">
                        Most recent first
                    </option>

                    <option value="oldest">
                        Oldest first
                    </option>

                </select>

                <button
                    className="export-predictions-btn"
                    onClick={() => exportPredictions(sortedPredictions)}
                    disabled={
                        fetching ||
                        deleting ||
                        Boolean(error) ||
                        predictions.length === 0
                    }
                >
                    Export CSV
                </button>

            </div>


            {/* Loading and error messages */}

            {fetching && (
                <p className="predictions-status" role="status">Loading predictions…</p>
            )}

            {error && (
                <div className="predictions-status prediction-error film-library__actions" role="alert">
                    <span>{error}</span>
                    <button
                        type="button"
                        className="film-control"
                        onClick={() => setFetchAttempt((attempt) => attempt + 1)}
                    >
                        Retry
                    </button>
                </div>
            )}

            {deleteError && (
                <p className="predictions-status prediction-error" role="alert">{deleteError}</p>
            )}

            {!fetching && !error && predictions.length === 0 && (
                <div className="predictions-status predictions-empty">
                    <h2>No saved predictions</h2>
                    <p>Your future predictions will appear here.</p>
                </div>
            )}


            {/* Prediction cards */}

            <div className="predictions-list">

                {!fetching && !error &&
                    displayedPredictions.map(prediction => (

                    <article
                        className="prediction-card"
                        key={prediction.id}
                    >

                        <div className="prediction-card-header">

                            <div>

                                <span className="film-kicker">
                                    {prediction.prediction_type === 'live'
                                        ? 'Live game'
                                        : 'Manual input'}
                                </span>

                                <h2>
                                    {getPredictionTitle(prediction)}
                                </h2>

                                <p className="prediction-date">
                                    {new Date(
                                        prediction.created_at
                                    ).toLocaleString()}
                                </p>

                            </div>

                            <button
                                className="prediction-danger-btn"
                                onClick={() =>
                                    deletePrediction(prediction.id)
                                }
                                disabled={deleting}
                            >
                                Delete
                            </button>

                        </div>


                        {/* Model output */}

                        <div className="prediction-results">

                            <h3>
                                Possession team win probability
                            </h3>

                            {Object.entries(
                                prediction.play_predictions
                            ).map(([play, probability]) => (

                                <div
                                    className="probability-row"
                                    key={play}
                                >

                                    <span className="probability-label">
                                        {play.replaceAll('_', ' ')}
                                    </span>

                                    <div className="probability-track" aria-hidden="true">

                                        <div
                                            className={
                                                probability === Math.max(
                                                    ...Object.values(
                                                        prediction.play_predictions
                                                    )
                                                )
                                                    ? 'probability-fill best'
                                                    : 'probability-fill'
                                            }
                                            style={{
                                                width: `${probability * 100}%`
                                            }}
                                        />

                                    </div>

                                    <span className="probability-value">
                                        {(probability * 100).toFixed(2)}%
                                    </span>

                                </div>

                            ))}

                        </div>


                        {/* Expandable game-state features */}

                        <details className="prediction-details">

                            <summary>View game state</summary>

                            <div className="game-state-grid">

                                {Object.entries(
                                    prediction.game_state
                                ).map(([feature, value]) => (

                                    <div
                                        className="game-state-item"
                                        key={feature}
                                    >

                                        <span className="game-state-label">
                                            {featureLabels[feature] ??
                                                feature.replaceAll('_', ' ')}
                                        </span>

                                        <span className="game-state-value">
                                            {formatGameState(feature, value)}
                                        </span>

                                    </div>

                                ))}

                            </div>

                        </details>

                    </article>

                ))}

            </div>


            {/* Pagination controls */}

            {!fetching && !error && predictions.length > 0 && (

                <div className="predictions-pagination">

                    <p className="pagination-info">

                        Showing {startIndex + 1}–
                        {Math.min(endIndex, predictions.length)}
                        {' '}of {predictions.length} predictions

                    </p>

                    <div className="pagination-controls">

                        <button
                            className="film-control"
                            onClick={() =>
                                setCurrentPage(activePage - 1)
                            }
                            disabled={activePage === 1 || deleting}
                        >
                            Previous
                        </button>

                        <span>
                            Page {activePage} of {totalPages}
                        </span>

                        <button
                            className="film-control"
                            onClick={() =>
                                setCurrentPage(activePage + 1)
                            }
                            disabled={activePage >= totalPages || deleting}
                        >
                            Next
                        </button>

                    </div>
                    {/* Predictions per page dropdown */}

                    <div className="page-size-control">

                        <label htmlFor="page-size">
                            Predictions per page:
                        </label>

                        <select
                            id="page-size"
                            value={predictionsPerPage}
                            onChange={event => {
                                setPredictionsPerPage(Number(event.target.value))
                                setCurrentPage(1)
                            }}
                        >
                            <option value={5}>5</option>
                            <option value={10}>10</option>
                            <option value={20}>20</option>
                        </select>

                    </div>
                </div>

            )}


            {/* Clear prediction history */}

            {!fetching && !error && predictions.length > 0 && (

                <div className="predictions-footer">

                    <div>

                        <h2>Clear prediction history</h2>

                        <p>
                            Permanently remove all your saved predictions.
                        </p>

                    </div>

                    <button
                        className="prediction-danger-btn"
                        onClick={clearPredictions}
                        disabled={deleting}
                    >
                        Clear all
                    </button>

                </div>

            )}

        </section>
    )
}
