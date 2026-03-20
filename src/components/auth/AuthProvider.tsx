import React from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabaseClient'
import type { Profile } from '../../types/supabase'

type AuthState = {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
}

const AuthContext = React.createContext<AuthState | null>(null)

async function fetchProfile(userId: string) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single()
  if (error) return null
  return data as Profile
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AuthState>({
    session: null,
    user: null,
    profile: null,
    loading: true,
  })

  React.useEffect(() => {
    let alive = true

    async function boot() {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      const user = session?.user ?? null
      const profile = user ? await fetchProfile(user.id) : null

      if (!alive) return
      setState({ session: session ?? null, user, profile, loading: false })
    }

    void boot()

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const user = session?.user ?? null
      const profile = user ? await fetchProfile(user.id) : null
      setState({ session: session ?? null, user, profile, loading: false })
    })

    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [])

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = React.useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

