import { useEffect, useState } from "react"
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom"
import { logoutUser } from "./features/auth/api/authApi"
import { getChatContacts } from "./features/chat/api/chatApi"
import { connectChatSocket } from "./features/chat/api/chatSocket"
import ChatPage from "./features/chat/pages/ChatPage"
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
  const [chatSocket] = useState(() => connectChatSocket())
  const [chatNotification, setChatNotification] = useState(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const isProtectedRoute = ["/dashboard", "/profile", "/chat"].includes(location.pathname)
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

  useEffect(() => {
    if (!session?.user?.id) {
      return undefined
    }

    let active = true
    getChatContacts()
      .then((result) => {
        if (active) {
          const total = result.data.contacts.reduce((sum, contact) => sum + contact.unreadCount, 0)
          setUnreadCount(total)
        }
      })
      .catch((error) => {
        if (active && error.status !== 401) {
          console.error("Could not load chat notifications:", error)
        }
      })

    return () => {
      active = false
    }
  }, [session?.user?.id])

  useEffect(() => {
    if (!session?.user?.id) {
      return undefined
    }

    let active = true
    let refreshingSession = false
    const socket = chatSocket

    async function reconnectAfterRefresh() {
      if (refreshingSession || !active) return
      refreshingSession = true

      try {
        await getCurrentProfile()
        if (active) socket.connect()
      } catch (error) {
        if (active && error.status === 401) {
          setSession(null)
          setUnreadCount(0)
          navigate("/login", { replace: true })
        } else if (active) {
          console.error("Could not reconnect to chat:", error)
        }
      } finally {
        refreshingSession = false
      }
    }

    function handleNotification(notification) {
      setChatNotification(notification)
      getChatContacts()
        .then((result) => {
          if (!active) return
          const total = result.data.contacts.reduce((sum, contact) => sum + contact.unreadCount, 0)
          setUnreadCount(total)
        })
        .catch((error) => {
          if (active && error.status !== 401) {
            console.error("Could not update chat notifications:", error)
          }
        })
    }

    function handleConnectionError(error) {
      if (error.data?.code === "AUTH_REQUIRED") {
        reconnectAfterRefresh()
      } else {
        console.error("Chat connection failed:", error.message)
      }
    }

    function handleDisconnect(reason) {
      if (reason === "io server disconnect") reconnectAfterRefresh()
    }

    socket.on("notification:new", handleNotification)
    socket.on("connect_error", handleConnectionError)
    socket.on("disconnect", handleDisconnect)
    socket.connect()

    return () => {
      active = false
      socket.off("notification:new", handleNotification)
      socket.off("connect_error", handleConnectionError)
      socket.off("disconnect", handleDisconnect)
      socket.disconnect()
    }
  }, [chatSocket, navigate, session?.user?.id])

  useEffect(() => {
    if (!chatNotification) return undefined
    const timeout = window.setTimeout(() => setChatNotification(null), 6000)
    return () => window.clearTimeout(timeout)
  }, [chatNotification])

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
    setUnreadCount(0)
    if (notice) {
      navigate("/login", {
        replace: true,
        state: { notice, noticeTitle: "Security update" },
      })
    }
  }

  return (
    <>
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/signup" element={<Navigate to="/register" replace />} />
        <Route path="/login" element={<AuthPage mode="login" onLogin={setSession} />} />
        <Route path="/forgot-password" element={<AuthPage mode="recovery" />} />
        <Route
          path="/dashboard"
          element={session
            ? (
              <DashboardPage
                onSignOut={signOut}
                unreadCount={unreadCount}
                userName={session.user.name}
              />
            )
            : sessionChecked
              ? <Navigate to="/login" replace />
              : <main className="session-page dashboard-page"><p role="status">Restoring your session…</p></main>}
        />
        <Route
          path="/profile"
          element={session
            ? <ProfilePage onSignOut={signOut} />
            : sessionChecked
              ? <Navigate to="/login" replace />
              : <main className="session-page profile-page"><p role="status">Restoring your session…</p></main>}
        />
        <Route
          path="/chat"
          element={session
            ? (
              <ChatPage
                currentUserId={String(session.user.id)}
                onSignOut={signOut}
                onUnreadCountChange={setUnreadCount}
                socket={chatSocket}
              />
            )
            : sessionChecked
              ? <Navigate to="/login" replace />
              : <main className="session-page chat-page"><p role="status">Restoring your session…</p></main>}
        />
        <Route path="*" element={<Navigate to="/register" replace />} />
      </Routes>
      {chatNotification && (
        <div className="chat-toast" role="status">
          <button
            className="chat-toast-open"
            onClick={() => {
              navigate(`/chat?contactId=${encodeURIComponent(chatNotification.senderId)}`)
              setChatNotification(null)
            }}
            type="button"
          >
            <strong>{chatNotification.senderName}</strong>
            <span>sent you a message</span>
          </button>
          <button
            aria-label="Dismiss chat notification"
            className="chat-toast-close"
            onClick={() => setChatNotification(null)}
            type="button"
          >
            ×
          </button>
        </div>
      )}
    </>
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
