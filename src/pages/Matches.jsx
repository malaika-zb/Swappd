import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

export default function Matches() {
  const [matches, setMatches] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function loadMatches() {
      setLoading(true)
      setError('')

      const { data, error: rpcError } = await supabase.rpc('get_matches')

      if (cancelled) return

      if (rpcError) {
        setError(rpcError.message)
        setMatches([])
      } else {
        setMatches(data ?? [])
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
