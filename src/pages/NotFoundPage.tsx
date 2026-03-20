import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="glass w-full max-w-md rounded-3xl p-8">
        <h1 className="text-xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-white/70">This URL doesn’t exist in RankFlix.</p>
        <Link to="/" className="mt-6 inline-flex rounded-full bg-white/10 px-4 py-2 text-sm hover:bg-white/15">
          Back to Play
        </Link>
      </div>
    </div>
  )
}

