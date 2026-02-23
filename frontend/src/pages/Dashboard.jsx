import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { resourcesAPI, bookingsAPI } from '../lib/api'
import { useAuth } from '../hooks/useAuth'
import { TypeBadge, Spinner, StatusBadge } from '../components/shared'
import toast from 'react-hot-toast'
import { format } from 'date-fns'

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [resources, setResources] = useState([])
  const [bookings, setBookings] = useState([])
  const [resourceStats, setResourceStats] = useState({ total: 0, infra: 0, partner: 0, problem: 0, expert: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true)
      try {
        const [resRes, bookRes] = await Promise.all([
          resourcesAPI.list({ per_page: 6 }),
          bookingsAPI.myBookings(),
        ])
        setResources(resRes.data.items.slice(0, 6))
        setBookings(bookRes.data.slice(0, 4))
        setResourceStats({ total: resRes.data.total })
      } catch {
        toast.error('Failed to load dashboard')
      } finally {
        setLoading(false)
      }
    }
    fetchAll()
  }, [user?.city])

  const TRLStages = [
    { stage: 'Lab Validation', trl: '1-3', done: (user?.trl_stage || 3) >= 3, pct: Math.min(100, Math.max(0, ((user?.trl_stage || 3) - 1) / 2 * 100)) },
    { stage: 'Materials / Tech Characterization', trl: '3-4', done: (user?.trl_stage || 3) >= 4, pct: (user?.trl_stage || 3) >= 4 ? 100 : (user?.trl_stage || 3) === 3 ? 50 : 0 },
    { stage: 'Small-Scale Pilot', trl: '4-6', done: (user?.trl_stage || 3) >= 6, pct: (user?.trl_stage || 3) >= 6 ? 100 : (user?.trl_stage || 3) === 5 ? 60 : (user?.trl_stage || 3) === 4 ? 20 : 0 },
    { stage: 'Corporate Demonstration', trl: '6-7', done: (user?.trl_stage || 3) >= 7, pct: (user?.trl_stage || 3) >= 7 ? 100 : 0 },
    { stage: 'Market Deployment', trl: '8-9', done: (user?.trl_stage || 3) >= 8, pct: (user?.trl_stage || 3) >= 8 ? 100 : 0 },
  ]

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><Spinner size={32} /></div>

  return (
    <div>
      {/* Welcome Banner */}
      <div className="banner">
        <div style={{ fontSize: 28 }}>⬡</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 15, fontWeight: 700, marginBottom: 4 }}>
            Welcome back, {user?.full_name?.split(' ')[0]} — {resourceStats.total} resources available in {user?.city}
          </div>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>
            {user?.startup_name && <><strong>{user.startup_name}</strong> · </>}
            TRL {user?.trl_stage || '—'} · {user?.city}
          </div>
        </div>
        <button className="btn btn-secondary btn-sm" onClick={() => navigate('/resources')}>
          Browse Resources →
        </button>
      </div>

      {/* Stats Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
        {[
          { label: 'Available in City', value: resourceStats.total, color: 'var(--accent)', icon: '◈', action: () => navigate('/resources') },
          { label: 'My Bookings', value: bookings.length, color: 'var(--accent2)', icon: '◻', action: () => navigate('/bookings') },
          { label: 'Confirmed', value: bookings.filter(b => b.status === 'confirmed').length, color: 'var(--accent4)', icon: '✓', action: () => navigate('/bookings') },
          { label: 'TRL Stage', value: `${user?.trl_stage || '—'}`, color: 'var(--accent3)', icon: '◎', action: () => navigate('/profile') },
        ].map(s => (
          <div key={s.label} className="stat-card" style={{ cursor: 'pointer' }} onClick={s.action}>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 6 }}>Click to view →</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 24 }}>
        {/* TRL Progress */}
        <div className="card">
          <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 15, fontWeight: 700, marginBottom: 4 }}>TRL Progress</div>
          <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 20 }}>
            {user?.startup_name || 'Your startup'} · Target: TRL 7 (Demonstration)
          </div>
          {TRLStages.map(s => (
            <div key={s.stage} style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                <span style={{ color: s.done ? 'var(--accent)' : 'var(--text)' }}>
                  {s.done ? '✓ ' : ''}{s.stage}
                </span>
                <span style={{ color: 'var(--muted)', fontSize: 10 }}>TRL {s.trl}</span>
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{
                  width: `${s.pct}%`,
                  background: s.done ? 'var(--accent)' : s.pct > 0 ? 'var(--accent2)' : 'transparent'
                }} />
              </div>
            </div>
          ))}
        </div>

        {/* Upcoming Bookings */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 15, fontWeight: 700 }}>Upcoming Bookings</div>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/bookings')}>View all</button>
          </div>
          {bookings.filter(b => ['pending', 'confirmed'].includes(b.status)).length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--muted)', fontSize: 12 }}>
              No upcoming bookings.<br />
              <span className="auth-link" onClick={() => navigate('/resources')} style={{ cursor: 'pointer', color: 'var(--accent)' }}>Browse resources →</span>
            </div>
          ) : (
            bookings.filter(b => ['pending', 'confirmed'].includes(b.status)).map(b => (
              <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                <TypeBadge type={b.resource?.resource_type} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {b.resource?.title}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--muted)' }}>{format(new Date(b.preferred_date), 'MMM d, yyyy')}</div>
                </div>
                <StatusBadge status={b.status} />
              </div>
            ))
          )}
        </div>
      </div>

      {/* Recent Resources */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 15, fontWeight: 700 }}>
            Latest in {user?.city}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/resources')}>View all →</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
          {resources.slice(0, 3).map(r => (
            <div key={r.id} className="card" style={{ cursor: 'pointer' }} onClick={() => navigate('/resources')}>
              <TypeBadge type={r.resource_type} />
              <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 13, fontWeight: 700, marginBottom: 4, lineHeight: 1.3 }}>{r.title}</div>
              <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 8 }}>{r.organization?.name}</div>
              <div className="tags">{r.tags?.slice(0, 3).map(t => <span key={t} className="tag">{t}</span>)}</div>
              <div style={{ fontSize: 11, color: r.is_available ? 'var(--accent)' : 'var(--danger)', marginTop: 8 }}>
                {r.is_available ? '● Available' : '● Waitlist'}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
