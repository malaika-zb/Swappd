import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'

const emptyForm = {
  skill_id: '',
  title: '',
  description: '',
  portfolio_url: '',
}

export default function Listings() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [userId, setUserId] = useState(null)
  const [listings, setListings] = useState([])
  const [skills, setSkills] = useState([])
  const [search, setSearch] = useState('')
  const [skillFilter, setSkillFilter] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)

  async function loadData() {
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

    const [listingsRes, skillsRes] = await Promise.all([
      supabase
        .from('listings')
        .select('*, profiles(username, full_name, avg_rating)')
        .eq('is_active', true)
        .order('created_at', { ascending: false }),
      supabase.from('skills').select('*').order('name'),
    ])

    if (listingsRes.error) {
      setError(listingsRes.error.message)
      setListings([])
      setLoading(false)
      return
    }

    if (skillsRes.error) {
      setError(skillsRes.error.message)
      setLoading(false)
      return
    }

    setListings(listingsRes.data ?? [])
    setSkills(skillsRes.data ?? [])
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [])

  const filteredBrowse = useMemo(() => {
    const q = search.trim().toLowerCase()
    return listings.filter((listing) => {
      const matchesTitle = !q || (listing.title ?? '').toLowerCase().includes(q)
      const matchesSkill = !skillFilter || listing.skill_id === skillFilter
      return matchesTitle && matchesSkill
    })
  }, [listings, search, skillFilter])

  const myListings = useMemo(
    () => listings.filter((listing) => listing.user_id === userId),
    [listings, userId],
  )

  function startEdit(listing) {
    setEditingId(listing.id)
    setForm({
      skill_id: listing.skill_id ?? '',
      title: listing.title ?? '',
      description: listing.description ?? '',
      portfolio_url: listing.portfolio_url ?? '',
    })
    setSuccess('')
    setError('')
  }

  function resetForm() {
    setEditingId(null)
    setForm(emptyForm)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError) {
      setError(userError.message)
      setSaving(false)
      return
    }

    const payload = {
      skill_id: form.skill_id,
      title: form.title,
      description: form.description,
      portfolio_url: form.portfolio_url || null,
    }

    if (editingId) {
      const { error: updateError } = await supabase
        .from('listings')
        .update(payload)
        .eq('id', editingId)
        .eq('user_id', user.id)

      if (updateError) {
        setError(updateError.message)
        setSaving(false)
        return
      }

      setSuccess('Listing updated.')
    } else {
      const { error: insertError } = await supabase.from('listings').insert({
        ...payload,
        user_id: user.id,
      })

      if (insertError) {
        setError(insertError.message)
        setSaving(false)
        return
      }

      setSuccess('Listing created.')
    }

    resetForm()
    setSaving(false)
    await loadData()
  }

  async function handleDelete(id) {
    setError('')
    setSuccess('')

    const { error: deleteError } = await supabase
      .from('listings')
      .delete()
      .eq('id', id)

    if (deleteError) {
      setError(deleteError.message)
      return
    }

    if (editingId === id) resetForm()
    setSuccess('Listing deleted.')
    await loadData()
  }

  function skillName(skillId) {
    return skills.find((s) => s.id === skillId)?.name ?? 'Unknown skill'
  }

  return (
    <div className="page">
      <h1>listings 🛍️</h1>
      <p className="page-sub">window-shop skills and drop your own.</p>

      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}

      {loading ? (
        <p>loading listings…</p>
      ) : (
        <>
          <section className="section">
            <h2>browse 🔍</h2>
            <div className="filters">
              <input
                type="search"
                placeholder="Search by title"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                value={skillFilter}
                onChange={(e) => setSkillFilter(e.target.value)}
              >
                <option value="">All skills</option>
                {skills.map((skill) => (
                  <option key={skill.id} value={skill.id}>
                    {skill.name}
                  </option>
                ))}
              </select>
            </div>

            {filteredBrowse.length === 0 ? (
              <p className="empty">nothing matches those filters. try something else?</p>
            ) : (
              <ul className="item-list">
                {filteredBrowse.map((listing) => (
                  <li key={listing.id} className="item-card">
                    <div className="item-main">
                      <strong>{listing.title}</strong>
                      <div className="item-meta">
                        <span>{skillName(listing.skill_id)}</span>
                        <span>
                          {listing.profiles?.full_name ||
                            listing.profiles?.username ||
                            'Unknown user'}
                        </span>
                        <span>
                          Rating: {listing.profiles?.avg_rating ?? '—'}
                        </span>
                      </div>
                      {listing.description && <p>{listing.description}</p>}
                      {listing.portfolio_url && (
                        <a
                          href={listing.portfolio_url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Portfolio
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="section">
            <h2>my listings 📌</h2>
            {myListings.length === 0 ? (
              <p className="empty">you haven’t posted anything yet. flex a little.</p>
            ) : (
              <ul className="item-list">
                {myListings.map((listing) => (
                  <li key={listing.id} className="item-card">
                    <div className="item-main">
                      <strong>{listing.title}</strong>
                      <div className="item-meta">
                        <span>{skillName(listing.skill_id)}</span>
                      </div>
                      {listing.description && <p>{listing.description}</p>}
                    </div>
                    <div className="row-actions">
                      <button type="button" onClick={() => startEdit(listing)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="danger-btn"
                        onClick={() => handleDelete(listing.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="section">
            <h2>{editingId ? 'edit listing ✏️' : 'drop a listing ✨'}</h2>
            <form className="stack-form" onSubmit={handleSubmit}>
              <label>
                Skill
                <select
                  value={form.skill_id}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, skill_id: e.target.value }))
                  }
                  required
                >
                  <option value="">Select a skill</option>
                  {skills.map((skill) => (
                    <option key={skill.id} value={skill.id}>
                      {skill.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Title
                <input
                  value={form.title}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  required
                />
              </label>
              <label>
                Description
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  required
                />
              </label>
              <label>
                Portfolio URL
                <input
                  type="url"
                  value={form.portfolio_url}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      portfolio_url: e.target.value,
                    }))
                  }
                  placeholder="https://"
                />
              </label>
              <div className="row-actions">
                <button type="submit" disabled={saving}>
                  {saving
                    ? 'Saving…'
                    : editingId
                      ? 'Update listing'
                      : 'Create listing'}
                </button>
                {editingId && (
                  <button type="button" className="secondary-btn" onClick={resetForm}>
                    Cancel edit
                  </button>
                )}
              </div>
            </form>
          </section>
        </>
      )}
    </div>
  )
}
