import { useState, useEffect } from 'react'
import { bookingsAPI } from '../lib/api'
import { StatusBadge, Spinner, EmptyState } from '../components/shared'
import toast from 'react-hot-toast'
import { format } from 'date-fns'

export default function Bookings() {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [cancelling, setCancelling] = useState({})

  const fetchBookings = async () => {
    setLoading(true)
    try {
      const res = await bookingsAPI.myBookings()
      setBookings(res.data)
    } catch {
      toast.error('Failed to load bookings')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchBookings() }, [])

  const handleCancel = async (id) => {
    if (!confirm('Cancel this booking?')) return
    setCancelling(prev => ({ ...prev, [id]: true }))
    try {
      await bookingsAPI.cancel(id)
      toast.success('Booking cancelled')
      fetchBookings()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to cancel')
    } finally {
      setCancelling(prev => ({ ...prev, [id]: false }))
    }
  }

  const upcoming = bookings.filter(b => ['pending', 'confirmed'].includes(b.status))
  const past = bookings.filter(b => ['completed', 'rejected', 'cancelled'].includes(b.status))

  const BookingItem = ({ b }) => {
    const d = new Date(b.preferred_date)
    const typeColors = { infra: 'var(--accent)', partner: 'var(--accent2)', problem: 'var(--accent3)', expert: 'var(--accent4)' }
    const color = typeColors[b.resource?.resource_type] || 'var(--accent)'
    return (
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 16 }}>
        {/* Date block */}
        <div style={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', textAlign: 'center', minWidth: 60, flexShrink: 0 }}>
          <div style={{ fontFamily: 'Fraunces, serif', fontSize: 26, lineHeight: 1, color }}>{format(d, 'd')}</div>
          <div style={{ fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: 'var(--muted)', marginTop: 2 }}>{format(d, 'MMM')}</div>
        </div>
        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 3 }}>{b.resource?.title}</div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>
            {b.resource?.organization?.name}
            {b.time_slot && ` · ${b.time_slot}`}
            {b.commercialization_goal && ` · ${b.commercialization_goal}`}
          </div>
          {b.admin_notes && (
            <div style={{ fontSize: 11, color: 'var(--accent2)', marginTop: 4 }}>
              Note: {b.admin_notes}
            </div>
          )}
        </div>
        <StatusBadge status={b.status} />
        {['pending', 'confirmed'].includes(b.status) && (
          <button className="btn btn-danger btn-sm" onClick={() => handleCancel(b.id)} disabled={cancelling[b.id]}>
            {cancelling[b.id] ? '...' : 'Cancel'}
          </button>
        )}
      </div>
    )
  }

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><Spinner size={32} /></div>

  return (
    <div>
      <div className="section-header">
        <div>
          <h2 className="section-title">My Bookings</h2>
          <div className="section-sub">{bookings.length} total · {upcoming.length} upcoming</div>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 28 }}>
        {[
          { label: 'Total Bookings', value: bookings.length, color: 'var(--accent)' },
          { label: 'Confirmed', value: bookings.filter(b => b.status === 'confirmed').length, color: 'var(--accent2)' },
          { label: 'Pending Review', value: bookings.filter(b => b.status === 'pending').length, color: 'var(--accent4)' },
        ].map(s => (
          <div key={s.label} className="stat-card" style={{ textAlign: 'center' }}>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      {upcoming.length > 0 ? (
        <div>
          <div style={{ fontSize: 10, color: 'var(--muted)', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 12 }}>Upcoming</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 32 }}>
            {upcoming.map(b => <BookingItem key={b.id} b={b} />)}
          </div>
        </div>
      ) : (
        <EmptyState
          icon="📅"
          title="No upcoming bookings"
          description="Browse the resource library to book labs, experts, and pilot programs."
          action={<a href="/resources"><button className="btn btn-primary">Browse Resources</button></a>}
        />
      )}

      {past.length > 0 && (
        <div>
          <div style={{ fontSize: 10, color: 'var(--muted)', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 12 }}>Past</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {past.map(b => <BookingItem key={b.id} b={b} />)}
          </div>
        </div>
      )}
    </div>
  )
}
