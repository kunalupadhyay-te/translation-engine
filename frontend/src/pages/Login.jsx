import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import toast from 'react-hot-toast'

export default function Login() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(form.email, form.password)
      toast.success('Welcome back!')
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed. Please check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card fade-up">
        <div className="auth-logo">
          <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 22, fontWeight: 800, color: 'var(--accent)', letterSpacing: -0.5 }}>
            TRANSLATION ENGINE
          </div>
          <div style={{ fontSize: 9, color: 'var(--muted)', letterSpacing: 3, textTransform: 'uppercase', marginTop: 4 }}>
            DeepTech Commercialization Platform
          </div>
        </div>

        <h2 className="auth-title">Sign in</h2>
        <p className="auth-sub">Access labs, pilots, problems & experts in your city</p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              className="form-input"
              type="email"
              placeholder="you@startup.com"
              value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              className="form-input"
              type="password"
              placeholder="••••••••"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>
          {error && <div className="form-error" style={{ marginBottom: 12 }}>{error}</div>}
          <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '11px' }} disabled={loading} type="submit">
            {loading ? 'Signing in...' : 'Sign In →'}
          </button>
        </form>

        <div style={{ margin: '20px 0', borderTop: '1px solid var(--border)', paddingTop: 16 }}>
          <div style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 10, textAlign: 'center', letterSpacing: 1 }}>DEMO CREDENTIALS</div>
          {[
            { label: 'Founder', email: 'ravi.kumar@photocatalyst.io', pwd: 'Founder@1234' },
            { label: 'Org Admin', email: 'admin@ciie.co', pwd: 'OrgAdmin@1234' },
          ].map(d => (
            <div key={d.label} style={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 12px', marginBottom: 6, cursor: 'pointer', fontSize: 11 }}
              onClick={() => setForm({ email: d.email, password: d.pwd })}>
              <span style={{ color: 'var(--accent)', marginRight: 8 }}>{d.label}:</span>
              <span style={{ color: 'var(--muted)' }}>{d.email}</span>
            </div>
          ))}
        </div>

        <div className="auth-footer">
          Don't have an account?{' '}
          <span className="auth-link" onClick={() => navigate('/register')}>Create account</span>
        </div>
      </div>
    </div>
  )
}
