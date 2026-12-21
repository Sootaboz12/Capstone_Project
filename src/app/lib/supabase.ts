import { createClient } from '@supabase/supabase-js'
import type { Session } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY


export const supabase = createClient(
    supabaseUrl,
    supabaseKey
)

const RECOVERY_STORAGE_KEY = 'nextplay:recovery-user-id'

function readStoredRecoveryUserId(): string | null {
    try {
        return window.sessionStorage.getItem(RECOVERY_STORAGE_KEY)
    } catch {
        return null
    }
}

function writeStoredRecoveryUserId(userId: string | null) {
    try {
        if (userId) {
            window.sessionStorage.setItem(RECOVERY_STORAGE_KEY, userId)
        } else {
            window.sessionStorage.removeItem(RECOVERY_STORAGE_KEY)
        }
    } catch {
        // Ignore storage restrictions (e.g. private browsing modes).
    }
}

export let recoveryUserId: string | null = readStoredRecoveryUserId()

export function setRecoveryUserId(userId: string | null) {
    recoveryUserId = userId
    writeStoredRecoveryUserId(userId)
}

export function isRecoverySession(session: Session | null): boolean {
    return Boolean(session && recoveryUserId && session.user.id === recoveryUserId)
}

supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
        setRecoveryUserId(session?.user.id ?? null)
    }
    else if (
        !session ||
        session.user.id !== recoveryUserId ||
        event === 'SIGNED_OUT'
    ) {
        setRecoveryUserId(null)
    }
})