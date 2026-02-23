import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import toast from 'react-hot-toast'

const CITIES = ['Ahmedabad', 'Bangalore', 'Delhi', 'Pune']

export default function Register() {
  const navigate = useNavigate()
  const { register } = useAuth()
  const [form, setForm] = useState({
    full_name: '', email: '', password: '', confirmPassword: '',
    city: 'Ahmedabad', startup_name: '', role: 'entrepreneur'
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.password !== form.confirmPassword) { setError('Passwords do not match'); return }
    if (form.password.length < 8) { setError('Password must be at least 8 characters'); return }
    setLoading(true)
    try {
      const { confirmPassword, ...payload } = form
      await register(payload)
      toast.success('Welcome to Translation Engine!')
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  const f = (k) => ({ value: form[k], onChange: e => setForm({ ...form, [k]: e.target.value }) })

  return (
    <div className="auth-page">
      <div className="auth-card fade-up" style={{ maxWidth: 480 }}>
        <div className="auth-logo">
          <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 22, fontWeight: 800, color: 'var(--accent)' }}>
            TRANSLATION ENGINE
          </div>
        </div>
        <h2 className="auth-title">Create account</h2>
        <p className="auth-sub">Join India's deeptech commercialization network</p>

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-input" placeholder="Your name" {...f('full_name')} required />
            </div>
            <div className="form-group">
              <label className="form-label">City</label>
              <select className="form-select" {...f('city')}>
                {CITIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="form-input" type="email" placeholder="you@startup.com" {...f('email')} required />
          </div>
          <div className="form-group">
            <label className="form-label">Startup / Organization Name</label>
            <input className="form-input" placeholder="e.g. PhotoCatalyst.io" {...f('startup_name')} />
          </div>
          <div className="form-group">
            <label className="form-label">Role</label>
            <select className="form-select" {...f('role')}>
              <option value="entrepreneur">Entrepreneur / Founder</option>
              <option value="org_admin">Organization / Resource Provider</option>
            </select>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input className="form-input" type="password" placeholder="Min 8 chars" {...f('password')} required />
            </div>
            <div className="form-group">
              <label className="form-label">Confirm Password</label>
              <input className="form-input" type="password" placeholder="Repeat password" {...f('confirmPassword')} required />
            </div>
          </div>
          {error && <div className="form-error" style={{ marginBottom: 12 }}>{error}</div>}
          <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 11 }} disabled={loading} type="submit">
            {loading ? 'Creating account...' : 'Create Account →'}
          </button>
        </form>

        <div className="auth-footer">
          Already have an account?{' '}
          <span className="auth-link" onClick={() => navigate('/login')}>Sign in</span>
        </div>
      </div>
    </div>
  )
}
