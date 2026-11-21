import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import Logo from '../components/Logo'
import PuzzleTile from '../components/PuzzleTile'
import { Ball, Character, Lollipops } from '../components/Props'

export default function Login() {
  const [searchParams] = useSearchParams()
  const [mode, setMode] = useState(
    searchParams.get('mode') === 'signup' ? 'signup' : 'login',
  )
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)

    try {
      if (mode === 'signup') {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName },
          },
        })
        if (signUpError) {
          setError(signUpError.message)
          return
        }
        setMessage('check your inbox to confirm your account ✉️ (or just log in if confirmation is off)')
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (signInError) {
          setError(signInError.message)
        }
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-art" aria-hidden="true">
        <PuzzleTile color="var(--peri)" knobs={['right-out']}>
          <Character emoji="🧑🏽‍🎤" label="" />
        </PuzzleTile>
        <PuzzleTile color="var(--lilac)">
          <Ball />
        </PuzzleTile>
        <PuzzleTile color="var(--sky)" knobs={['right-out']}>
          <Lollipops />
        </PuzzleTile>
        <PuzzleTile color="var(--pink)" knobs={['top-out']}>
          <Character emoji="😎" label="" />
        </PuzzleTile>
      </div>

      <div className="auth-panel">
        <Logo />
        <form className="auth-form" onSubmit={handleSubmit}>
          <h1>{mode === 'login' ? 'welcome back ✌️' : 'join the swap 🧩'}</h1>
          <p className="auth-sub">
            {mode === 'login'
              ? 'log in and see who’s ready to swap.'
              : 'make an account in like 30 seconds. no cap.'}
          </p>

          {mode === 'signup' && (
            <label>
              full name
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                autoComplete="name"
                placeholder="what do we call u?"
              />
            </label>
          )}

          <label>
            email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="you@uni.edu"
            />
          </label>

          <label>
            password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="6+ characters"
            />
          </label>

          {error && <p className="error">{error}</p>}
          {message && <p className="success">{message}</p>}

          <button type="submit" className="btn-lg" disabled={loading}>
            {loading ? 'hold up…' : mode === 'login' ? 'log in →' : 'create account →'}
          </button>

          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setMode(mode === 'login' ? 'signup' : 'login')
              setError('')
              setMessage('')
            }}
          >
            {mode === 'login'
              ? 'new here? make an account'
              : 'already swapping? log in'}
          </button>
        </form>
      </div>
    </div>
  )
}
