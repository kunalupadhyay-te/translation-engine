import { useState, useEffect, useCallback } from 'react'
import { resourcesAPI, bookingsAPI } from '../lib/api'
import { useAuth } from '../hooks/useAuth'
import { TypeBadge, Modal, Spinner, EmptyState } from '../components/shared'
import toast from 'react-hot-toast'
import { format, addDays } from 'date-fns'

const TYPE_FILTERS = [
  ['all', 'All Resources'],
  ['infra', '🔬 Labs & Infra'],
  ['partner', '🤝 Corporate Pilots'],
  ['problem', '💡 Problems'],
  ['expert', '🧠 Experts'],
]

const GOALS = [
  'Technology Validation (TRL 3-5)',
  'Prototype Testing (TRL 5-6)',
  'Pilot / Demo (TRL 6-7)',
  'Investor Data Package',
  'Partnership Exploration',
  'Grant Application Support',
]

const TIME_SLOTS = [
  '9:00 AM – 11:00 AM',
  '11:00 AM – 1:00 PM',
  '2:00 PM – 4:00 PM',
  '4:00 PM – 6:00 PM',
  'Full Day',
  'To be coordinated',
]

function BookingModal({ resource, onClose, onSuccess }) {
  const [form, setForm] = useState({
    preferred_date: format(addDays(new Date(), 7), 'yyyy-MM-dd'),
    time_slot: '',
    commercialization_goal: '',
    message: '',
  })
  const [loading, setLoading] = useState(false)

  const ctaLabel = { infra: 'Submit Booking', partner: 'Express Interest', problem: 'Apply Now', expert: 'Book Session' }

  const handleSubmit = async () => {
    if (!form.preferred_date) { toast.error('Please select a date'); return }
    setLoading(true)
    try {
      await bookingsAPI.create({
        resource_id: resource.id,
        preferred_date: new Date(form.preferred_date).toISOString(),
        time_slot: form.time_slot || undefined,
        commercialization_goal: form.commercialization_goal || undefined,
        message: form.message || undefined,
      })
      toast.success('Booking request submitted! You\'ll hear back within 24 hours.')
      onSuccess()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to submit booking')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={resource.title}
      subtitle={resource.organization?.name}
    >
      <div style={{ marginBottom: 16 }}>
        <TypeBadge type={resource.resource_type} />
        <div style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.6, marginTop: 8 }}>{resource.description}</div>
      </div>

      <div style={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 8, padding: '12px 16px', marginBottom: 20, display: 'flex', gap: 20 }}>
        <div>
          <div style={{ fontSize: 9, color: 'var(--muted)', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 3 }}>Location</div>
          <div style={{ fontSize: 12 }}>{resource.location_detail || resource.city}</div>
        </div>
        <div>
          <div style={{ fontSize: 9, color: 'var(--muted)', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 3 }}>Capacity</div>
          <div style={{ fontSize: 12 }}>{resource.capacity_description || 'See details'}</div>
        </div>
        {resource.grant_amount && (
          <div>
            <div style={{ fontSize: 9, color: 'var(--muted)', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 3 }}>Grant</div>
            <div style={{ fontSize: 12, color: 'var(--accent3)' }}>{resource.grant_amount}</div>
          </div>
        )}
      </div>

      <div className="form-group">
        <label className="form-label">Preferred Date</label>
        <input className="form-input" type="date" value={form.preferred_date} onChange={e => setForm({ ...form, preferred_date: e.target.value })} min={format(new Date(), 'yyyy-MM-dd')} />
      </div>
      <div className="form-group">
        <label className="form-label">Preferred Time Slot</label>
        <select className="form-select" value={form.time_slot} onChange={e => setForm({ ...form, time_slot: e.target.value })}>
          <option value="">Select a time</option>
          {TIME_SLOTS.map(t => <option key={t}>{t}</option>)}
        </select>
      </div>
      <div className="form-group">
        <label className="form-label">Commercialization Goal</label>
        <select className="form-select" value={form.commercialization_goal} onChange={e => setForm({ ...form, commercialization_goal: e.target.value })}>
          <option value="">Select your stage</option>
          {GOALS.map(g => <option key={g}>{g}</option>)}
        </select>
      </div>
      <div className="form-group">
        <label className="form-label">Message / Requirements</label>
        <textarea
          className="form-textarea"
          placeholder="Describe what you need to accomplish, samples to test, specific equipment needs, or any safety considerations..."
          value={form.message}
          onChange={e => setForm({ ...form, message: e.target.value })}
        />
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} onClick={handleSubmit} disabled={loading}>
          {loading ? <><Spinner size={14} /> Submitting...</> : ctaLabel[resource.resource_type]}
        </button>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
      </div>
    </Modal>
  )
}

