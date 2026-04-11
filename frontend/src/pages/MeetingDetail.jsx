import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { meetingsAPI } from '../lib/api'
import { Spinner, Modal, Avatar } from '../components/shared'
import { format, formatDistanceToNow } from 'date-fns'

function formatDuration(seconds) {
  if (!seconds) return '—'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}h ${m}m ${s}s`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

function StatusChip({ status }) {
  const styles = {
    scheduled: { bg: 'rgba(100,116,139,0.15)', color: 'var(--muted)', label: 'Scheduled' },
    recording: { bg: 'rgba(248,113,113,0.15)', color: 'var(--danger)', label: '● Recording' },
    transcribing: { bg: 'rgba(129,140,248,0.15)', color: 'var(--accent2)', label: 'Transcribing...' },
    summarizing: { bg: 'rgba(244,114,182,0.15)', color: 'var(--accent3)', label: 'Summarizing...' },
    completed: { bg: 'rgba(110,231,183,0.15)', color: 'var(--accent)', label: '✓ Completed' },
    failed: { bg: 'rgba(248,113,113,0.15)', color: 'var(--danger)', label: 'Failed' },
  }
  const s = styles[status] || styles.scheduled
  return (
    <span style={{
      fontSize: 10, letterSpacing: 1, textTransform: 'uppercase',
      padding: '4px 10px', borderRadius: 20,
      background: s.bg, color: s.color, border: `1px solid ${s.color}30`,
    }}>
      {s.label}
    </span>
  )
}

function TranscriptionPanel({ meeting }) {
  const [expanded, setExpanded] = useState(true)

  if (!meeting.transcription_text) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <div style={{ fontSize: 32, marginBottom: 8 }}>📝</div>
        <div style={{ fontSize: 14, marginBottom: 6, fontFamily: 'var(--font-display)', fontWeight: 700 }}>
          No transcription yet
        </div>
        <div style={{ fontSize: 11, color: 'var(--muted)' }}>
          Upload audio or paste text to get started.
        </div>
      </div>
    )
  }

  const segments = meeting.transcription_segments || []
  const hasTimestamps = segments.length > 0 && segments[0].start !== null

  return (
    <div className="card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <div className="form-label" style={{ margin: 0 }}>Full Transcription</div>
          <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
            {meeting.word_count || 0} words · {formatDuration(meeting.duration_seconds)}
          </div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Collapse' : 'Expand'}
        </button>
      </div>

      {expanded && (
        <div style={{
          maxHeight: 500, overflowY: 'auto',
          background: 'var(--bg)', padding: 18, borderRadius: 10,
          border: '1px solid var(--border)',
          fontFamily: 'var(--font-mono)', fontSize: 12, lineHeight: 1.8,
        }}>
          {hasTimestamps ? (
            segments.map((seg, i) => (
              <div key={i} style={{ marginBottom: 14, display: 'flex', gap: 12 }}>
                <div style={{
                  color: 'var(--accent2)', fontFamily: 'var(--font-mono)',
                  fontSize: 10, minWidth: 48, paddingTop: 2,
                }}>
                  {seg.start !== null ? `${Math.floor(seg.start / 60)}:${String(Math.floor(seg.start % 60)).padStart(2, '0')}` : ''}
                </div>
                <div style={{ flex: 1, color: 'var(--text)' }}>
                  {seg.speaker && (
                    <span style={{ color: 'var(--accent)', marginRight: 6, fontWeight: 600 }}>
                      {seg.speaker}:
                    </span>
                  )}
                  {seg.text}
                </div>
              </div>
            ))
          ) : (
            <div style={{ whiteSpace: 'pre-wrap', color: 'var(--text)' }}>
              {meeting.transcription_text}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function SummaryPanel({ meeting, onGenerate, onToggleAction, generating }) {
  if (!meeting.summary_text) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <div style={{ fontSize: 32, marginBottom: 8 }}>✨</div>
        <div style={{ fontSize: 14, marginBottom: 6, fontFamily: 'var(--font-display)', fontWeight: 700 }}>
          No AI summary yet
        </div>
        <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 16 }}>
          Generate an intelligent summary with action items, decisions, and key topics.
        </div>
        <button
          className="btn btn-primary"
          onClick={onGenerate}
          disabled={!meeting.transcription_text || generating}
        >
          {generating ? 'Generating...' : '✨ Generate AI Summary'}
        </button>
        {!meeting.transcription_text && (
          <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 10 }}>
            Upload a transcription first
          </div>
        )}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Summary */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div className="form-label" style={{ margin: 0 }}>✨ AI Summary</div>
          <button className="btn btn-ghost btn-sm" onClick={onGenerate} disabled={generating}>
            {generating ? 'Regenerating...' : '↻ Regenerate'}
          </button>
        </div>
        <div style={{
          whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.7, color: 'var(--text)',
          fontFamily: 'var(--font-mono)',
        }}>
          {meeting.summary_text}
        </div>
      </div>

      {/* Key Topics */}
      {meeting.key_topics?.length > 0 && (
        <div className="card">
          <div className="form-label">🏷 Key Topics</div>
          <div className="tags" style={{ margin: 0 }}>
            {meeting.key_topics.map((t, i) => (
              <span key={i} className="tag" style={{
                background: 'rgba(110,231,183,0.08)',
                color: 'var(--accent)',
                borderColor: 'rgba(110,231,183,0.25)',
                fontSize: 11, padding: '4px 10px',
              }}>
                {t}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Decisions */}
      {meeting.decisions?.length > 0 && (
        <div className="card">
          <div className="form-label">⚖ Decisions Made</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {meeting.decisions.map((d, i) => (
              <div key={i} style={{
                padding: 12, background: 'var(--bg)',
                border: '1px solid var(--border)', borderRadius: 8,
                borderLeft: '3px solid var(--accent2)',
              }}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>{d.decision}</div>
                {d.context && (
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>{d.context}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Items */}
      {meeting.action_items?.length > 0 && (
        <div className="card">
          <div className="form-label">✓ Action Items</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {meeting.action_items.map((item, i) => (
              <div
                key={i}
                onClick={() => onToggleAction(i)}
                style={{
                  display: 'flex', alignItems: 'flex-start', gap: 12,
                  padding: 12, background: 'var(--bg)', borderRadius: 8,
                  border: '1px solid var(--border)', cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
                className="action-item"
              >
                <div style={{
                  width: 18, height: 18, borderRadius: 4,
                  border: `2px solid ${item.completed ? 'var(--accent)' : 'var(--border)'}`,
                  background: item.completed ? 'var(--accent)' : 'transparent',
                  color: '#000', fontSize: 11, fontWeight: 900,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0, marginTop: 1,
                }}>
                  {item.completed && '✓'}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{
                    fontSize: 12,
                    textDecoration: item.completed ? 'line-through' : 'none',
                    color: item.completed ? 'var(--muted)' : 'var(--text)',
                  }}>
                    {item.task}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 4, display: 'flex', gap: 10 }}>
                    {item.assignee && <span>👤 {item.assignee}</span>}
                    {item.due_date && <span>📅 {item.due_date}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function ShareModal({ open, onClose, meeting, onShared }) {
  const [teamMembers, setTeamMembers] = useState([])
  const [selected, setSelected] = useState([])
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const [includeTranscription, setIncludeTranscription] = useState(false)
  const [includeActionItems, setIncludeActionItems] = useState(true)
  const [sharing, setSharing] = useState(false)

  useEffect(() => {
    if (open) {
      loadTeam('')
      setSelected([])
      setMessage('')
    }
  }, [open])

  const loadTeam = async (q) => {
    try {
      const { data } = await meetingsAPI.teamMembers(q)
      setTeamMembers(data)
    } catch {
      toast.error('Failed to load team')
    }
  }

  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => loadTeam(search), 300)
    return () => clearTimeout(t)
  }, [search])

  const toggle = (id) => {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  const handleShare = async () => {
    if (selected.length === 0) {
      toast.error('Select at least one team member')
      return
    }
    setSharing(true)
    try {
      await meetingsAPI.share(meeting.id, {
        meeting_id: meeting.id,
        shared_with_ids: selected,
        message,
        include_transcription: includeTranscription,
        include_action_items: includeActionItems,
      })
      toast.success(`Shared with ${selected.length} team member${selected.length > 1 ? 's' : ''}`)
      onShared && onShared()
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to share')
    } finally {
      setSharing(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Share Meeting Summary" subtitle="Translation Endeavors team" width={560}>
      <div className="form-group">
        <label className="form-label">Search team members</label>
        <input
          className="form-input"
          placeholder="Search by name or email..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      <div style={{
        maxHeight: 240, overflowY: 'auto',
        border: '1px solid var(--border)', borderRadius: 10,
        background: 'var(--bg)', marginBottom: 16,
      }}>
        {teamMembers.length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', fontSize: 11, color: 'var(--muted)' }}>
            No team members found. Connect with others in the Network tab.
          </div>
        ) : teamMembers.map(m => (
          <div
            key={m.id}
            onClick={() => toggle(m.id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '10px 14px', cursor: 'pointer',
              background: selected.includes(m.id) ? 'rgba(110,231,183,0.08)' : 'transparent',
              borderBottom: '1px solid var(--border)',
              transition: 'background 0.1s',
            }}
          >
            <Avatar initials={m.avatar_initials} color={m.avatar_color} size="sm" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 500 }}>{m.full_name}</div>
              <div style={{ fontSize: 10, color: 'var(--muted)' }}>
                {m.startup_name || m.role} · {m.email}
              </div>
            </div>
            <div style={{
              width: 16, height: 16, borderRadius: 3,
              border: `2px solid ${selected.includes(m.id) ? 'var(--accent)' : 'var(--border)'}`,
              background: selected.includes(m.id) ? 'var(--accent)' : 'transparent',
              color: '#000', fontSize: 10, fontWeight: 900,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              {selected.includes(m.id) && '✓'}
            </div>
          </div>
        ))}
      </div>

      <div className="form-group">
        <label className="form-label">Note (optional)</label>
        <textarea
          className="form-textarea"
          rows={2}
          placeholder="Add a note for your team..."
          value={message}
          onChange={e => setMessage(e.target.value)}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, cursor: 'pointer' }}>
          <input type="checkbox" checked={includeActionItems} onChange={e => setIncludeActionItems(e.target.checked)} />
          Include action items
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, cursor: 'pointer' }}>
          <input type="checkbox" checked={includeTranscription} onChange={e => setIncludeTranscription(e.target.checked)} />
          Include full transcription
        </label>
      </div>

      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={handleShare} disabled={sharing || selected.length === 0}>
          {sharing ? 'Sharing...' : `Share with ${selected.length || 0} ${selected.length === 1 ? 'person' : 'people'}`}
        </button>
      </div>
    </Modal>
  )
}

export default function MeetingDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [meeting, setMeeting] = useState(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('summary') // 'summary' | 'transcript'

  const loadMeeting = async () => {
    try {
      const { data } = await meetingsAPI.get(id)
      setMeeting(data)
    } catch (err) {
      toast.error('Failed to load meeting')
      navigate('/meetings')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadMeeting()
  }, [id])

  const handleGenerateSummary = async () => {
    setGenerating(true)
    try {
      toast.loading('Analyzing transcription with AI...', { id: 'sum' })
      await meetingsAPI.summarize(id)
      toast.success('Summary generated!', { id: 'sum' })
      await loadMeeting()
      setActiveTab('summary')
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Summary failed', { id: 'sum' })
    } finally {
      setGenerating(false)
    }
  }

  const handleToggleAction = async (index) => {
    try {
      const { data } = await meetingsAPI.toggleActionItem(id, index)
      setMeeting(prev => ({ ...prev, action_items: data.action_items }))
    } catch {
      toast.error('Failed to update action item')
    }
  }

  const handleDelete = async () => {
    if (!confirm('Delete this meeting permanently?')) return
    try {
      await meetingsAPI.delete(id)
      toast.success('Meeting deleted')
      navigate('/meetings')
    } catch {
      toast.error('Failed to delete')
    }
  }

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><Spinner size={28} /></div>
  if (!meeting) return null

  return (
    <div className="fade-up">
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/meetings')} style={{ marginBottom: 14 }}>
          ← Back to Meetings
        </button>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <StatusChip status={meeting.status} />
              <span style={{ fontSize: 10, color: 'var(--muted)', letterSpacing: 1, textTransform: 'uppercase' }}>
                {meeting.meeting_type.replace('_', ' ')} · {meeting.source}
              </span>
            </div>
            <h1 style={{ fontSize: 26, marginBottom: 8 }}>{meeting.title}</h1>
            {meeting.description && (
              <p style={{ fontSize: 13, color: 'var(--text2)', maxWidth: 720 }}>
                {meeting.description}
              </p>
            )}
            <div style={{ display: 'flex', gap: 16, marginTop: 12, fontSize: 11, color: 'var(--muted)' }}>
              <span>📅 {format(new Date(meeting.meeting_date || meeting.created_at), 'MMM d, yyyy · h:mm a')}</span>
              {meeting.duration_seconds && <span>⏱ {formatDuration(meeting.duration_seconds)}</span>}
              {meeting.word_count && <span>📝 {meeting.word_count} words</span>}
              {meeting.participants?.length > 0 && <span>👥 {meeting.participants.length} participants</span>}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {meeting.summary_text && (
              <button className="btn btn-primary" onClick={() => setShareOpen(true)}>
                📤 Share Summary
              </button>
            )}
            <button className="btn btn-danger btn-sm" onClick={handleDelete} title="Delete meeting">
              🗑
            </button>
          </div>
        </div>
      </div>

      {/* Participants */}
      {meeting.participants && meeting.participants.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <div className="form-label" style={{ marginBottom: 8 }}>Participants</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {meeting.participants.map(p => (
              <div key={p.id} style={{
                display: 'flex', alignItems: 'center', gap: 8,
                background: 'var(--surface)', border: '1px solid var(--border)',
                borderRadius: 20, padding: '4px 12px 4px 4px',
              }}>
                <Avatar
                  initials={p.user?.avatar_initials || (p.name ? p.name.split(' ').map(w => w[0]).join('') : '?')}
                  color={p.user?.avatar_color || '#64748b'}
                  size="sm"
                />
                <span style={{ fontSize: 11 }}>
                  {p.user?.full_name || p.name || p.email}
                  {p.role === 'host' && <span style={{ color: 'var(--accent)', marginLeft: 5 }}>● host</span>}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: '1px solid var(--border)' }}>
        {[
          { id: 'summary', label: '✨ AI Summary' },
          { id: 'transcript', label: '📝 Full Transcript' },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            style={{
              padding: '10px 18px', background: 'none', border: 'none',
              color: activeTab === t.id ? 'var(--accent)' : 'var(--muted)',
              fontSize: 12, fontWeight: 500,
              borderBottom: `2px solid ${activeTab === t.id ? 'var(--accent)' : 'transparent'}`,
              marginBottom: -1,
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'summary' && (
        <SummaryPanel
          meeting={meeting}
          onGenerate={handleGenerateSummary}
          onToggleAction={handleToggleAction}
          generating={generating}
        />
      )}
      {activeTab === 'transcript' && <TranscriptionPanel meeting={meeting} />}

      <ShareModal open={shareOpen} onClose={() => setShareOpen(false)} meeting={meeting} onShared={loadMeeting} />
    </div>
  )
}
