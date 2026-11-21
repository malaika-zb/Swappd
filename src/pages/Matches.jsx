import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

const LIMIT_MESSAGE =
  "You've used all your requests this month. They reset on the 1st. You can still accept and reply to requests you receive."

export default function Matches() {
  const [matches, setMatches] = useState([])
  const [plan, setPlan] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function loadMatches() {
      setLoading(true)
      setError('')

      const [matchRes, planRes] = await Promise.all([
        supabase.rpc('get_matches'),
        supabase.rpc('get_my_plan'),
      ])

      if (cancelled) return

      if (planRes.error) {
        setPlan(null)
        setError(planRes.error.message)
      } else {
        setPlan(planRes.data?.[0] ?? null)
      }

      if (matchRes.error) {
        setError(matchRes.error.message)
        setMatches([])
      } else {
        setMatches(matchRes.data ?? [])
      }
      setLoading(false)
    }

    loadMatches()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="page">
      <h1>your swap squad 🧩</h1>
      <p className="page-sub">people whose skills fit yours like puzzle pieces.</p>

      {plan && (
        <p className="usage-line">
          {plan.requests_used} of {plan.requests_limit} requests used this month
        </p>
      )}
      {plan?.requests_limit != null &&
        plan.requests_used >= plan.requests_limit && (
          <p className="limit-note">{LIMIT_MESSAGE}</p>
        )}

      {loading && <p>finding your people…</p>}
      {error && <p className="error">{error}</p>}

      {!loading && !error && matches.length === 0 && (
        <p className="empty">nobody here yet. add some offer + want skills and watch the magic.</p>
      )}

      {!loading && matches.length > 0 && (
        <ul className="match-list">
          {matches.map((match, index) => (
            <li key={match.user_id ?? match.id ?? index} className="match-item">
              <div className="match-header">
                <strong>{match.full_name || 'Unnamed user'}</strong>
                <span className="badges">
                  {match.is_verified && <span className="badge">Verified</span>}
                  {match.is_mutual && <span className="badge mutual">two-way</span>}
                </span>
              </div>
              <div className="match-meta">
                Rating: {match.avg_rating ?? '—'} ({match.rating_count ?? 0} reviews)
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
