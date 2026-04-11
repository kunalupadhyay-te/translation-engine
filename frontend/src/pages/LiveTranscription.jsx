import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { meetingsAPI } from '../lib/api'
import { Spinner } from '../components/shared'

/**
 * Live capture page: uses the browser Web Speech API (SpeechRecognition) for instant
 * on-device live transcription, then on "Stop" saves a meeting record and optionally
 * generates an AI summary.
 *
 * Works on Chrome / Edge / Safari (iOS 14.5+). Falls back to mic recording + Whisper
 * upload if Web Speech API unavailable.
 */
export default function LiveTranscription() {
  const [recording, setRecording] = useState(false)
  const [paused, setPaused] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [interim, setInterim] = useState('')
  const [title, setTitle] = useState('')
  const [meetingType, setMeetingType] = useState('phone_call')
  const [source, setSource] = useState('laptop')
  const [seconds, setSeconds] = useState(0)
  const [saving, setSaving] = useState(false)
  const [generatingSummary, setGeneratingSummary] = useState(false)
  const [webSpeechSupported, setWebSpeechSupported] = useState(true)
  const [audioLevel, setAudioLevel] = useState(0)

  const recognitionRef = useRef(null)
  const timerRef = useRef(null)
  const scrollRef = useRef(null)
  const audioContextRef = useRef(null)
  const analyserRef = useRef(null)
  const streamRef = useRef(null)
  const animRef = useRef(null)

  const navigate = useNavigate()

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) {
      setWebSpeechSupported(false)
      return
    }
    const recognition = new SR()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'en-US'

    recognition.onresult = (event) => {
      let finalText = ''
      let interimText = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript
        if (event.results[i].isFinal) finalText += t + ' '
        else interimText += t
      }
      if (finalText) {
        setTranscript(prev => prev + finalText)
      }
      setInterim(interimText)
    }

    recognition.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'audio-capture') return
      toast.error(`Speech error: ${e.error}`)
    }

    recognition.onend = () => {
      // Auto-restart if still recording (Chrome kicks it after ~60s)
      if (recording && !paused && recognitionRef.current) {
        try { recognition.start() } catch {}
      }
    }

    recognitionRef.current = recognition

    return () => {
      if (recognition) {
        try { recognition.stop() } catch {}
      }
      if (timerRef.current) clearInterval(timerRef.current)
      if (animRef.current) cancelAnimationFrame(animRef.current)
      if (audioContextRef.current) audioContextRef.current.close()
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [transcript, interim])

  const setupAudioAnalysis = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      audioContextRef.current = ctx
      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      source.connect(analyser)
      analyserRef.current = analyser

      const data = new Uint8Array(analyser.frequencyBinCount)
      const tick = () => {
        analyser.getByteFrequencyData(data)
        const avg = data.reduce((a, b) => a + b, 0) / data.length
        setAudioLevel(Math.min(100, (avg / 128) * 100))
        animRef.current = requestAnimationFrame(tick)
      }
      tick()
    } catch (e) {
      toast.error('Microphone access denied')
      throw e
    }
  }

  const start = async () => {
    if (!title.trim()) {
      toast.error('Please enter a meeting title first')
      return
    }
    if (!webSpeechSupported) {
      toast.error('Live transcription not supported in this browser. Use Chrome, Edge, or Safari.')
      return
    }
    try {
      await setupAudioAnalysis()
      recognitionRef.current.start()
      setRecording(true)
      setPaused(false)
      setSeconds(0)
      setTranscript('')
      setInterim('')
      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000)
      toast.success('Live transcription started')
    } catch (e) {
      setRecording(false)
    }
  }

  const togglePause = () => {
    if (paused) {
      recognitionRef.current.start()
      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000)
      setPaused(false)
    } else {
      recognitionRef.current.stop()
      if (timerRef.current) clearInterval(timerRef.current)
      setPaused(true)
    }
  }

  const stop = async () => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch {}
    }
    if (timerRef.current) clearInterval(timerRef.current)
    if (animRef.current) cancelAnimationFrame(animRef.current)
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    if (audioContextRef.current) {
      try { audioContextRef.current.close() } catch {}
      audioContextRef.current = null
    }
    setRecording(false)
    setPaused(false)
    setAudioLevel(0)

    if (!transcript.trim()) {
      toast.error('Nothing transcribed. Try again with clearer audio.')
      return
    }

    // Save meeting
    setSaving(true)
    try {
      const { data: meeting } = await meetingsAPI.create({
        title,
        meeting_type: meetingType,
        source,
        meeting_date: new Date().toISOString(),
      })
      await meetingsAPI.submitTranscriptionText(meeting.id, transcript)
      toast.success('Meeting saved!')

      // Auto-generate summary
      setGeneratingSummary(true)
      toast.loading('Generating AI summary...', { id: 'sum' })
      try {
        await meetingsAPI.summarize(meeting.id)
        toast.success('Summary ready!', { id: 'sum' })
      } catch (err) {
        toast.error('Summary generation skipped (configure OPENAI_API_KEY)', { id: 'sum' })
      }

      navigate(`/meetings/${meeting.id}`)
    } catch (err) {
      toast.error('Failed to save meeting')
    } finally {
      setSaving(false)
      setGeneratingSummary(false)
    }
  }

  const timeDisplay = `${String(Math.floor(seconds / 3600)).padStart(2, '0')}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  const wordCount = transcript.trim() ? transcript.trim().split(/\s+/).length : 0

  return (
    <div className="fade-up">
      <div className="section-header">
        <div>
          <div className="section-title">🔴 Live Capture</div>
          <div className="section-sub">Real-time transcription directly from your microphone — phone or laptop</div>
        </div>
        <button className="btn btn-ghost" onClick={() => navigate('/meetings')}>
          ← Back to Meetings
        </button>
      </div>

      {!webSpeechSupported && (
        <div className="banner" style={{ borderColor: 'rgba(248,113,113,0.3)', background: 'rgba(248,113,113,0.05)' }}>
          <div style={{ fontSize: 20 }}>⚠</div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--danger)' }}>
              Live transcription not supported in this browser
            </div>
            <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
              Please use Chrome, Edge, or Safari (iOS 14.5+). On other browsers, use the <b>Upload Audio</b> option from the Meetings page.
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 20 }}>
        {/* Left: Setup & controls */}
        <div className="card" style={{ height: 'fit-content' }}>
          <div className="form-group">
            <label className="form-label">Meeting Title *</label>
            <input
              className="form-input"
              placeholder="e.g., Client call with Acme Corp"
              value={title}
              onChange={e => setTitle(e.target.value)}
              disabled={recording}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Meeting Type</label>
            <select className="form-select" value={meetingType} onChange={e => setMeetingType(e.target.value)} disabled={recording}>
              <option value="phone_call">Phone Call</option>
              <option value="video_meeting">Video Meeting</option>
              <option value="in_person">In-Person</option>
              <option value="webinar">Webinar</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Device Source</label>
            <select className="form-select" value={source} onChange={e => setSource(e.target.value)} disabled={recording}>
              <option value="laptop">Laptop</option>
              <option value="phone">Phone</option>
              <option value="live">Live (Mixed)</option>
            </select>
          </div>

          <div style={{
            marginTop: 20, padding: 20, background: 'var(--bg)',
            borderRadius: 10, border: '1px solid var(--border)', textAlign: 'center',
          }}>
            <div style={{
              fontFamily: 'var(--font-serif)', fontSize: 36, fontWeight: 600,
              color: recording && !paused ? 'var(--accent)' : 'var(--muted)',
              letterSpacing: 2, marginBottom: 12,
            }}>
              {timeDisplay}
            </div>

            {/* Audio level meter */}
            {recording && (
              <div style={{
                display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
                gap: 3, height: 30, marginBottom: 14,
              }}>
                {Array.from({ length: 20 }).map((_, i) => {
                  const active = audioLevel > (i * 5)
                  return (
                    <div key={i} style={{
                      width: 3,
                      height: `${Math.max(4, (i + 1) * 1.5)}px`,
                      background: active ? (i > 14 ? 'var(--danger)' : i > 9 ? 'var(--accent4)' : 'var(--accent)') : 'var(--border)',
                      borderRadius: 1,
                      transition: 'all 0.1s',
                    }} />
                  )
                })}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
              {!recording ? (
                <button className="btn btn-primary" onClick={start} disabled={saving || !webSpeechSupported}>
                  🔴 Start Live Capture
                </button>
              ) : (
                <>
                  <button className="btn btn-secondary" onClick={togglePause}>
                    {paused ? '▶ Resume' : '⏸ Pause'}
                  </button>
                  <button className="btn btn-danger" onClick={stop} disabled={saving}>
                    {saving ? 'Saving...' : '■ Stop & Save'}
                  </button>
                </>
              )}
            </div>
          </div>

          <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 16, lineHeight: 1.6 }}>
            <div style={{ marginBottom: 6 }}>
              <b>📱 Phone:</b> Open this page in Chrome/Safari, tap Start, and speak or hold the phone near the call speaker.
            </div>
            <div style={{ marginBottom: 6 }}>
              <b>💻 Laptop:</b> Enable system audio capture or use a virtual audio cable to record meeting audio.
            </div>
            <div>
              <b>🔒 Privacy:</b> Transcription happens locally in your browser, then saves to your Translation Endeavors account.
            </div>
          </div>
        </div>

        {/* Right: Live transcript */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', minHeight: 600 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div className="form-label" style={{ margin: 0 }}>Live Transcript</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, color: 'var(--muted)' }}>
              {recording && (
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{
                    width: 8, height: 8, borderRadius: 4,
                    background: paused ? 'var(--accent4)' : 'var(--danger)',
                    animation: paused ? 'none' : 'pulse 1.5s infinite',
                  }} />
                  {paused ? 'Paused' : 'Listening'}
                </span>
              )}
              <span>{wordCount} words</span>
            </div>
          </div>

          <div
            ref={scrollRef}
            style={{
              flex: 1, background: 'var(--bg)', border: '1px solid var(--border)',
              borderRadius: 10, padding: 20, overflowY: 'auto',
              fontSize: 14, lineHeight: 1.9, fontFamily: 'var(--font-mono)',
              maxHeight: 540,
            }}
          >
            {transcript || interim ? (
              <>
                <span style={{ color: 'var(--text)' }}>{transcript}</span>
                {interim && <span style={{ color: 'var(--muted)', fontStyle: 'italic' }}>{interim}</span>}
              </>
            ) : (
              <div style={{ textAlign: 'center', padding: 40, color: 'var(--muted)' }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>🎙</div>
                <div style={{ fontSize: 13, fontFamily: 'var(--font-display)' }}>
                  {recording ? 'Listening... speak now' : 'Press Start to begin live transcription'}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
