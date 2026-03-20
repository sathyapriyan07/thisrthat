# RankFlix

Personalized movie & series ranking platform powered by pairwise comparisons (This vs That) and ELO ratings.

## Tech stack

- Frontend: React (Vite) + TypeScript + Tailwind CSS + Framer Motion
- Backend: Supabase (Auth + Postgres + Realtime-ready)
- Data: TMDB API

## Quick start (local)

1. Install deps
   - `npm install`

2. Create a Supabase project and apply the schema
   - Open Supabase Dashboard → **SQL Editor**
   - Run `supabase/schema.sql`

3. Configure Supabase Auth providers
   - Email/password: enabled by default
   - Google:
     - Supabase Dashboard → **Authentication → Providers → Google**
     - Add the authorized redirect URL(s):
       - Local dev: `http://localhost:5173`
       - Production: your Vercel URL

4. Create env file
   - Copy `.env.example` → `.env`
   - Fill in:
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_ANON_KEY`
     - TMDB (choose one):
       - Direct (simple): `VITE_TMDB_API_KEY`
       - Recommended proxy: set `VITE_TMDB_VIA_SUPABASE=1` and deploy `supabase/functions/tmdb`

5. Start the app
   - `npm run dev`

## How ranking works

- Every vote updates ELO for the chosen category scope.
- Default rating: `1000`
- K-factor:
  - Personal rankings: `32` until you have 30 votes in that category scope, then `16`
  - Global rankings: `16`

## Deploy

- Frontend: Vercel
  - Build: `npm run build`
  - Output: `dist/`
  - Env vars: same as `.env`
- Backend: Supabase

## TMDB proxy (recommended)

Some environments block browser-to-TMDB requests (or you may want to avoid exposing the TMDB key in the client).

- Deploy Edge Function: `supabase/functions/tmdb`
- Set Supabase secrets (one of):
  - `TMDB_API_KEY` (TMDB v3 API key)
  - `TMDB_BEARER_TOKEN` (TMDB v4 read token)
- Keep `.env` with `VITE_TMDB_VIA_SUPABASE=1`

## Project structure

- `src/components` UI building blocks
- `src/pages` route pages
- `src/hooks` reusable hooks
- `src/lib` small utilities (ELO, streak, constants)
- `src/services` Supabase + TMDB integrations
- `src/types` shared types
- `supabase/schema.sql` database schema + RPC functions
# thisrthat
