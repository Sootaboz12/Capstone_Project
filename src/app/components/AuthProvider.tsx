import { useState, useEffect } from 'react'
import type { ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isRecoverySession, supabase } from '../lib/supabase'
import { AuthContext } from '../lib/useAuth'

export default function AuthProvider({
    children
}: {
    children: ReactNode
}) {
    const [session, setSession] = useState<Session | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const { data: { subscription } } =
            supabase.auth.onAuthStateChange((event, session) => {
                const isRecovery = event === 'PASSWORD_RECOVERY' || isRecoverySession(session)
                setSession(isRecovery ? null : session)
                setLoading(false)
            })

        return () => subscription.unsubscribe()
    }, [])

    return (
        <AuthContext.Provider
            value={{
                session,
                user: session?.user ?? null,
                loading
            }}
        >
            {children}
        </AuthContext.Provider>
    )
}