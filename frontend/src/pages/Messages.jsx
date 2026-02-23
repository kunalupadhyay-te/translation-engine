import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { messagesAPI } from '../lib/api'
import { useAuth } from '../hooks/useAuth'
import { Avatar, Spinner } from '../components/shared'
import toast from 'react-hot-toast'
import { format, isToday, isYesterday } from 'date-fns'

function formatMsgTime(date) {
  const d = new Date(date)
  if (isToday(d)) return format(d, 'h:mm a')
  if (isYesterday(d)) return 'Yesterday'
  return format(d, 'MMM d')
}

export default function Messages() {
  const { user } = useAuth()
  const { partnerId } = useParams()
  const navigate = useNavigate()
  const [conversations, setConversations] = useState([])
  const [activePartner, setActivePartner] = useState(null)
  const [messages, setMessages] = useState([])
  const [newMessage, setNewMessage] = useState('')
  const [loadingConvs, setLoadingConvs] = useState(true)
  const [loadingMsgs, setLoadingMsgs] = useState(false)
  const [sending, setSending] = useState(false)
  const messagesEndRef = useRef(null)
  const pollRef = useRef(null)

  const fetchConversations = useCallback(async () => {
    try {
      const res = await messagesAPI.conversations()
      setConversations(res.data)
    } catch {
      // silent
    } finally {
      setLoadingConvs(false)
    }
  }, [])

  const fetchThread = useCallback(async (pid) => {
    if (!pid) return
    setLoadingMsgs(true)
    try {
      const res = await messagesAPI.thread(pid)
      setMessages(res.data)
      await fetchConversations()
    } catch {
      toast.error('Failed to load messages')
    } finally {
      setLoadingMsgs(false)
    }
  }, [fetchConversations])

  useEffect(() => {
    fetchConversations()
  }, [])

  useEffect(() => {
    if (partnerId) {
      fetchThread(partnerId)
      // find partner from conversations
      const conv = conversations.find(c => c.partner.id === partnerId)
      if (conv) setActivePartner(conv.partner)
    }
  }, [partnerId, conversations.length])

  // Poll for new messages every 5s when in a thread
  useEffect(() => {
    if (!partnerId) return
    pollRef.current = setInterval(() => fetchThread(partnerId), 5000)
    return () => clearInterval(pollRef.current)
  }, [partnerId])

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async () => {
    if (!newMessage.trim() || !partnerId) return
    setSending(true)
    const optimistic = { id: 'opt-' + Date.now(), sender_id: user.id, receiver_id: partnerId, content: newMessage, created_at: new Date().toISOString(), is_read: false, sender: user }
    setMessages(prev => [...prev, optimistic])
    setNewMessage('')
    try {
      await messagesAPI.send({ receiver_id: partnerId, content: optimistic.content })
      await fetchThread(partnerId)
    } catch {
      toast.error('Failed to send message')
      setMessages(prev => prev.filter(m => m.id !== optimistic.id))
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
  }

  return (
    <div style={{ height: 'calc(100vh - 120px)', display: 'grid', gridTemplateColumns: '280px 1fr' }}>
      {/* Conversation List */}
      <div style={{ borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', fontFamily: 'Syne, sans-serif', fontSize: 13, fontWeight: 700 }}>
          Messages
        </div>
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {loadingConvs ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><Spinner /></div>
          ) : conversations.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--muted)' }}>
              No conversations yet.<br />Start by connecting with someone on the Network page.
            </div>
          ) : (
            conversations.map(conv => (
              <div
                key={conv.partner.id}
                style={{
                  padding: '14px 16px', borderBottom: '1px solid var(--border)', cursor: 'pointer',
                  background: partnerId === conv.partner.id ? 'var(--surface2)' : 'transparent',
                  transition: 'background 0.15s',
                }}
                onClick={() => navigate(`/messages/${conv.partner.id}`)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Avatar initials={conv.partner.avatar_initials} color={conv.partner.avatar_color} size="sm" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                      <div style={{ fontSize: 13, fontWeight: conv.unread_count > 0 ? 600 : 400, truncate: true }}>{conv.partner.full_name}</div>
                      <div style={{ fontSize: 10, color: 'var(--muted)', flexShrink: 0, marginLeft: 8 }}>{conv.last_message_time ? formatMsgTime(conv.last_message_time) : ''}</div>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {conv.last_message || 'Start a conversation'}
                    </div>
                  </div>
                  {conv.unread_count > 0 && (
                    <span style={{ background: 'var(--accent)', color: '#000', fontSize: 9, fontWeight: 700, padding: '1px 6px', borderRadius: 20, flexShrink: 0 }}>
                      {conv.unread_count}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Chat Area */}
      {!partnerId ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12, color: 'var(--muted)' }}>
          <div style={{ fontSize: 32 }}>◷</div>
          <div style={{ fontSize: 14 }}>Select a conversation</div>
          <div style={{ fontSize: 12 }}>or connect with someone on the Network page</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* Chat header */}
          {activePartner && (
            <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
              <Avatar initials={activePartner.avatar_initials} color={activePartner.avatar_color} size="sm" />
              <div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{activePartner.full_name}</div>
                <div style={{ fontSize: 11, color: 'var(--accent)' }}>
                  {activePartner.startup_name || activePartner.city}
                </div>
              </div>
            </div>
          )}

          {/* Messages */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            {loadingMsgs ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><Spinner /></div>
            ) : messages.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--muted)', fontSize: 12, marginTop: 40 }}>
                No messages yet. Say hello! 👋
              </div>
            ) : messages.map(msg => {
              const isMe = msg.sender_id === user?.id
              return (
                <div key={msg.id} style={{ display: 'flex', flexDirection: 'column', alignItems: isMe ? 'flex-end' : 'flex-start', maxWidth: '70%', alignSelf: isMe ? 'flex-end' : 'flex-start' }}>
                  <div style={{
                    padding: '10px 14px',
                    borderRadius: isMe ? '12px 4px 12px 12px' : '4px 12px 12px 12px',
                    fontSize: 12, lineHeight: 1.6,
                    background: isMe ? 'rgba(110,231,183,0.12)' : 'var(--surface2)',
                    border: isMe ? '1px solid rgba(110,231,183,0.2)' : '1px solid var(--border)',
                  }}>
                    {msg.content}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 3 }}>
                    {formatMsgTime(msg.created_at)}
                  </div>
                </div>
              )
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div style={{ padding: '14px 20px', borderTop: '1px solid var(--border)', display: 'flex', gap: 10, flexShrink: 0 }}>
            <textarea
              style={{
                flex: 1, background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8,
                padding: '10px 14px', fontSize: 12, color: 'var(--text)', outline: 'none',
                fontFamily: 'var(--font-mono)', resize: 'none', height: 40, lineHeight: 1.5,
              }}
              placeholder="Type a message... (Enter to send)"
              value={newMessage}
              onChange={e => setNewMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={e => e.target.style.borderColor = 'var(--accent)'}
              onBlur={e => e.target.style.borderColor = 'var(--border)'}
            />
            <button className="btn btn-primary" onClick={handleSend} disabled={sending || !newMessage.trim()}>
              {sending ? <Spinner size={14} /> : 'Send →'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
