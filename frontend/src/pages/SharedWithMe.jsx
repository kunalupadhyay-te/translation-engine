import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { meetingsAPI } from '../lib/api'
import { Spinner, EmptyState, Avatar } from '../components/shared'
import { formatDistanceToNow } from 'date-fns'

function formatDuration(seconds) {
  if (!seconds) return '—'
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

function SharedCard({ share, onOpen }) {
  const m = share.meeting
  const sharedBy = share.shared_by

  return (
    <div
      className="card"
      style={{
        cursor: 'pointer',
        borderLeft: share.is_read ? '1px solid var(--border)' : '3px solid var(--accent)',
      }}
      onClick={onOpen}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 12 }}>
        <Avatar initials={sharedBy.avatar_initials} color={sharedBy.avatar_color} size="md" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 4 }}>
            {sharedBy.full_name} shared with you
            {!share.is_read && <span style={{ color: 'var(--accent)', marginLeft: 8 }}>● NEW</span>}
          </div>
          <h3 style={{ fontSize: 16, fontFamily: 'var(--font-display)', marginBottom: 4 }}>{m.title}</h3>
          <div style={{ fontSize: 10, color: 'var(--muted)', display: 'flex', gap: 10 }}>
            <span>{m.meeting_type.replace('_', ' ')}</span>
            <span>·</span>
            <span>{formatDuration(m.duration_seconds)}</span>
            <span>·</span>
            <span>{formatDistanceToNow(new Date(share.created_at), { addSuffix: true })}</span>
          </div>
        </div>
      </div>

      {share.message && (
        <div style={{
          background: 'var(--bg)', borderLeft: '3px solid var(--accent2)',
          padding: 12, borderRadius: 6, margin: '12px 0',
          fontSize: 12, color: 'var(--text2)', fontStyle: 'italic',
        }}>
          "{share.message}"
        </div>
      )}

      {m.key_topics && m.key_topics.length > 0 && (
        <div className="tags" style={{ margin: '10px 0 0' }}>
          {m.key_topics.slice(0, 5).map((t, i) => (
            <span key={i} className="tag">{t}</span>
          ))}
        </div>
      )}

      <div style={{
        display: 'flex', gap: 10, marginTop: 12, paddingTop: 12,
        borderTop: '1px solid var(--border)',
        fontSize: 10, color: 'var(--muted)',
      }}>
        {share.include_action_items && <span style={{ color: 'var(--accent2)' }}>✓ Action items</span>}
        {share.include_transcription && <span style={{ color: 'var(--accent3)' }}>✓ Full transcript</span>}
      </div>
    </div>
  )
}

export default function SharedWithMe() {
  const [shares, setShares] = useState([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const load = async () => {
    try {
      const { data } = await meetingsAPI.sharedWithMe()
      setShares(data)
    } catch {
      toast.error('Failed to load shared summaries')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleOpen = async (share) => {
    if (!share.is_read) {
      try {
        await meetingsAPI.markShareRead(share.id)
      } catch {}
    }
    navigate(`/meetings/${share.meeting_id}`)
  }

  const unreadCount = shares.filter(s => !s.is_read).length

  return (
    <div className="fade-up">
      <div className="section-header">
        <div>
          <div className="section-title">Shared With Me</div>
          <div className="section-sub">
            Meeting summaries shared by Translation Endeavors teammates
            {unreadCount > 0 && <span style={{ color: 'var(--accent)', marginLeft: 8 }}>● {unreadCount} new</span>}
          </div>
        </div>
        <button className="btn btn-ghost" onClick={() => navigate('/meetings')}>
          ← Back to My Meetings
        </button>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><Spinner size={28} /></div>
      ) : shares.length === 0 ? (
        <EmptyState
          icon="📬"
          title="Nothing shared yet"
          description="When teammates share meeting summaries with you, they'll appear here."
          action={<button className="btn btn-primary" onClick={() => navigate('/meetings')}>Browse My Meetings</button>}
        />
      ) : (
        <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))' }}>
          {shares.map(s => (
            <SharedCard key={s.id} share={s} onOpen={() => handleOpen(s)} />
          ))}
        </div>
      )}
    </div>
  )
}
