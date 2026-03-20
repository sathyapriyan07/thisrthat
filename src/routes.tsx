import { createBrowserRouter } from 'react-router-dom'
import { RequireAuth } from './components/auth/RequireAuth'
import { AppShell } from './components/layout/AppShell'
import { AuthPage } from './pages/AuthPage'
import { GamePage } from './pages/GamePage'
import { RankingsPage } from './pages/RankingsPage'
import { StatsPage } from './pages/StatsPage'
import { NotFoundPage } from './pages/NotFoundPage'

export const router = createBrowserRouter([
  { path: '/auth', element: <AuthPage /> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <GamePage /> },
      { path: 'rankings', element: <RankingsPage /> },
      { path: 'stats', element: <StatsPage /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])

