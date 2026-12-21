
const API_URL = import.meta.env.DEV
    ? '/api'
    : import.meta.env.VITE_API_URL?.replace(/\/+$/, '')

export function apiFetch(path: string, options?: RequestInit) {

    const endpoint = path.replace(/^\/api(?=\/|$)/, '')

    return fetch(`${API_URL}${endpoint}`, options)
}