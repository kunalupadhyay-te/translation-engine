import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { meetingsAPI } from '../lib/api'
import { Spinner, Modal, EmptyState, StatusBadge } from '../components/shared'
import { formatDistanceToNow, format } from 'date-fns'

function MeetingTypeBadge({ type }) {
  const labels = {
    phone_call: { icon: '📞', label: 'Phone Call', color: 'var(--accent4)' },
    video_meeting: { icon: '📹', label: 'Video Meeting', color: 'var(--accent2)' },
    in_person: { icon: '👥', label: 'In-Person', color: 'var(--accent)' },
    webinar: { icon: '🎙', label: 'Webinar', color: 'var(--accent3)' },
  }
  const t = labels[type] || labels.video_meeting
  return (
    <span style={{
      fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', padding: '3px 10px',
      borderRadius: 20, background: `${t.color}15`, color: t.color, border: `1px solid ${t.color}30`,
    }}>
      {t.icon} {t.label}
    </span>
  )
}

function SourceBadge({ source }) {
  const labels = {
    phone: '📱 Phone',
    laptop: '💻 Laptop',
    upload: '⬆ Upload',
    live: '🔴 Live',
  }
  return (
    <span style={{ fontSize: 10, color: 'var(--muted)', letterSpacing: 1 }}>
      {labels[source] || source}
    </span>
  )
}

function formatDuration(seconds) {
  if (!seconds) return '—'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

function MeetingStatsBar({ stats }) {
  if (!stats) return null
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12, marginBottom: 24 }}>
      {[
        { label: 'Total Meetings', value: stats.total_meetings, color: 'var(--accent)' },
        { label: 'Minutes Transcribed', value: stats.total_duration_minutes, color: 'var(--accent2)' },
        { label: 'This Week', value: stats.meetings_this_week, color: 'var(--accent3)' },
        { label: 'With AI Summary', value: stats.meetings_with_summaries, color: 'var(--accent4)' },
        { label: 'Shared to Team', value: stats.shared_summaries_count, color: 'var(--accent)' },
      ].map((s, i) => (
        <div key={i} className="stat-card">
          <div className="stat-label">{s.label}</div>
          <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
        </div>
      ))}
    </div>
  )
}

function AudioRecorder({ onSave, disabled }) {
  const [recording, setRecording] = useState(false)
  const [paused, setPaused] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [audioBlob, setAudioBlob] = useState(null)
  const [audioUrl, setAudioUrl] = useState(null)
  const mediaRecorderRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop()
      }
    }
  }, [])

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream)
      mediaRecorderRef.current = mediaRecorder
      chunksRef.current = []

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        setAudioBlob(blob)
        setAudioUrl(URL.createObjectURL(blob))
        stream.getTracks().forEach(t => t.stop())
      }

      mediaRecorder.start(1000)
      setRecording(true)
      setPaused(false)
      setSeconds(0)
      setAudioBlob(null)
      setAudioUrl(null)

      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000)
    } catch (err) {
      toast.error('Microphone access denied. Please enable mic permissions.')
    }
  }

  const togglePause = () => {
    if (!mediaRecorderRef.current) return
    if (paused) {
      mediaRecorderRef.current.resume()
      setPaused(false)
      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000)
    } else {
      mediaRecorderRef.current.pause()
      setPaused(true)
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }
    if (timerRef.current) clearInterval(timerRef.current)
    setRecording(false)
    setPaused(false)
  }

  const discardRecording = () => {
    setAudioBlob(null)
    setAudioUrl(null)
    setSeconds(0)
  }

  const saveRecording = () => {
    if (audioBlob) {
      const file = new File([audioBlob], `recording-${Date.now()}.webm`, { type: 'audio/webm' })
      onSave(file, seconds)
      discardRecording()
    }
  }

  const minutes = Math.floor(seconds / 60)
  const remainingSecs = seconds % 60
  const timeDisplay = `${String(minutes).padStart(2, '0')}:${String(remainingSecs).padStart(2, '0')}`

  return (
    <div style={{
      background: 'var(--bg)', border: '1px solid var(--border)',
      borderRadius: 12, padding: 20,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div className="form-label" style={{ margin: 0 }}>🎙 Audio Recorder</div>
        {recording && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              width: 8, height: 8, borderRadius: 4,
              background: paused ? 'var(--accent4)' : 'var(--danger)',
              animation: paused ? 'none' : 'pulse 1.5s infinite',
            }} />
            <span style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: 1 }}>
              {paused ? 'PAUSED' : 'RECORDING'}
            </span>
          </div>
        )}
      </div>

      <div style={{
        fontFamily: 'var(--font-serif)', fontSize: 42, fontWeight: 600,
        textAlign: 'center', color: recording ? 'var(--accent)' : 'var(--muted)',
        marginBottom: 20, letterSpacing: 2,
      }}>
        {timeDisplay}
      </div>

      {audioUrl && !recording && (
        <audio src={audioUrl} controls style={{ width: '100%', marginBottom: 14 }} />
      )}

      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
        {!recording && !audioBlob && (
          <button className="btn btn-primary" onClick={startRecording} disabled={disabled}>
            ● Start Recording
          </button>
        )}
        {recording && (
          <>
            <button className="btn btn-secondary" onClick={togglePause}>
              {paused ? '▶ Resume' : '⏸ Pause'}
            </button>
            <button className="btn btn-danger" onClick={stopRecording}>
              ■ Stop
            </button>
          </>
        )}
        {audioBlob && !recording && (
          <>
            <button className="btn btn-ghost" onClick={discardRecording}>
              ✕ Discard
            </button>
            <button className="btn btn-primary" onClick={saveRecording} disabled={disabled}>
              ↑ Save & Transcribe
            </button>
          </>
        )}
      </div>

      <div style={{ fontSize: 10, color: 'var(--muted)', textAlign: 'center', marginTop: 12 }}>
        Records from your microphone. Works on phone & laptop browsers.
      </div>
    </div>
  )
}

