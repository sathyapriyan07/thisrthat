import React from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../components/auth/AuthProvider'

export function AuthPage() {
  const { user } = useAuth()
  const [mode, setMode] = React.useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  if (user) return <Navigate to="/" replace />

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (mode === 'signup') {
        const { error: signUpError } = await supabase.auth.signUp({ email, password })
        if (signUpError) throw signUpError
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
        if (signInError) throw signInError
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setBusy(false)
    }
  }

  async function signInWithGoogle() {
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/` },
    })
    if (error) setError(error.message)
    setBusy(false)
  }

  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="glass w-full max-w-md rounded-3xl p-8">
        <h1 className="text-2xl font-semibold">Welcome to RankFlix</h1>
        <p className="mt-2 text-sm text-white/70">Rank movies & series by instinct. This vs That.</p>

        <div className="mt-6 flex gap-2 rounded-full bg-white/5 p-1">
          <button
            type="button"
            onClick={() => setMode('signin')}
            className={[
              'w-1/2 rounded-full px-4 py-2 text-sm transition',
              mode === 'signin' ? 'bg-white/10 text-white' : 'text-white/70 hover:text-white',
            ].join(' ')}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={[
              'w-1/2 rounded-full px-4 py-2 text-sm transition',
              mode === 'signup' ? 'bg-white/10 text-white' : 'text-white/70 hover:text-white',
            ].join(' ')}
          >
            Sign up
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-6 space-y-3">
          <label className="block">
            <div className="mb-1 text-xs text-white/60">Email</div>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              required
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none focus:border-white/20"
              placeholder="you@example.com"
              autoComplete="email"
            />
          </label>
          <label className="block">
            <div className="mb-1 text-xs text-white/60">Password</div>
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              required
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none focus:border-white/20"
              placeholder="••••••••"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            />
          </label>

          {error ? <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-sm">{error}</div> : null}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-black disabled:opacity-60"
          >
            {mode === 'signup' ? 'Create account' : 'Sign in'}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void signInWithGoogle()}
            className="w-full rounded-2xl bg-white/10 px-4 py-3 text-sm text-white hover:bg-white/15 disabled:opacity-60"
          >
            Continue with Google
          </button>
        </form>

        <p className="mt-5 text-xs text-white/60">
          Tip: For Google login, add your local URL to Supabase Auth redirect URLs.
        </p>
      </div>
    </div>
  )
}

