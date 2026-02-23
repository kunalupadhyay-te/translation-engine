import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { authAPI } from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('te_user')) } catch { return null }
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('te_token')
    if (token) {
      authAPI.me()
        .then(res => { setUser(res.data); localStorage.setItem('te_user', JSON.stringify(res.data)) })
        .catch(() => { localStorage.removeItem('te_token'); localStorage.removeItem('te_user'); setUser(null) })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const login = useCallback(async (email, password) => {
    const res = await authAPI.login(email, password)
    localStorage.setItem('te_token', res.data.access_token)
    localStorage.setItem('te_user', JSON.stringify(res.data.user))
    setUser(res.data.user)
    return res.data.user
  }, [])

  const register = useCallback(async (data) => {
    const res = await authAPI.register(data)
    localStorage.setItem('te_token', res.data.access_token)
    localStorage.setItem('te_user', JSON.stringify(res.data.user))
    setUser(res.data.user)
    return res.data.user
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('te_token')
    localStorage.removeItem('te_user')
    setUser(null)
  }, [])

  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser)
    localStorage.setItem('te_user', JSON.stringify(updatedUser))
  }, [])

  const changeCity = useCallback(async (city) => {
    const res = await authAPI.changeCity(city)
    updateUser(res.data)
    return res.data
  }, [updateUser])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser, changeCity }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
