import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY


export const supabase = createClient(
    supabaseUrl,
    supabaseKey
)

export let recoveryUserId: string | null = null

supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
        recoveryUserId = session?.user.id ?? null
    }
    else if 
    (
        !session ||
        session.user.id !== recoveryUserId ||
        event === 'USER_UPDATED'
    ) 
    
    {
        recoveryUserId = null
    }
})