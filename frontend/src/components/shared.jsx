import { useState, useRef, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import toast from 'react-hot-toast'

export function Avatar({ name, initials, color, size = 'md' }) {
  const i = initials || (name ? name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() : '?')
  const c = color || '#6ee7b7'
  return (
    <div className={`avatar avatar-${size}`} style={{ background: `${c}22`, color: c }}>
      {i}
    </div>
  )
}

export function TypeBadge({ type }) {
  const labels = { infra: 'Lab / Infra', partner: 'Corporate Pilot', problem: 'Problem', expert: 'Expert' }
  return <span className={`type-badge type-${type}`}>{labels[type] || type}</span>
}

export function Spinner({ size = 24 }) {
  return <div className="spinner" style={{ width: size, height: size }} />
}

export function LoadingScreen() {
  return (
    <div className="loading-screen">
      <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--accent)', fontFamily: 'Syne, sans-serif' }}>
        TRANSLATION ENGINE
      </div>
      <Spinner size={28} />
    </div>
  )
}

const CITIES = ['Ahmedabad', 'Bangalore', 'Delhi', 'Pune']

export function CitySelector() {
  const { user, changeCity } = useAuth()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleChange = async (city) => {
    if (city === user?.city) { setOpen(false); return }
    setLoading(true)
    try {
      await changeCity(city)
      toast.success(`City changed to ${city}`)
    } catch {
      toast.error('Failed to change city')
    } finally {
      setLoading(false)
      setOpen(false)
    }
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="city-selector" onClick={() => setOpen(!open)}>
        <span>📍</span>
        <span>{user?.city || 'Select City'}</span>
        {loading ? <Spinner size={12} /> : <span style={{ color: 'var(--muted)', fontSize: 10 }}>▾</span>}
      </button>
      {open && (
        <div className="city-dropdown">
          <div style={{ fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--muted)', padding: '4px 12px 8px', borderBottom: '1px solid var(--border)', marginBottom: 4 }}>
            Switch City
          </div>
          {CITIES.map(city => (
            <div key={city} className={`city-option ${user?.city === city ? 'selected' : ''}`} onClick={() => handleChange(city)}>
              {city}
              {user?.city === city && <span style={{ fontSize: 10 }}>✓</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function Modal({ open, onClose, title, subtitle, children, width = 520 }) {
  if (!open) return null
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ width }}>
        <div className="modal-header">
          <div>
            {subtitle && <div style={{ fontSize: 10, color: 'var(--muted)', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 4 }}>{subtitle}</div>}
            <h2 style={{ fontSize: 18 }}>{title}</h2>
          </div>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function EmptyState({ icon, title, description, action }) {
  return (
    <div style={{ textAlign: 'center', padding: '60px 20px' }}>
      <div style={{ fontSize: 40, marginBottom: 16 }}>{icon}</div>
      <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 18, fontWeight: 700, marginBottom: 8 }}>{title}</div>
      <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 20 }}>{description}</div>
      {action}
    </div>
  )
}

export function StatusBadge({ status }) {
  const styles = {
    confirmed: { bg: 'rgba(110,231,183,0.1)', color: 'var(--accent)', border: 'rgba(110,231,183,0.2)' },
    pending: { bg: 'rgba(251,191,36,0.1)', color: 'var(--accent4)', border: 'rgba(251,191,36,0.2)' },
    rejected: { bg: 'rgba(248,113,113,0.1)', color: 'var(--danger)', border: 'rgba(248,113,113,0.2)' },
    cancelled: { bg: 'rgba(100,116,139,0.1)', color: 'var(--muted)', border: 'rgba(100,116,139,0.2)' },
    completed: { bg: 'rgba(129,140,248,0.1)', color: 'var(--accent2)', border: 'rgba(129,140,248,0.2)' },
  }
  const s = styles[status] || styles.pending
  return (
    <span style={{
      fontSize: 10, padding: '3px 10px', borderRadius: 20, fontWeight: 500,
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
      textTransform: 'capitalize',
    }}>
      {status}
    </span>
  )
}
