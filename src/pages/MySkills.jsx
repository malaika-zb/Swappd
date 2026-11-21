import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

const emptyAdd = {
  skill_id: '',
  type: 'offer',
  level: '',
  description: '',
}

export default function MySkills() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [userSkills, setUserSkills] = useState([])
  const [skills, setSkills] = useState([])
  const [form, setForm] = useState(emptyAdd)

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

    const [skillsRes, userSkillsRes] = await Promise.all([
      supabase.from('skills').select('*').order('name'),
      supabase
        .from('user_skills')
        .select('*, skills(name, category)')
        .eq('user_id', user.id),
    ])

    if (skillsRes.error) {
      setError(skillsRes.error.message)
      setLoading(false)
      return
    }

    if (userSkillsRes.error) {
      setError(userSkillsRes.error.message)
      setUserSkills([])
      setLoading(false)
      return
    }

    setSkills(skillsRes.data ?? [])
    setUserSkills(userSkillsRes.data ?? [])
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [])

  async function handleAdd(e) {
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

    const { error: insertError } = await supabase.from('user_skills').insert({
      user_id: user.id,
      skill_id: form.skill_id,
      type: form.type,
      level: form.level || null,
      description: form.description || null,
    })

    if (insertError) {
      setError(insertError.message)
      setSaving(false)
      return
    }

    setForm(emptyAdd)
    setSuccess('Skill added.')
    setSaving(false)
    await loadData()
  }

  async function handleDelete(id) {
    setError('')
    setSuccess('')

    const { error: deleteError } = await supabase
      .from('user_skills')
      .delete()
      .eq('id', id)

    if (deleteError) {
      setError(deleteError.message)
      return
    }

    setSuccess('Skill removed.')
    await loadData()
  }

  const offers = userSkills.filter((row) => row.type === 'offer')
  const wants = userSkills.filter((row) => row.type === 'want')

  function renderSkillList(rows, emptyText) {
    if (rows.length === 0) {
      return <p className="empty">{emptyText}</p>
    }

    return (
      <ul className="item-list">
        {rows.map((row) => (
          <li key={row.id} className="item-card">
            <div className="item-main">
              <strong>{row.skills?.name ?? 'Unknown skill'}</strong>
              <div className="item-meta">
                {row.skills?.category && <span>{row.skills.category}</span>}
                {row.level && <span>Level: {row.level}</span>}
              </div>
              {row.description && <p>{row.description}</p>}
            </div>
            <button
              type="button"
              className="danger-btn"
              onClick={() => handleDelete(row.id)}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="page">
      <h1>my skills 🧩</h1>
      <p className="page-sub">what you bring to the table + what you’re tryna learn.</p>

      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}

      {loading ? (
        <p>loading your skills…</p>
      ) : (
        <>
          <section className="section">
            <h2>i offer 💪</h2>
            {renderSkillList(offers, 'nothing here yet. you’re good at something, bestie.')}
          </section>

          <section className="section">
            <h2>i want 👀</h2>
            {renderSkillList(wants, 'no wishlist yet. what do you wanna learn?')}
          </section>

          <section className="section">
            <h2>add a skill ✨</h2>
            {skills.length === 0 ? (
              <p className="empty">the skills catalog is empty rn.</p>
            ) : (
              <form className="stack-form" onSubmit={handleAdd}>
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
                        {skill.category ? ` (${skill.category})` : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Type
                  <select
                    value={form.type}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, type: e.target.value }))
                    }
                  >
                    <option value="offer">I offer</option>
                    <option value="want">I want</option>
                  </select>
                </label>
                <label>
                  Level
                  <input
                    value={form.level}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, level: e.target.value }))
                    }
                    placeholder="e.g. beginner, intermediate, expert"
                  />
                </label>
                <label>
                  Description
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                  />
                </label>
                <button type="submit" disabled={saving}>
                  {saving ? 'Adding…' : 'Add skill'}
                </button>
              </form>
            )}
          </section>
        </>
      )}
    </div>
  )
}
