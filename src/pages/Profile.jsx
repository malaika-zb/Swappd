import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

const emptyForm = {
  username: '',
  full_name: '',
  bio: '',
  city: '',
  avatar_url: '',
}

export default function Profile() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [profile, setProfile] = useState(null)
  const [form, setForm] = useState(emptyForm)

  useEffect(() => {
    let cancelled = false

    async function loadProfile() {
      setLoading(true)
      setError('')

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (cancelled) return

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

      const { data, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()

      if (cancelled) return

      if (profileError) {
        setError(profileError.message)
        setProfile(null)
      } else {
        setProfile(data)
        setForm({
          username: data.username ?? '',
          full_name: data.full_name ?? '',
          bio: data.bio ?? '',
          city: data.city ?? '',
          avatar_url: data.avatar_url ?? '',
        })
      }

      setLoading(false)
    }

    loadProfile()
    return () => {
      cancelled = true
    }
  }, [])

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSave(e) {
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
      username: form.username,
      full_name: form.full_name,
      bio: form.bio,
      city: form.city,
      avatar_url: form.avatar_url,
    }

    const { data, error: updateError } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', user.id)
      .select('*')
      .single()

    if (updateError) {
      setError(updateError.message)
    } else {
      setProfile(data)
      setSuccess('Profile saved.')
    }

    setSaving(false)
  }

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    setError('')
    setSuccess('')

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError) {
      setError(userError.message)
      setUploading(false)
      return
    }

    const path = `${user.id}/photo.jpg`

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(path, file, { upsert: true, contentType: file.type })

    if (uploadError) {
      setError(uploadError.message)
      setUploading(false)
      return
    }

    const { data: publicData } = supabase.storage.from('avatars').getPublicUrl(path)
    const publicUrl = `${publicData.publicUrl}?t=${Date.now()}`

    const { data, error: updateError } = await supabase
      .from('profiles')
      .update({ avatar_url: publicUrl })
      .eq('id', user.id)
      .select('*')
      .single()

    if (updateError) {
      setError(updateError.message)
    } else {
      setProfile(data)
      setForm((prev) => ({ ...prev, avatar_url: publicUrl }))
      setSuccess('Avatar uploaded.')
    }

    setUploading(false)
    e.target.value = ''
  }

  if (loading) {
    return (
      <div className="page">
        <h1>your profile 😎</h1>
        <p>loading your profile…</p>
      </div>
    )
  }

  if (!profile && error) {
    return (
      <div className="page">
        <h1>your profile 😎</h1>
        <p className="error">{error}</p>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="page">
        <h1>your profile 😎</h1>
        <p className="empty">no profile found for this account.</p>
      </div>
    )
  }

  return (
    <div className="page">
      <h1>your profile 😎</h1>
      <p className="page-sub">this is how other swappers see you. make it cute.</p>

      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}

      <div className="stats-row">
        <div className="stat">
          <span className="stat-label">Rating</span>
          <strong>
            {profile.avg_rating ?? '—'} ({profile.rating_count ?? 0})
          </strong>
        </div>
        <div className="stat">
          <span className="stat-label">Verified</span>
          <strong>{profile.is_verified ? 'Yes' : 'No'}</strong>
        </div>
        <div className="stat">
          <span className="stat-label">Membership</span>
          <strong>{profile.membership_status ?? '—'}</strong>
        </div>
        <div className="stat">
          <span className="stat-label">Trial ends</span>
          <strong>
            {profile.trial_ends_at
              ? new Date(profile.trial_ends_at).toLocaleString()
              : '—'}
          </strong>
        </div>
      </div>

      <div className="avatar-block">
        {form.avatar_url ? (
          <img src={form.avatar_url} alt="Avatar" className="avatar-preview" />
        ) : (
          <div className="avatar-preview placeholder">No avatar</div>
        )}
        <label className="file-label">
          {uploading ? 'Uploading…' : 'Upload avatar'}
          <input
            type="file"
            accept="image/*"
            onChange={handleAvatarUpload}
            disabled={uploading}
            hidden
          />
        </label>
      </div>

      <form className="stack-form" onSubmit={handleSave}>
        <label>
          Username
          <input
            value={form.username}
            onChange={(e) => updateField('username', e.target.value)}
          />
        </label>
        <label>
          Full name
          <input
            value={form.full_name}
            onChange={(e) => updateField('full_name', e.target.value)}
          />
        </label>
        <label>
          Bio
          <textarea
            rows={4}
            value={form.bio}
            onChange={(e) => updateField('bio', e.target.value)}
          />
        </label>
        <label>
          City
          <input
            value={form.city}
            onChange={(e) => updateField('city', e.target.value)}
          />
        </label>
        <label>
          Avatar URL
          <input
            value={form.avatar_url}
            onChange={(e) => updateField('avatar_url', e.target.value)}
          />
        </label>
        <button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save profile'}
        </button>
      </form>
    </div>
  )
}
