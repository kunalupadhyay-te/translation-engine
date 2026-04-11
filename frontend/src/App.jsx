import { useState } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import { LoadingScreen, Avatar, CitySelector } from './components/shared'
import Dashboard from './pages/Dashboard'
import Resources from './pages/Resources'
import Network from './pages/Network'
import Messages from './pages/Messages'
import Bookings from './pages/Bookings'
import Login from './pages/Login'
import Register from './pages/Register'
import Profile from './pages/Profile'
import Meetings from './pages/Meetings'
import MeetingDetail from './pages/MeetingDetail'
import SharedWithMe from './pages/SharedWithMe'
import LiveTranscription from './pages/LiveTranscription'

const NAV = [
  { id: 'dashboard', icon: '⬡', label: 'Overview', path: '/' },
  { id: 'meetings', icon: '◉', label: 'Meetings', path: '/meetings' },
  { id: 'resources', icon: '◈', label: 'Resources', path: '/resources' },
  { id: 'network', icon: '◎', label: 'Network', path: '/network' },
  { id: 'messages', icon: '◷', label: 'Messages', path: '/messages' },
  { id: 'bookings', icon: '◻', label: 'My Bookings', path: '/bookings' },
]

function Sidebar({ onLogout }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const active = NAV.find(n => n.path === location.pathname || (n.path !== '/' && location.pathname.startsWith(n.path)))?.id || 'dashboard'

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-mark">TRANSLATION ENGINE</div>
        <div className="logo-sub">DeepTech Commercialization</div>
      </div>
      <nav className="sidebar-nav">
        <div className="nav-section">
          <span className="nav-section-label">Platform</span>
          {NAV.map(item => (
            <div key={item.id} className={`nav-item ${active === item.id ? 'active' : ''}`} onClick={() => navigate(item.path)}>
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </div>
          ))}
        </div>
        <div className="nav-section">
          <span className="nav-section-label">Account</span>
          <div className="nav-item" onClick={() => navigate('/profile')}>
            <span className="nav-icon">◯</span>
            Profile
          </div>
          <div className="nav-item" onClick={onLogout}>
            <span className="nav-icon">→</span>
            Sign Out
          </div>
        </div>
      </nav>
      <div className="sidebar-user" onClick={() => navigate('/profile')} style={{ cursor: 'pointer' }}>
        <Avatar initials={user?.avatar_initials} color={user?.avatar_color} size="sm" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="user-name-small truncate">{user?.full_name}</div>
          <div className="user-role-small">{user?.startup_name || user?.role}</div>
        </div>
      </div>
    </aside>
  )
}

function AppShell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchQuery, setSearchQuery] = useState('')

  const pageTitles = {
    '/': 'Command Center',
    '/resources': 'Resource Library',
    '/network': 'Network',
    '/messages': 'Messages',
    '/bookings': 'My Bookings',
    '/profile': 'Profile',
    '/meetings': 'Meeting Workspace',
    '/meetings/shared': 'Shared With Me',
    '/meetings/live': 'Live Capture',
  }

  let title = pageTitles[location.pathname] || 'Translation Engine'
  if (location.pathname.startsWith('/meetings/') && !pageTitles[location.pathname]) {
    title = 'Meeting Details'
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="app-shell">
      <Sidebar onLogout={handleLogout} />
      <div className="main-area">
        <div className="topbar">
          <h1 className="page-title">{title}</h1>
          <div className="search-wrap">
            <span style={{ color: 'var(--muted)' }}>⌕</span>
            <input
              placeholder="Search resources, people..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
          <CitySelector />
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/meetings/live')}>
            🔴 Live
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => navigate('/meetings')}>
            + New Meeting
          </button>
        </div>
        <div className="page-content fade-up">
          <Routes>
            <Route path="/" element={<Dashboard searchQuery={searchQuery} />} />
            <Route path="/resources" element={<Resources searchQuery={searchQuery} />} />
            <Route path="/network" element={<Network searchQuery={searchQuery} />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/messages/:partnerId" element={<Messages />} />
            <Route path="/bookings" element={<Bookings />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/meetings" element={<Meetings />} />
            <Route path="/meetings/live" element={<LiveTranscription />} />
            <Route path="/meetings/shared" element={<SharedWithMe />} />
            <Route path="/meetings/:id" element={<MeetingDetail />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const { user, loading } = useAuth()

  if (loading) return <LoadingScreen />

  return (
    <Routes>
      <Route path="/login" element={!user ? <Login /> : <Navigate to="/" />} />
      <Route path="/register" element={!user ? <Register /> : <Navigate to="/" />} />
      <Route path="/*" element={user ? <AppShell /> : <Navigate to="/login" />} />
    </Routes>
  )
}
