import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'

const LIMIT_MESSAGE =
  "You've used all your requests this month. They reset on the 1st. You can still accept and reply to requests you receive."

const STATUS_CLASS = {
  pending: 'status-pending',
  countered: 'status-countered',
  accepted: 'status-accepted',
  declined: 'status-declined',
  completed: 'status-completed',
  cancelled: 'status-cancelled',
}

const emptyRequest = {
  p_receiver: '',
  p_offered_listing: '',
  p_requested_listing: '',
  p_terms: '',
}

export default function Exchanges() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [userId, setUserId] = useState(null)
  const [exchanges, setExchanges] = useState([])
  const [listings, setListings] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [messages, setMessages] = useState([])
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [messageText, setMessageText] = useState('')
  const [counterTerms, setCounterTerms] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [myRating, setMyRating] = useState(null)
  const [ratingForm, setRatingForm] = useState({ score: '5', comment: '' })
  const [newRequest, setNewRequest] = useState(emptyRequest)
  const [plan, setPlan] = useState(null)

  const selected = useMemo(
    () => exchanges.find((row) => row.id === selectedId) ?? null,
    [exchanges, selectedId],
  )

  const loadExchanges = useCallback(async () => {
    setLoading(true)
    setError('')

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError) {
      setError(userError.message)
      setLoading(false)
      return
    }

    if (!user) {
      setError('Not signed in.')
      setLoading(false)
      return
    }

    setUserId(user.id)

    const [exchangesRes, listingsRes, planRes] = await Promise.all([
      supabase
        .from('exchange_requests')
        .select(
          '*, sender:profiles!sender_id(full_name), receiver:profiles!receiver_id(full_name)',
        )
        .order('updated_at', { ascending: false }),
      supabase
        .from('listings')
        .select('id, title, user_id, is_active')
        .eq('is_active', true)
        .order('title'),
      supabase.rpc('get_my_plan'),
    ])

    if (planRes.error) {
      setPlan(null)
      setError(planRes.error.message)
    } else {
      setPlan(planRes.data?.[0] ?? null)
    }

    if (exchangesRes.error) {
      setError(exchangesRes.error.message)
      setExchanges([])
      setLoading(false)
      return
    }

    if (listingsRes.error) {
      setError(listingsRes.error.message)
      setLoading(false)
      return
    }

    const rows = exchangesRes.data ?? []
    setExchanges(rows)
    setListings(listingsRes.data ?? [])

    if (rows.length > 0) {
      setSelectedId((prev) =>
        prev && rows.some((row) => row.id === prev) ? prev : rows[0].id,
      )
    } else {
      setSelectedId(null)
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    loadExchanges()
  }, [loadExchanges])

  const loadMessagesAndRating = useCallback(async (exchangeId) => {
    if (!exchangeId) {
      setMessages([])
      setMyRating(null)
      return
    }

    setMessagesLoading(true)
    setError('')

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError) {
      setError(userError.message)
      setMessagesLoading(false)
      return
    }

    const [messagesRes, ratingRes] = await Promise.all([
      supabase
        .from('messages')
        .select('*')
        .eq('exchange_id', exchangeId)
        .order('created_at', { ascending: true }),
      supabase
        .from('ratings')
        .select('*')
        .eq('exchange_id', exchangeId)
        .eq('rater_id', user.id)
        .maybeSingle(),
    ])

    if (messagesRes.error) {
      setError(messagesRes.error.message)
      setMessages([])
    } else {
      setMessages(messagesRes.data ?? [])
    }

    if (ratingRes.error) {
      setError(ratingRes.error.message)
      setMyRating(null)
    } else {
      setMyRating(ratingRes.data)
    }

    setMessagesLoading(false)
  }, [])

  useEffect(() => {
    loadMessagesAndRating(selectedId)
  }, [selectedId, loadMessagesAndRating])

  useEffect(() => {
    if (!selectedId) return undefined

    const channel = supabase
      .channel(`messages-exchange-${selectedId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `exchange_id=eq.${selectedId}`,
        },
        (payload) => {
          setMessages((prev) => {
            if (prev.some((msg) => msg.id === payload.new.id)) return prev
            return [...prev, payload.new]
          })
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [selectedId])

  async function runRpc(name, params, successMessage) {
    setActionLoading(true)
    setError('')
    setSuccess('')

    const { error: rpcError } = await supabase.rpc(name, params)

    if (rpcError) {
      setError(rpcError.message)
      setActionLoading(false)
      return false
    }

    setSuccess(successMessage)
    setActionLoading(false)
    await loadExchanges()
    return true
  }

  async function handleAccept() {
    await runRpc('accept_exchange', { p_id: selectedId }, 'Exchange accepted.')
  }

  async function handleCounter() {
    if (!counterTerms.trim()) {
      setError('Enter counter terms first.')
      return
    }
    const ok = await runRpc(
      'counter_exchange',
      { p_id: selectedId, p_terms: counterTerms.trim() },
      'Counter offer sent.',
    )
    if (ok) setCounterTerms('')
  }

  async function handleDecline() {
    await runRpc('decline_exchange', { p_id: selectedId }, 'Exchange declined.')
  }

  async function handleCancel() {
    await runRpc('cancel_exchange', { p_id: selectedId }, 'Exchange cancelled.')
  }

  async function handleConfirmCompletion() {
    await runRpc(
      'confirm_completion',
      { p_id: selectedId },
      'Completion confirmed.',
    )
  }

  async function handleSendMessage(e) {
    e.preventDefault()
    if (!selectedId || !messageText.trim()) return

    setError('')
    setSuccess('')

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError) {
      setError(userError.message)
      return
    }

    const { error: insertError } = await supabase.from('messages').insert({
      exchange_id: selectedId,
      sender_id: user.id,
      body: messageText.trim(),
    })

    if (insertError) {
      setError(insertError.message)
      return
    }

    setMessageText('')
  }

  async function handleSubmitRating(e) {
    e.preventDefault()
    if (!selectedId) return

    setActionLoading(true)
    setError('')
    setSuccess('')

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError) {
      setError(userError.message)
      setActionLoading(false)
      return
    }

    const { data, error: insertError } = await supabase
      .from('ratings')
      .insert({
        exchange_id: selectedId,
        rater_id: user.id,
        score: Number(ratingForm.score),
        comment: ratingForm.comment || null,
      })
      .select('*')
      .single()

    if (insertError) {
      setError(insertError.message)
      setActionLoading(false)
      return
    }

    setMyRating(data)
    setSuccess('Rating submitted.')
    setActionLoading(false)
  }

  async function handleCreateRequest(e) {
    e.preventDefault()
    setActionLoading(true)
    setError('')
    setSuccess('')

    const { error: rpcError } = await supabase.rpc('create_exchange_request', {
      p_receiver: newRequest.p_receiver,
      p_offered_listing: newRequest.p_offered_listing,
      p_requested_listing: newRequest.p_requested_listing,
      p_terms: newRequest.p_terms,
    })

    if (rpcError) {
      setError(rpcError.message)
      setActionLoading(false)
      return
    }

    setNewRequest(emptyRequest)
    setSuccess('Exchange request created.')
    setActionLoading(false)
    await loadExchanges()
  }

  const atLimit =
    plan?.requests_limit != null && plan.requests_used >= plan.requests_limit

  const myListings = listings.filter((listing) => listing.user_id === userId)
  const otherListings = listings.filter((listing) => listing.user_id !== userId)

  const canRespond =
    selected &&
    ['pending', 'countered'].includes(selected.status) &&
    selected.last_edited_by !== userId

  const receiverOptions = useMemo(() => {
    const map = new Map()

    for (const listing of otherListings) {
      if (!map.has(listing.user_id)) {
        map.set(listing.user_id, listing.user_id)
      }
    }

    for (const exchange of exchanges) {
      if (exchange.sender_id && exchange.sender_id !== userId) {
        map.set(
          exchange.sender_id,
          exchange.sender?.full_name
            ? `${exchange.sender.full_name} (${exchange.sender_id.slice(0, 8)}…)`
            : exchange.sender_id,
        )
      }
      if (exchange.receiver_id && exchange.receiver_id !== userId) {
        map.set(
          exchange.receiver_id,
          exchange.receiver?.full_name
            ? `${exchange.receiver.full_name} (${exchange.receiver_id.slice(0, 8)}…)`
            : exchange.receiver_id,
        )
      }
    }

    return [...map.entries()].map(([id, label]) => ({ id, label }))
  }, [otherListings, exchanges, userId])

  return (
    <div className="page">
      <h1>your swaps 🔁</h1>
      <p className="page-sub">negotiate, chat, swap, rate. repeat.</p>

      {plan && (
        <p className="usage-line">
          {plan.requests_used} of {plan.requests_limit} requests used this month
        </p>
      )}

      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}

      {loading ? (
        <p>loading your swaps…</p>
      ) : (
        <>
          <section className="section">
            <h2>all swaps</h2>
            {exchanges.length === 0 ? (
              <p className="empty">no swaps yet. send your first request below 👇</p>
            ) : (
              <ul className="item-list">
                {exchanges.map((exchange) => (
                  <li key={exchange.id}>
                    <button
                      type="button"
                      className={`exchange-select ${
                        exchange.id === selectedId ? 'selected' : ''
                      }`}
                      onClick={() => setSelectedId(exchange.id)}
                    >
                      <span className="exchange-select-main">
                        <strong>
                          {exchange.sender?.full_name || 'Sender'} →{' '}
                          {exchange.receiver?.full_name || 'Receiver'}
                        </strong>
                        <span className="item-meta">
                          Updated{' '}
                          {exchange.updated_at
                            ? new Date(exchange.updated_at).toLocaleString()
                            : '—'}
                        </span>
                      </span>
                      <span
                        className={`status-badge ${STATUS_CLASS[exchange.status] || ''}`}
                      >
                        {exchange.status}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {selected && (
            <section className="section exchange-detail">
              <h2>the deets</h2>
              <div className="item-card">
                <div className="item-main">
                  <div className="match-header">
                    <strong>
                      {selected.sender?.full_name || 'Sender'} →{' '}
                      {selected.receiver?.full_name || 'Receiver'}
                    </strong>
                    <span
                      className={`status-badge ${STATUS_CLASS[selected.status] || ''}`}
                    >
                      {selected.status}
                    </span>
                  </div>
                  <p className="item-meta">
                    Terms: {selected.terms || '—'}
                  </p>
                  <p className="item-meta">
                    Last edited by:{' '}
                    {selected.last_edited_by === userId
                      ? 'you'
                      : selected.last_edited_by || '—'}
                  </p>
                </div>
              </div>

              <div className="row-actions wrap">
                {canRespond && (
                  <>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={handleAccept}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="secondary-btn"
                      disabled={actionLoading}
                      onClick={handleCounter}
                    >
                      Counter
                    </button>
                  </>
                )}
                {['pending', 'countered'].includes(selected.status) && (
                  <>
                    <button
                      type="button"
                      className="danger-btn"
                      disabled={actionLoading}
                      onClick={handleDecline}
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      className="secondary-btn"
                      disabled={actionLoading}
                      onClick={handleCancel}
                    >
                      Cancel
                    </button>
                  </>
                )}
                {selected.status === 'accepted' && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={handleConfirmCompletion}
                  >
                    Confirm completion
                  </button>
                )}
              </div>

              {canRespond && (
                <label className="inline-field">
                  Counter terms
                  <input
                    value={counterTerms}
                    onChange={(e) => setCounterTerms(e.target.value)}
                    placeholder="Propose updated terms"
                  />
                </label>
              )}

              <div className="chat-panel">
                <h3>Chat</h3>
                {messagesLoading ? (
                  <p>loading messages…</p>
                ) : messages.length === 0 ? (
                  <p className="empty">no messages yet. say hi 👋</p>
                ) : (
                  <ul className="chat-list">
                    {messages.map((msg) => (
                      <li
                        key={msg.id}
                        className={`chat-bubble ${
                          msg.sender_id === userId ? 'mine' : 'theirs'
                        }`}
                      >
                        <div>{msg.body}</div>
                        <small>
                          {msg.created_at
                            ? new Date(msg.created_at).toLocaleString()
                            : ''}
                        </small>
                      </li>
                    ))}
                  </ul>
                )}
                <form className="chat-form" onSubmit={handleSendMessage}>
                  <input
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Write a message"
                  />
                  <button type="submit">Send</button>
                </form>
              </div>

              {selected.status === 'completed' && (
                <div className="rating-block">
                  <h3>Rating</h3>
                  {myRating ? (
                    <p>
                      You rated this exchange {myRating.score}/5
                      {myRating.comment ? `: ${myRating.comment}` : ''}
                    </p>
                  ) : (
                    <form className="stack-form" onSubmit={handleSubmitRating}>
                      <label>
                        Score
                        <select
                          value={ratingForm.score}
                          onChange={(e) =>
                            setRatingForm((prev) => ({
                              ...prev,
                              score: e.target.value,
                            }))
                          }
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Comment
                        <textarea
                          rows={3}
                          value={ratingForm.comment}
                          onChange={(e) =>
                            setRatingForm((prev) => ({
                              ...prev,
                              comment: e.target.value,
                            }))
                          }
                        />
                      </label>
                      <button type="submit" disabled={actionLoading}>
                        Submit rating
                      </button>
                    </form>
                  )}
                </div>
              )}
            </section>
          )}

          <section className="section">
            <h2>new swap request 🚀</h2>
            {atLimit && <p className="limit-note">{LIMIT_MESSAGE}</p>}
            {myListings.length === 0 || otherListings.length === 0 ? (
              <p className="empty">
                You need at least one of your listings and one listing from
                another user to create a request.
              </p>
            ) : (
              <form className="stack-form" onSubmit={handleCreateRequest}>
                <label>
                  Receiver user id
                  <select
                    value={newRequest.p_receiver}
                    onChange={(e) =>
                      setNewRequest((prev) => ({
                        ...prev,
                        p_receiver: e.target.value,
                      }))
                    }
                    required
                  >
                    <option value="">Select receiver</option>
                    {receiverOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {typeof opt.label === 'string' && opt.label !== opt.id
                          ? opt.label
                          : opt.id}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Your offered listing
                  <select
                    value={newRequest.p_offered_listing}
                    onChange={(e) =>
                      setNewRequest((prev) => ({
                        ...prev,
                        p_offered_listing: e.target.value,
                      }))
                    }
                    required
                  >
                    <option value="">Select your listing</option>
                    {myListings.map((listing) => (
                      <option key={listing.id} value={listing.id}>
                        {listing.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Requested listing
                  <select
                    value={newRequest.p_requested_listing}
                    onChange={(e) => {
                      const listing = otherListings.find(
                        (row) => row.id === e.target.value,
                      )
                      setNewRequest((prev) => ({
                        ...prev,
                        p_requested_listing: e.target.value,
                        p_receiver: listing?.user_id || prev.p_receiver,
                      }))
                    }}
                    required
                  >
                    <option value="">Select their listing</option>
                    {otherListings.map((listing) => (
                      <option key={listing.id} value={listing.id}>
                        {listing.title} ({listing.user_id.slice(0, 8)}…)
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Terms
                  <textarea
                    rows={3}
                    value={newRequest.p_terms}
                    onChange={(e) =>
                      setNewRequest((prev) => ({
                        ...prev,
                        p_terms: e.target.value,
                      }))
                    }
                    required
                  />
                </label>
                <button type="submit" disabled={actionLoading || atLimit}>
                  {actionLoading ? 'Creating…' : 'Create request'}
                </button>
              </form>
            )}
          </section>
        </>
      )}
    </div>
  )
}