function NewMeetingModal({ open, onClose, onCreated }) {
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [meetingType, setMeetingType] = useState('phone_call')
  const [source, setSource] = useState('laptop')
  const [file, setFile] = useState(null)
  const [pastedText, setPastedText] = useState('')
  const [mode, setMode] = useState('record') // 'record' | 'upload' | 'text'
  const navigate = useNavigate()

  useEffect(() => {
    if (open) {
      setTitle('')
      setDescription('')
      setMeetingType('phone_call')
      setSource('laptop')
      setFile(null)
      setPastedText('')
      setMode('record')
      setProgress(0)
    }
  }, [open])

  const createMeeting = async (audioFile = null, transcriptText = null) => {
    if (!title.trim()) {
      toast.error('Please enter a meeting title')
      return
    }
    setLoading(true)
    try {
      const { data: meeting } = await meetingsAPI.create({
        title,
        description,
        meeting_type: meetingType,
        source: audioFile ? source : (transcriptText ? 'upload' : source),
        meeting_date: new Date().toISOString(),
      })

      if (audioFile) {
        setUploading(true)
        toast.loading('Transcribing your audio...', { id: 'transcribe' })
        await meetingsAPI.uploadAudio(meeting.id, audioFile, setProgress)
        toast.success('Transcription complete!', { id: 'transcribe' })
      } else if (transcriptText) {
        await meetingsAPI.submitTranscriptionText(meeting.id, transcriptText)
        toast.success('Transcription saved')
      }

      onCreated && onCreated(meeting)
      onClose()
      navigate(`/meetings/${meeting.id}`)
    } catch (err) {
      const msg = err.response?.data?.detail || 'Failed to create meeting'
      toast.error(msg)
    } finally {
      setLoading(false)
      setUploading(false)
    }
  }

  const handleRecorderSave = (audioFile) => {
    createMeeting(audioFile)
  }

  const handleUpload = () => {
    if (!file) {
      toast.error('Please select an audio file')
      return
    }
    createMeeting(file)
  }

  const handleTextSubmit = () => {
    if (!pastedText.trim()) {
      toast.error('Please paste or type a transcription')
      return
    }
    createMeeting(null, pastedText)
  }

  return (
    <Modal open={open} onClose={onClose} title="New Meeting" subtitle="Record, upload, or paste" width={600}>
      <div className="form-group">
        <label className="form-label">Meeting Title *</label>
        <input
          className="form-input"
          placeholder="e.g., Series A Pitch with Sequoia"
          value={title}
          onChange={e => setTitle(e.target.value)}
        />
      </div>

      <div className="form-group">
        <label className="form-label">Description (optional)</label>
        <textarea
          className="form-textarea"
          placeholder="Brief context about this meeting..."
          value={description}
          onChange={e => setDescription(e.target.value)}
          rows={2}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div className="form-group">
          <label className="form-label">Type</label>
          <select className="form-select" value={meetingType} onChange={e => setMeetingType(e.target.value)}>
            <option value="phone_call">Phone Call</option>
            <option value="video_meeting">Video Meeting</option>
            <option value="in_person">In-Person</option>
            <option value="webinar">Webinar</option>
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Device Source</label>
          <select className="form-select" value={source} onChange={e => setSource(e.target.value)}>
            <option value="laptop">Laptop</option>
            <option value="phone">Phone</option>
            <option value="upload">File Upload</option>
          </select>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: 16, marginTop: 8 }}>
        {['record', 'upload', 'text'].map(m => (
          <button
            key={m}
            className={`filter-btn ${mode === m ? 'active' : ''}`}
            onClick={() => setMode(m)}
            style={{ flex: 1 }}
          >
            {m === 'record' && '🎙 Record'}
            {m === 'upload' && '⬆ Upload File'}
            {m === 'text' && '📝 Paste Text'}
          </button>
        ))}
      </div>

      {mode === 'record' && (
        <AudioRecorder onSave={handleRecorderSave} disabled={loading || uploading} />
      )}

      {mode === 'upload' && (
        <div style={{ background: 'var(--bg)', border: '1px dashed var(--border)', borderRadius: 12, padding: 24, textAlign: 'center' }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>🎵</div>
          <input
            type="file"
            accept="audio/*,video/webm"
            onChange={e => setFile(e.target.files[0])}
            style={{ display: 'none' }}
            id="audio-upload"
          />
          <label htmlFor="audio-upload" className="btn btn-secondary" style={{ cursor: 'pointer' }}>
            Choose Audio File
          </label>
          {file && (
            <div style={{ marginTop: 10, fontSize: 11, color: 'var(--text2)' }}>
              {file.name} · {(file.size / (1024 * 1024)).toFixed(1)} MB
            </div>
          )}
          <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 8 }}>
            MP3, WAV, M4A, WEBM, FLAC · Max 200MB
          </div>
          {file && (
            <button className="btn btn-primary" onClick={handleUpload} disabled={loading} style={{ marginTop: 14 }}>
              {uploading ? `Uploading ${progress}%...` : 'Upload & Transcribe'}
            </button>
          )}
        </div>
      )}

      {mode === 'text' && (
        <div>
          <textarea
            className="form-textarea"
            rows={8}
            placeholder="Paste your meeting transcript here..."
            value={pastedText}
            onChange={e => setPastedText(e.target.value)}
          />
          <button className="btn btn-primary" onClick={handleTextSubmit} disabled={loading} style={{ marginTop: 12, width: '100%' }}>
            {loading ? 'Saving...' : 'Save Transcription'}
          </button>
        </div>
      )}

      <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 16, textAlign: 'center' }}>
        After transcription, generate an AI summary with action items to share with your team.
      </div>
    </Modal>
  )
}

