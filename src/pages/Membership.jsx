import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

const METHOD_LABELS = {
  easypaisa: 'Easypaisa',
  jazzcash: 'JazzCash',
  sadapay: 'SadaPay',
  bank_transfer: 'Bank transfer',
}

function methodLabel(method) {
  return METHOD_LABELS[method] ?? method
}

function statusLabel(status) {
  if (status === 'pending') return 'under review (up to 24h)'
  return status
}

export default function Membership() {
  const [plan, setPlan] = useState(null)
  const [price, setPrice] = useState(499)
  const [methods, setMethods] = useState([])
  const [history, setHistory] = useState([])
  const [method, setMethod] = useState('')
  const [txn, setTxn] = useState('')
  const [sender, setSender] = useState('')
  const [file, setFile] = useState(null)
  const [fileKey, setFileKey] = useState(0)
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function load() {
    const [p, pl, m, h] = await Promise.all([
      supabase.rpc('get_my_plan'),
      supabase.from('plans').select('*').eq('code', 'monthly').single(),
      supabase.from('payment_methods').select('*').order('id'),
      supabase.from('payments').select('*').order('created_at', { ascending: false }),
    ])
    const err = p.error || pl.error || m.error || h.error
    if (err) setError(err.message)
    else setError('')
    setPlan(p.data?.[0] ?? null)
    if (pl.data) setPrice(pl.data.price_pkr)
    setMethods(m.data ?? [])
    setHistory(h.data ?? [])
    if (m.data?.length) {
      setMethod((current) => current || m.data[0].method)
    }
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  async function submit(e) {
    e.preventDefault()
    setError('')
    setSuccess('')
    setBusy(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('Not logged in')

      let path = null
      if (file) {
        const ext = file.name.split('.').pop()
        path = `${user.id}/${Date.now()}.${ext}`
        const { error: upErr } = await supabase.storage
          .from('payment-proofs')
          .upload(path, file)
        if (upErr) throw upErr
      }

      const { error: rpcErr } = await supabase.rpc('submit_payment', {
        p_method: method,
        p_txn: txn,
        p_sender: sender,
        p_screenshot: path,
      })
      if (rpcErr) throw rpcErr

      setSuccess('Payment submitted. We will review it within 24 hours.')
      setTxn('')
      setSender('')
      setFile(null)
      setFileKey((key) => key + 1)
      load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function copyNumber(number) {
    await navigator.clipboard.writeText(number)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  if (loading) {
    return (
      <div className="page">
        <h1>membership ⭐</h1>
        <p>loading your plan…</p>
      </div>
    )
  }

  const selected = methods.find((row) => row.method === method)
  const isMember = plan?.plan === 'membership'
  const hasPending = history.some((row) => row.status === 'pending')

  return (
    <div className="page">
      <h1>membership ⭐</h1>
      <p className="page-sub">
        free gets you 2 swap requests a month. membership is unlimited.
      </p>

      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}

      <section className="plan-card">
        <span className={`plan-pill ${isMember ? 'member' : 'free'}`}>
          {isMember ? 'Member' : 'Free'}
        </span>
        <h2>{isMember ? "you're a member" : "you're on the free plan"}</h2>
        {isMember ? (
          <p>
            Active until{' '}
            {plan.expires_at
              ? new Date(plan.expires_at).toLocaleDateString()
              : '—'}
          </p>
        ) : (
          <p>
            <strong>
              {plan?.requests_used ?? 0} of {plan?.requests_limit ?? 2}
            </strong>{' '}
            requests used this month
          </p>
        )}
      </section>

      <section className="section">
        <h2>
          {isMember ? 'renew' : 'upgrade'}: PKR {price}
          <span className="price-unit">/month</span>
        </h2>

        {hasPending && (
          <p className="pending-note">
            you already have a payment under review. we’ll look at it within 24
            hours — one pending payment at a time.
          </p>
        )}

        <form className="stack-form pay-form" onSubmit={submit}>
          <label>
            Pay with
            <select
              value={method}
              onChange={(e) => {
                setMethod(e.target.value)
                setCopied(false)
              }}
              disabled={hasPending || methods.length === 0}
            >
              {methods.map((row) => (
                <option key={row.method} value={row.method}>
                  {methodLabel(row.method)}
                </option>
              ))}
            </select>
          </label>

          {selected && (
            <div className="pay-to">
              <p className="pay-to-lead">Send PKR {price} to</p>
              <p>
                <span>Account title</span>
                {selected.account_title}
              </p>
              <p>
                <span>Number</span>
                <strong className="account-number">{selected.account_number}</strong>
                <button
                  type="button"
                  className="btn-small btn-ghost"
                  onClick={() => copyNumber(selected.account_number)}
                >
                  {copied ? 'copied' : 'copy'}
                </button>
              </p>
              {selected.bank_name && (
                <p>
                  <span>Bank</span>
                  {selected.bank_name}
                </p>
              )}
              {selected.iban && (
                <p>
                  <span>IBAN</span>
                  {selected.iban}
                </p>
              )}
              {selected.instructions && (
                <p className="pay-instructions">{selected.instructions}</p>
              )}
            </div>
          )}

          <label>
            Transaction ID
            <input
              required
              minLength={6}
              placeholder="e.g. TEST123456"
              value={txn}
              onChange={(e) => setTxn(e.target.value)}
              disabled={hasPending}
            />
          </label>
          <label>
            Your sending account number
            <input
              placeholder="optional"
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              disabled={hasPending}
            />
          </label>
          <label>
            Screenshot
            <input
              key={fileKey}
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              disabled={hasPending}
            />
          </label>
          <button disabled={busy || hasPending || !method}>
            {busy ? 'submitting…' : 'submit payment'}
          </button>
        </form>
      </section>

      <section className="section">
        <h2>payment history</h2>
        {history.length === 0 ? (
          <p className="empty">no payments yet.</p>
        ) : (
          <ul className="item-list">
            {history.map((row) => (
              <li key={row.id} className="item-card pay-row">
                <div className="item-main">
                  <strong>
                    {methodLabel(row.method)} · PKR {row.amount}
                  </strong>
                  <p className="item-meta">
                    <span>{row.transaction_id}</span>
                    <span>
                      {row.created_at
                        ? new Date(row.created_at).toLocaleString()
                        : ''}
                    </span>
                  </p>
                </div>
                <span className={`status-badge status-${row.status}`}>
                  {statusLabel(row.status)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
