export function FullscreenLoader({ label }: { label: string }) {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="glass w-full max-w-sm rounded-3xl p-6 text-center">
        <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-white/80" />
        <div className="text-sm text-white/80">{label}</div>
      </div>
    </div>
  )
}

