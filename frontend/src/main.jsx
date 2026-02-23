import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './hooks/useAuth'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: '#1a1a26',
              color: '#e2e8f0',
              border: '1px solid #2a2a3d',
              fontFamily: "'DM Mono', monospace",
              fontSize: '12px',
            },
            success: { iconTheme: { primary: '#6ee7b7', secondary: '#000' } },
            error: { iconTheme: { primary: '#f87171', secondary: '#000' } },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
)
