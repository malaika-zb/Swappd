import { useEffect, useState } from 'react'
import {
  BrowserRouter,
  NavLink,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom'
import { supabase } from './supabaseClient'
import Logo from './components/Logo'
import Home from './pages/Home'
import Login from './pages/Login'
import Profile from './pages/Profile'
import MySkills from './pages/MySkills'
import Listings from './pages/Listings'
import Matches from './pages/Matches'
import Exchanges from './pages/Exchanges'
import './App.css'

const NAV = [
  { to: '/matches', label: 'squad', emoji: '🧩' },
  { to: '/listings', label: 'listings', emoji: '🛍️' },
  { to: '/exchanges', label: 'swaps', emoji: '🔁' },
  { to: '/my-skills', label: 'my skills', emoji: '✍️' },
  { to: '/profile', label: 'profile', emoji: '😎' },
]

function AppShell({ session, onLogout, logoutError, children }) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <Logo to="/matches" />
        <nav className="app-nav">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to}>
              <span aria-hidden="true">{item.emoji}</span> {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="header-actions">
          <span className="user-email">{session.user.email}</span>
          <button type="button" className="btn-small" onClick={onLogout}>
            log out
          </button>
        </div>
      </header>

      {logoutError && <p className="error banner-error">{logoutError}</p>}

      <main className="app-main">{children}</main>
    </div>
  )
}

function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [logoutError, setLogoutError] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        console.error(error.message)
      }
      setSession(data.session)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  async function handleLogout() {
    setLogoutError('')
    const { error } = await supabase.auth.signOut()
    if (error) {
      setLogoutError(error.message)
    }
  }

  if (loading) {
    return (
      <div className="loading-screen">
        <span className="loading-puzzle" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        loading the vibes…
      </div>
    )
  }

  function protect(page) {
    if (!session) return <Navigate to="/login" replace />
    return (
      <AppShell session={session} onLogout={handleLogout} logoutError={logoutError}>
        {page}
      </AppShell>
    )
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home session={session} />} />
        <Route
          path="/login"
          element={session ? <Navigate to="/matches" replace /> : <Login />}
        />
        <Route path="/matches" element={protect(<Matches />)} />
        <Route path="/profile" element={protect(<Profile />)} />
        <Route path="/my-skills" element={protect(<MySkills />)} />
        <Route path="/listings" element={protect(<Listings />)} />
        <Route path="/exchanges" element={protect(<Exchanges />)} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
