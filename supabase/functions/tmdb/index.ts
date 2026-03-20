// Supabase Edge Function: TMDB proxy
// - Set secret `TMDB_API_KEY` (v3) OR `TMDB_BEARER_TOKEN` (v4 read token)
// - Invoke from client via `supabase.functions.invoke('tmdb', { body: { path, params } })`

const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
}

function json(body: unknown, init?: ResponseInit) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...corsHeaders,
      ...(init?.headers ?? {}),
    },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, { status: 405 })

  let payload: { path?: unknown; params?: unknown }
  try {
    payload = await req.json()
  } catch {
    return json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const path = typeof payload.path === 'string' ? payload.path : null
  if (!path || !path.startsWith('/') || path.includes('..')) {
    return json({ error: 'Invalid path' }, { status: 400 })
  }

  const params = (payload.params && typeof payload.params === 'object' ? payload.params : {}) as Record<
    string,
    string | number | boolean | null | undefined
  >

  const bearer = Deno.env.get('TMDB_BEARER_TOKEN')
  const apiKey = Deno.env.get('TMDB_API_KEY')
  if (!bearer && !apiKey) {
    return json({ error: 'Missing TMDB secret (TMDB_API_KEY or TMDB_BEARER_TOKEN)' }, { status: 500 })
  }

  const url = new URL(`https://api.themoviedb.org/3${path}`)
  if (apiKey) url.searchParams.set('api_key', apiKey)
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue
    url.searchParams.set(key, String(value))
  }

  const upstream = await fetch(url, {
    headers: bearer ? { authorization: `Bearer ${bearer}` } : undefined,
  })

  const text = await upstream.text()
  return new Response(text, {
    status: upstream.status,
    headers: {
      ...corsHeaders,
      'content-type': upstream.headers.get('content-type') ?? 'application/json; charset=utf-8',
      'cache-control': upstream.headers.get('cache-control') ?? 'public, max-age=120',
    },
  })
})