function MeetingCard({ meeting, onClick }) {
  const sentimentColor = {
    positive: 'var(--accent)',
    neutral: 'var(--muted)',
    mixed: 'var(--accent4)',
    negative: 'var(--danger)',
  }[meeting.sentiment] || 'var(--muted)'

  return (
    <div className="meeting-card" onClick={onClick}>
      <div className="meeting-card-header">
        <div style={{ flex: 1, minWidth: 0 }}>
          <MeetingTypeBadge type={meeting.meeting_type} />
          <h3 style={{ fontSize: 15, marginTop: 10, marginBottom: 6, fontFamily: 'var(--font-display)' }}>
            {meeting.title}
          </h3>
          <div style={{ fontSize: 10, color: 'var(--muted)', display: 'flex', gap: 10, alignItems: 'center' }}>
            <SourceBadge source={meeting.source} />
            <span>·</span>
            <span>{formatDuration(meeting.duration_seconds)}</span>
            {meeting.word_count && (<><span>·</span><span>{meeting.word_count} words</span></>)}
          </div>
        </div>
      </div>

      {meeting.key_topics && meeting.key_topics.length > 0 && (
        <div className="tags" style={{ marginTop: 12 }}>
          {meeting.key_topics.slice(0, 4).map((t, i) => (
            <span key={i} className="tag">{t}</span>
          ))}
        </div>
      )}

      <div className="meeting-card-footer">
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {meeting.has_transcription && (
            <span title="Transcribed" style={{ color: 'var(--accent)', fontSize: 11 }}>✓ TXT</span>
          )}
          {meeting.has_summary && (
            <span title="Summarized" style={{ color: 'var(--accent2)', fontSize: 11 }}>✓ AI</span>
          )}
          {meeting.sentiment && (
            <span style={{ color: sentimentColor, fontSize: 10, textTransform: 'uppercase', letterSpacing: 1 }}>
              ● {meeting.sentiment}
            </span>
          )}
        </div>
        <div style={{ fontSize: 10, color: 'var(--muted)' }}>
          {formatDistanceToNow(new Date(meeting.created_at), { addSuffix: true })}
        </div>
      </div>
    </div>
  )
}

