import { useState } from "react"
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom"
import { setAccessToken } from "./api/httpClient"
import AuthPage from "./features/auth/pages/AuthPage"
import DashboardPage from "./features/dashboard/pages/DashboardPage"
import ProfilePage from "./features/dashboard/pages/ProfilePage"

function HomeRedirect() {
  const location = useLocation()
  const destination = location.search ? `/login${location.search}` : "/register"
  return <Navigate to={destination} replace />
}

function AppRoutes() {
  const [session, setSession] = useState(null)

  function signOut() {
    setAccessToken(null)
    setSession(null)
  }

  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="/signup" element={<Navigate to="/register" replace />} />
      <Route path="/login" element={<AuthPage mode="login" onLogin={setSession} />} />
      <Route path="/forgot-password" element={<AuthPage mode="recovery" />} />
      <Route
        path="/dashboard"
        element={session
          ? <DashboardPage user={session.user} onSignOut={signOut} />
          : <Navigate to="/login" replace />}
      />
      <Route
        path="/profile"
        element={session
          ? (
            <ProfilePage
              user={session.user}
              onSignOut={signOut}
              onUserUpdate={(user) => {
                setSession((current) => current && { ...current, user })
              }}
            />
          )
          : <Navigate to="/login" replace />}
      />
      <Route path="*" element={<Navigate to="/register" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

export default App
