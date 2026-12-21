
const API_URL = import.meta.env.DEV
    ? '/api'
    : (import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') || '')

export function apiFetch(path: string, options?: RequestInit) {

    const trimmed = path.replace(/^\/api(?=\/|$)/, '')
    const endpoint = trimmed.startsWith('/') ? trimmed : `/${trimmed}`

    return fetch(`${API_URL}${endpoint}`, options)
}