export default function Meetings() {
  const [meetings, setMeetings] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [newOpen, setNewOpen] = useState(false)
  const navigate = useNavigate()

  const loadData = async () => {
    setLoading(true)
    try {
      const params = {}
      if (search) params.search = search
      if (filter !== 'all') params.meeting_type = filter
      const [listRes, statsRes] = await Promise.all([
        meetingsAPI.list(params),
        meetingsAPI.stats(),
      ])
      setMeetings(listRes.data.items)
      setStats(statsRes.data)
    } catch (err) {
      toast.error('Failed to load meetings')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [filter])

  useEffect(() => {
    const t = setTimeout(loadData, 300)
    return () => clearTimeout(t)
  }, [search])

  return (
    <div className="fade-up">
      <div className="section-header">
        <div>
          <div className="section-title">Meeting Workspace</div>
          <div className="section-sub">Record, transcribe, summarize & share calls across Translation Endeavors</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost" onClick={() => navigate('/meetings/shared')}>
            📬 Shared With Me
          </button>
          <button className="btn btn-secondary" onClick={() => navigate('/meetings/live')}>
            🔴 Live Capture
          </button>
          <button className="btn btn-primary" onClick={() => setNewOpen(true)}>
            + New Meeting
          </button>
        </div>
      </div>

      <MeetingStatsBar stats={stats} />

      {stats?.top_topics?.length > 0 && (
        <div className="banner" style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 20 }}>💡</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 6 }}>
              Your Most Discussed Topics
            </div>
            <div className="tags" style={{ margin: 0 }}>
              {stats.top_topics.map((t, i) => (
                <span key={i} className="tag" style={{ color: 'var(--accent)', borderColor: 'rgba(110,231,183,0.3)' }}>
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="filter-bar">
        <div className="search-wrap" style={{ width: 'auto', flex: 1, maxWidth: 340 }}>
          <span style={{ color: 'var(--muted)' }}>⌕</span>
          <input
            placeholder="Search transcriptions, topics, titles..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        {['all', 'phone_call', 'video_meeting', 'in_person', 'webinar'].map(f => (
          <button key={f} className={`filter-btn ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All Types' : f.replace('_', ' ')}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><Spinner size={28} /></div>
      ) : meetings.length === 0 ? (
        <EmptyState
          icon="🎙"
          title="No meetings yet"
          description="Record a call or upload an audio file to get your first AI-powered transcript and summary."
          action={<button className="btn btn-primary" onClick={() => setNewOpen(true)}>Start Your First Meeting</button>}
        />
      ) : (
        <div className="meeting-grid">
          {meetings.map(m => (
            <MeetingCard key={m.id} meeting={m} onClick={() => navigate(`/meetings/${m.id}`)} />
          ))}
        </div>
      )}

      <NewMeetingModal open={newOpen} onClose={() => setNewOpen(false)} onCreated={loadData} />
    </div>
  )
}
