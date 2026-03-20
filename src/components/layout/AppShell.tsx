import { Link, NavLink, Outlet } from 'react-router-dom'
import { BarChart3, Film, ListOrdered, LogOut, Sparkles } from 'lucide-react'
import { cn } from '../../lib/cn'
import { supabase } from '../../lib/supabaseClient'
import { useAuth } from '../auth/AuthProvider'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm transition',
    isActive ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white',
  )

export function AppShell() {
  const { profile } = useAuth()

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/30 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-white/10">
              <Film className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-wide">RankFlix</div>
              <div className="text-xs text-white/60">This vs That rankings</div>
            </div>
          </Link>

          <nav className="hidden items-center gap-2 md:flex">
            <NavLink to="/" end className={navLinkClass}>
              <Sparkles className="h-4 w-4" />
              Play
            </NavLink>
            <NavLink to="/rankings" className={navLinkClass}>
              <ListOrdered className="h-4 w-4" />
              Rankings
            </NavLink>
            <NavLink to="/stats" className={navLinkClass}>
              <BarChart3 className="h-4 w-4" />
              Stats
            </NavLink>
          </nav>

          <div className="flex items-center gap-3">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt=""
                className="h-9 w-9 rounded-full border border-white/15 object-cover"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-xs text-white/70">
                {profile?.name?.slice(0, 2).toUpperCase() ?? 'RF'}
              </div>
            )}
            <button
              type="button"
              onClick={() => void supabase.auth.signOut()}
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-sm text-white/80 hover:bg-white/15"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