function ResourceCard({ resource, onBook }) {
  const isAvailable = resource.is_available
  const ctaLabel = { infra: 'Book', partner: 'Express Interest', problem: 'Apply', expert: 'Book Session' }

  return (
    <div className={`resource-card ${resource.resource_type}`}>
      <TypeBadge type={resource.resource_type} />
      <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 15, fontWeight: 700, marginBottom: 6, lineHeight: 1.3 }}>
        {resource.title}
      </div>
      <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 10 }}>
        {resource.organization?.name} · {resource.location_detail || resource.city}
        {resource.is_remote && ' · Remote OK'}
      </div>
      <div style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.6, marginBottom: 12, flex: 1 }}>
        {resource.description.length > 160 ? resource.description.slice(0, 160) + '...' : resource.description}
      </div>
      <div className="tags">
        {resource.tags?.map(t => <span key={t} className="tag">{t}</span>)}
      </div>
      {resource.grant_amount && (
        <div style={{ fontSize: 11, color: 'var(--accent3)', marginBottom: 10 }}>
          💰 {resource.grant_amount}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto' }}>
        <span style={{ fontSize: 11, color: isAvailable ? 'var(--accent)' : 'var(--danger)' }}>
          {isAvailable ? '● Available' : '● Waitlist'}{resource.capacity_description ? ` · ${resource.capacity_description}` : ''}
        </span>
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => isAvailable && onBook(resource)}
          disabled={!isAvailable}
        >
          {ctaLabel[resource.resource_type] || 'Book'}
        </button>
      </div>
    </div>
  )
}

export default function Resources({ searchQuery }) {
  const { user } = useAuth()
  const [resources, setResources] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [bookingResource, setBookingResource] = useState(null)
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })

  const fetchResources = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page: pagination.page, per_page: 12 }
      if (filter !== 'all') params.resource_type = filter
      if (searchQuery) params.search = searchQuery
      const res = await resourcesAPI.list(params)
      setResources(res.data.items)
      setPagination({ page: res.data.page, pages: res.data.pages, total: res.data.total })
    } catch {
      toast.error('Failed to load resources')
    } finally {
      setLoading(false)
    }
  }, [filter, searchQuery, pagination.page])

  useEffect(() => { fetchResources() }, [filter, searchQuery])
  useEffect(() => { fetchResources() }, [pagination.page])

  return (
    <div>
      <div className="section-header">
        <div>
          <h2 className="section-title">Resource Library</h2>
          <div className="section-sub">
            Showing resources in <strong style={{ color: 'var(--accent)' }}>{user?.city}</strong>
            {' '}· {pagination.total} results
          </div>
        </div>
      </div>

      <div className="filter-bar">
        {TYPE_FILTERS.map(([val, label]) => (
          <button key={val} className={`filter-btn ${filter === val ? 'active' : ''}`} onClick={() => { setFilter(val); setPagination(p => ({ ...p, page: 1 })) }}>
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><Spinner size={32} /></div>
      ) : resources.length === 0 ? (
        <EmptyState
          icon="🔍"
          title="No resources found"
          description={`No ${filter !== 'all' ? filter : ''} resources found in ${user?.city}. Try changing your city or filter.`}
        />
      ) : (
        <>
          <div className="resource-grid">
            {resources.map(r => (
              <ResourceCard key={r.id} resource={r} onBook={setBookingResource} />
            ))}
          </div>

          {pagination.pages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 24 }}>
              {Array.from({ length: pagination.pages }, (_, i) => i + 1).map(p => (
                <button
                  key={p}
                  className={`filter-btn ${pagination.page === p ? 'active' : ''}`}
                  onClick={() => setPagination(prev => ({ ...prev, page: p }))}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {bookingResource && (
        <BookingModal
          resource={bookingResource}
          onClose={() => setBookingResource(null)}
          onSuccess={() => setBookingResource(null)}
        />
      )}
    </div>
  )
}
