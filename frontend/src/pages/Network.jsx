import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { networkAPI } from '../lib/api'
import { useAuth } from '../hooks/useAuth'
import { Avatar, Spinner, EmptyState } from '../components/shared'
import toast from 'react-hot-toast'

const ROLE_FILTERS = [
  ['', 'All'],
  ['entrepreneur', 'Founders'],
  ['org_admin', 'Organizations'],
]

export default function Network({ searchQuery }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [people, setPeople] = useState([])
  const [loading, setLoading] = useState(true)
  const [roleFilter, setRoleFilter] = useState('')
  const [connecting, setConnecting] = useState({})

  const fetchPeople = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (roleFilter) params.role = roleFilter
      if (searchQuery) params.search = searchQuery
      const res = await networkAPI.people(params)
      setPeople(res.data)
    } catch {
      toast.error('Failed to load network')
    } finally {
      setLoading(false)
    }
  }, [roleFilter, searchQuery])

  useEffect(() => { fetchPeople() }, [roleFilter, searchQuery])

  const handleConnect = async (person) => {
    setConnecting(prev => ({ ...prev, [person.id]: true }))
    try {
      await networkAPI.connect(person.id)
      toast.success(`Connection request sent to ${person.full_name}`)
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to connect')
    } finally {
      setConnecting(prev => ({ ...prev, [person.id]: false }))
    }
  }

  return (
    <div>
      <div className="section-header">
        <div>
          <h2 className="section-title">Stakeholder Network</h2>
          <div className="section-sub">
            People in <strong style={{ color: 'var(--accent)' }}>{user?.city}</strong> · {people.length} found
          </div>
        </div>
      </div>

      <div className="filter-bar">
        {ROLE_FILTERS.map(([val, label]) => (
          <button key={val} className={`filter-btn ${roleFilter === val ? 'active' : ''}`} onClick={() => setRoleFilter(val)}>
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><Spinner size={32} /></div>
      ) : people.length === 0 ? (
        <EmptyState icon="👥" title="No people found" description={`No members found in ${user?.city} yet.`} />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16 }}>
          {people.map(person => (
            <PersonCard
              key={person.id}
              person={person}
              onConnect={handleConnect}
              onMessage={() => navigate(`/messages/${person.id}`)}
              connecting={connecting[person.id]}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function PersonCard({ person, onConnect, onMessage, connecting }) {
  return (
    <div className="card" style={{ textAlign: 'center', transition: 'all 0.2s', cursor: 'default' }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
        <Avatar initials={person.avatar_initials} color={person.avatar_color} size="lg" />
      </div>
      <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 14, fontWeight: 700, marginBottom: 3 }}>
        {person.full_name}
      </div>
      <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 4, textTransform: 'capitalize' }}>
        {person.role === 'entrepreneur' ? 'Founder' : person.role === 'org_admin' ? 'Organization' : person.role}
      </div>
      <div style={{ fontSize: 11, color: 'var(--accent2)', marginBottom: 12 }}>
        {person.startup_name || person.organization?.name || person.city}
      </div>
      {person.technology_focus?.length > 0 && (
        <div className="tags" style={{ justifyContent: 'center', marginBottom: 14 }}>
          {person.technology_focus.slice(0, 3).map(t => <span key={t} className="tag">{t}</span>)}
        </div>
      )}
      {person.bio && (
        <div style={{ fontSize: 11, color: 'var(--text2)', lineHeight: 1.5, marginBottom: 14, textAlign: 'left' }}>
          {person.bio.length > 100 ? person.bio.slice(0, 100) + '...' : person.bio}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn btn-secondary btn-sm" style={{ flex: 1, justifyContent: 'center' }} onClick={onMessage}>
          Message
        </button>
        <button className="btn btn-primary btn-sm" style={{ flex: 1, justifyContent: 'center' }} onClick={() => onConnect(person)} disabled={connecting}>
          {connecting ? '...' : 'Connect'}
        </button>
      </div>
    </div>
  )
}
