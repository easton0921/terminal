import { useEffect, useState } from "react"
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom"
import { logoutUser } from "./features/auth/api/authApi"
import { getCurrentProfile } from "./features/dashboard/api/userApi"
import AuthPage from "./features/auth/pages/AuthPage"
import DashboardPage from "./features/dashboard/pages/DashboardPage"
import ProfilePage from "./features/dashboard/pages/ProfilePage"

function HomeRedirect() {
  const location = useLocation()
  const destination = location.search ? `/login${location.search}` : "/register"
  return <Navigate to={destination} replace />
}

function AppRoutes() {
  const location = useLocation()
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const [restoredPath, setRestoredPath] = useState(null)
  const isProtectedRoute = ["/dashboard", "/profile"].includes(location.pathname)
  const sessionChecked = !isProtectedRoute || Boolean(session) || restoredPath === location.pathname

  useEffect(() => {
    let cancelled = false
    if (session || !isProtectedRoute || restoredPath === location.pathname) return undefined

    getCurrentProfile()
      .then((result) => {
        if (!result?.data) throw new Error("The API returned no profile data.")
        if (!cancelled) setSession({ user: result.data })
      })
      .catch((error) => {
        if (!cancelled) {
          setSession(null)
          if (error.status !== 401) {
            console.error("Could not restore the sign-in session:", error)
          }
        }
      })
      .finally(() => {
        if (!cancelled) setRestoredPath(location.pathname)
      })

    return () => {
      cancelled = true
    }
  }, [isProtectedRoute, location.pathname, restoredPath, session])

  async function signOut(notice) {
    try {
      await logoutUser()
    } catch (error) {
      console.error("Could not revoke the server session:", error)
      window.alert("The server could not revoke this session. Check your connection and try signing out again.")
      return
    }

    setRestoredPath(location.pathname)
    setSession(null)
    if (notice) {
      navigate("/login", {
        replace: true,
        state: { notice, noticeTitle: "Security update" },
      })
    }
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
          ? <DashboardPage onSignOut={signOut} />
          : sessionChecked
            ? <Navigate to="/login" replace />
            : <main className="session-page dashboard-page"><p role="status">Restoring your session…</p></main>}
      />
      <Route
        path="/profile"
        element={session
          ? (
            <ProfilePage
              onSignOut={signOut}
            />
          )
          : sessionChecked
            ? <Navigate to="/login" replace />
            : <main className="session-page profile-page"><p role="status">Restoring your session…</p></main>}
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
