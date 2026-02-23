import { useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { authAPI } from '../lib/api'
import { Avatar, CitySelector } from '../components/shared'
import toast from 'react-hot-toast'

const CITIES = ['Ahmedabad', 'Bangalore', 'Delhi', 'Pune']

export default function Profile() {
  const { user, updateUser } = useAuth()
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    startup_name: user?.startup_name || '',
    bio: user?.bio || '',
    city: user?.city || 'Ahmedabad',
    trl_stage: user?.trl_stage || 3,
    technology_focus: user?.technology_focus?.join(', ') || '',
  })
  const [saving, setSaving] = useState(false)

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        full_name: form.full_name,
        startup_name: form.startup_name,
        bio: form.bio,
        trl_stage: parseInt(form.trl_stage),
        technology_focus: form.technology_focus.split(',').map(t => t.trim()).filter(Boolean),
      }
      const res = await authAPI.updateMe(payload)
      updateUser(res.data)
      toast.success('Profile updated!')
    } catch {
      toast.error('Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ maxWidth: 600 }}>
      {/* Header */}
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 24 }}>
        <Avatar initials={user?.avatar_initials} color={user?.avatar_color} size="lg" />
        <div>
          <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 20, fontWeight: 700 }}>{user?.full_name}</div>
          <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{user?.email}</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <span style={{ fontSize: 10, padding: '2px 10px', borderRadius: 20, background: 'rgba(110,231,183,0.1)', color: 'var(--accent)', border: '1px solid rgba(110,231,183,0.2)' }}>
              {user?.role === 'entrepreneur' ? 'Founder' : user?.role === 'org_admin' ? 'Org Admin' : 'Admin'}
            </span>
            <span style={{ fontSize: 10, padding: '2px 10px', borderRadius: 20, background: 'var(--surface2)', color: 'var(--muted)', border: '1px solid var(--border)' }}>
              TRL {user?.trl_stage}
            </span>
            <span style={{ fontSize: 10, padding: '2px 10px', borderRadius: 20, background: 'var(--surface2)', color: 'var(--muted)', border: '1px solid var(--border)' }}>
              📍 {user?.city}
            </span>
          </div>
        </div>
      </div>

      {/* Edit Form */}
      <div className="card">
        <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Edit Profile</div>
        <form onSubmit={handleSave}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-input" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Startup Name</label>
              <input className="form-input" placeholder="e.g. PhotoCatalyst.io" value={form.startup_name} onChange={e => setForm({ ...form, startup_name: e.target.value })} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Bio</label>
            <textarea className="form-textarea" placeholder="Brief description of your work and technology..." value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">City</label>
              <select className="form-select" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })}>
                {CITIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">TRL Stage (1-9)</label>
              <select className="form-select" value={form.trl_stage} onChange={e => setForm({ ...form, trl_stage: e.target.value })}>
                {[1,2,3,4,5,6,7,8,9].map(n => <option key={n} value={n}>TRL {n} — {['Basic research','Technology concept','Proof of concept','Lab validation','Component validation','Tech demonstration','System prototype','Pre-commercial','Full deployment'][n-1]}</option>)}
              </select>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Technology Focus (comma-separated)</label>
            <input className="form-input" placeholder="e.g. Photocatalysis, CO2 Reduction, Materials Science" value={form.technology_focus} onChange={e => setForm({ ...form, technology_focus: e.target.value })} />
          </div>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>

      {/* Account Info */}
      <div className="card" style={{ marginTop: 16 }}>
        <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 15, fontWeight: 700, marginBottom: 16 }}>Account</div>
        <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>Email (cannot be changed)</div>
        <div style={{ fontSize: 13, marginBottom: 16 }}>{user?.email}</div>
        <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>Role</div>
        <div style={{ fontSize: 13, textTransform: 'capitalize' }}>{user?.role?.replace('_', ' ')}</div>
      </div>
    </div>
  )
}
