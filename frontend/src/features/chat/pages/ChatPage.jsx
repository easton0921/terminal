import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import {
  getChatContacts,
  getChatMessages,
  getPushPublicKey,
  removePushSubscription,
  savePushSubscription,
  sendChatMessage,
} from "../api/chatApi"
import "../chat.css"

function decodePublicKey(value) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4)
  const base64 = `${value}${padding}`.replace(/-/g, "+").replace(/_/g, "/")
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
}

function getTotalUnread(contacts) {
  return contacts.reduce((total, contact) => total + contact.unreadCount, 0)
}

function formatTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value))
}

function ChatPage({ currentUserId, socket, onUnreadCountChange, onSignOut }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedContactId = searchParams.get("contactId")
  const [contacts, setContacts] = useState([])
  const [contactsLoading, setContactsLoading] = useState(true)
  const [contactsError, setContactsError] = useState("")
  const [selectedContactId, setSelectedContactId] = useState("")
  const [messages, setMessages] = useState([])
  const [messagesLoading, setMessagesLoading] = useState(true)
  const [conversationError, setConversationError] = useState("")
  const [draft, setDraft] = useState("")
  const [sending, setSending] = useState(false)
  const [connected, setConnected] = useState(false)
  const [pushEnabled, setPushEnabled] = useState(false)
  const [pushStatus, setPushStatus] = useState("")
  const [pushPending, setPushPending] = useState(false)
  const messageListRef = useRef(null)

  const selectedContact = contacts.find((contact) => contact.id === selectedContactId)
  const isConnected = Boolean(socket?.connected || connected)

  useEffect(() => {
    let active = true
    if (!("serviceWorker" in navigator)) return undefined

    navigator.serviceWorker.getRegistration("/")
      .then(async (registration) => {
        const subscription = await registration?.pushManager.getSubscription()
        if (!active || !subscription) return
        await savePushSubscription(subscription.toJSON())
        if (active) setPushEnabled(true)
      })
      .catch((error) => {
        if (active) setPushStatus(error.message)
      })

    return () => {
      active = false
    }
  }, [])

  const loadContacts = useCallback(async () => {
    const result = await getChatContacts()
    const nextContacts = result.data.contacts

    setContacts(nextContacts)
    onUnreadCountChange(getTotalUnread(nextContacts))
    setSelectedContactId((currentId) => {
      if (nextContacts.some((contact) => contact.id === requestedContactId)) {
        return requestedContactId
      }
      if (nextContacts.some((contact) => contact.id === currentId)) return currentId
      return nextContacts[0]?.id || ""
    })
    setContactsError("")
  }, [onUnreadCountChange, requestedContactId])

  const loadConversation = useCallback(async (contactId) => {
    if (!contactId) return

    setMessagesLoading(true)
    setMessages([])
    setConversationError("")
    try {
      const result = await getChatMessages(contactId)
      setMessages(result.data)
      await loadContacts()
    } catch (error) {
      setConversationError(error.message)
      setMessages([])
    } finally {
      setMessagesLoading(false)
    }
  }, [loadContacts])

  useEffect(() => {
    let active = true

    getChatContacts()
      .then((result) => {
        if (!active) return
        const nextContacts = result.data.contacts
        setContacts(nextContacts)
        onUnreadCountChange(getTotalUnread(nextContacts))
        setSelectedContactId((currentId) => {
          if (nextContacts.some((contact) => contact.id === requestedContactId)) {
            return requestedContactId
          }
          if (nextContacts.some((contact) => contact.id === currentId)) return currentId
          return nextContacts[0]?.id || ""
        })
      })
      .catch((error) => {
        if (active) setContactsError(error.message)
      })
      .finally(() => {
        if (active) setContactsLoading(false)
      })

    return () => {
      active = false
    }
  }, [onUnreadCountChange, requestedContactId])

  useEffect(() => {
    if (contactsLoading) return
    if (!selectedContactId) return
    let active = true

    getChatMessages(selectedContactId)
      .then(async (result) => {
        if (!active) return
        setConversationError("")
        setMessages(result.data)
        await loadContacts()
      })
      .catch((error) => {
        if (!active) return
        setConversationError(error.message)
        setMessages([])
      })
      .finally(() => {
        if (active) setMessagesLoading(false)
      })

    return () => {
      active = false
    }
  }, [contactsLoading, loadContacts, selectedContactId])

  useEffect(() => {
    if (!socket) return undefined

    function handleConnect() {
      setConnected(true)
    }

    function handleDisconnect() {
      setConnected(false)
    }

    function handlePresenceChange({ userId, online }) {
      setContacts((currentContacts) => currentContacts.map((contact) => (
        contact.id === userId ? { ...contact, online } : contact
      )))
    }

    function handleNewMessage(message) {
      const otherUserId = message.senderId === currentUserId
        ? message.recipientId
        : message.senderId

      if (otherUserId === selectedContactId) {
        setMessages((currentMessages) => (
          currentMessages.some((item) => item.id === message.id)
            ? currentMessages
            : [...currentMessages, message]
        ))
        if (message.recipientId === currentUserId) {
          loadConversation(selectedContactId)
        }
        return
      }

      if (message.recipientId === currentUserId) {
        setContacts((currentContacts) => currentContacts.map((contact) => (
          contact.id === otherUserId
            ? { ...contact, unreadCount: contact.unreadCount + 1 }
            : contact
        )))
      }
    }

    function handleMessagesRead() {
      loadContacts()
    }

    socket.on("connect", handleConnect)
    socket.on("disconnect", handleDisconnect)
    socket.on("presence:update", handlePresenceChange)
    socket.on("chat:message", handleNewMessage)
    socket.on("chat:read", handleMessagesRead)

    return () => {
      socket.off("connect", handleConnect)
      socket.off("disconnect", handleDisconnect)
      socket.off("presence:update", handlePresenceChange)
      socket.off("chat:message", handleNewMessage)
      socket.off("chat:read", handleMessagesRead)
    }
  }, [currentUserId, loadContacts, loadConversation, selectedContactId, socket])

  useEffect(() => {
    if (!messageListRef.current) return
    messageListRef.current.scrollTop = messageListRef.current.scrollHeight
  }, [messages])

  async function handleSendMessage(event) {
    event.preventDefault()
    const content = draft.trim()
    if (!content || !selectedContactId || sending) return

    setSending(true)
    setConversationError("")
    try {
      const result = await sendChatMessage(selectedContactId, content)
      setMessages((currentMessages) => (
        currentMessages.some((message) => message.id === result.data.id)
          ? currentMessages
          : [...currentMessages, result.data]
      ))
      setDraft("")
    } catch (error) {
      setConversationError(error.message)
    } finally {
      setSending(false)
    }
  }

  async function enableBrowserNotifications() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setPushStatus("This browser does not support push notifications.")
      return
    }

    setPushPending(true)
    setPushStatus("")
    try {
      const keyResult = await getPushPublicKey()
      const permission = Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission()
      if (permission !== "granted") {
        setPushStatus("Allow notifications in your browser to enable them here.")
        return
      }

      const registration = await navigator.serviceWorker.register("/service-worker.js")
      let subscription = await registration.pushManager.getSubscription()
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodePublicKey(keyResult.data.publicKey),
        })
      }

      await savePushSubscription(subscription.toJSON())
      setPushEnabled(true)
      setPushStatus("Browser notifications are enabled.")
    } catch (error) {
      setPushStatus(error.message)
    } finally {
      setPushPending(false)
    }
  }

  async function disableBrowserNotifications() {
    setPushPending(true)
    setPushStatus("")
    try {
      const registration = await navigator.serviceWorker.getRegistration("/")
      const subscription = await registration?.pushManager.getSubscription()
      if (subscription) {
        await removePushSubscription(subscription.endpoint)
        await subscription.unsubscribe()
      }
      setPushEnabled(false)
      setPushStatus("Browser notifications are disabled.")
    } catch (error) {
      setPushStatus(error.message)
    } finally {
      setPushPending(false)
    }
  }

  return (
    <main className="session-page chat-page">
      <header className="topbar">
        <Link className="brand" to="/dashboard" aria-label="Dashboard home">
          <span className="brand-mark">T</span>
          <span>terminal<span className="brand-period">.</span></span>
        </Link>
        <nav className="chat-navigation" aria-label="Account navigation">
          <Link to="/dashboard">Overview</Link>
          <Link to="/profile">Profile</Link>
          <button className="dashboard-signout" onClick={onSignOut} type="button">
            Sign out <span aria-hidden="true">↗</span>
          </button>
        </nav>
      </header>

      <div className="chat-content">
        <div className="chat-page-heading">
          <div>
            <p className="dashboard-kicker"><span /> MESSAGES</p>
            <h1>Chat</h1>
          </div>
          <div className={`chat-connection ${isConnected ? "is-connected" : ""}`} role="status">
            <span />
            {isConnected ? "Live" : "Connecting"}
          </div>
        </div>

        <div className="chat-layout">
          <aside className="chat-contacts" aria-label="People">
            <div className="chat-contacts-heading">
              <h2>People</h2>
              <span>{contacts.length}</span>
            </div>
            {contactsLoading ? (
              <p className="chat-empty" role="status">Loading people…</p>
            ) : contactsError ? (
              <div className="chat-load-error">
                <p role="alert">{contactsError}</p>
                <button className="chat-text-button" onClick={loadContacts} type="button">Try again</button>
              </div>
            ) : contacts.length === 0 ? (
              <p className="chat-empty">No verified users to chat with yet.</p>
            ) : (
              <ul className="chat-contact-list">
                {contacts.map((contact) => (
                  <li key={contact.id}>
                    <button
                      className={`chat-contact ${contact.id === selectedContactId ? "is-selected" : ""}`}
                      onClick={() => {
                        setMessagesLoading(true)
                        setMessages([])
                        setConversationError("")
                        setSelectedContactId(contact.id)
                        setSearchParams({ contactId: contact.id })
                      }}
                      type="button"
                    >
                      <span className={`chat-contact-status ${contact.online ? "is-online" : ""}`} />
                      <span className="chat-contact-info">
                        <strong>{contact.name}</strong>
                        <span>{contact.role}</span>
                      </span>
                      {contact.unreadCount > 0 && (
                        <span className="chat-unread-count">{contact.unreadCount}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="chat-notifications">
              {pushEnabled ? (
                <div>
                  <p className="chat-push-status" role="status">Browser notifications enabled</p>
                  <button
                    className="chat-notification-button"
                    disabled={pushPending}
                    onClick={disableBrowserNotifications}
                    type="button"
                  >
                    Turn off notifications
                  </button>
                </div>
              ) : (
                <button
                  className="chat-notification-button"
                  disabled={pushPending}
                  onClick={enableBrowserNotifications}
                  type="button"
                >
                  {pushPending ? "Enabling…" : "Enable browser notifications"}
                </button>
              )}
              {pushStatus && <p className="chat-push-status" role="status">{pushStatus}</p>}
            </div>
          </aside>

          <section className="chat-conversation" aria-label="Conversation">
            {selectedContact ? (
              <>
                <header className="chat-conversation-heading">
                  <div className={`chat-contact-status ${selectedContact.online ? "is-online" : ""}`} />
                  <div>
                    <h2>{selectedContact.name}</h2>
                    <p>{selectedContact.online ? "Online" : "Offline"} · {selectedContact.role}</p>
                  </div>
                </header>

                <div className="chat-message-list" ref={messageListRef} aria-live="polite">
                  {messagesLoading ? (
                    <p className="chat-empty" role="status">Loading messages…</p>
                  ) : messages.length === 0 ? (
                    <p className="chat-empty">No messages yet. Start the conversation.</p>
                  ) : messages.map((message) => {
                    const isOwnMessage = message.senderId === currentUserId
                    return (
                      <div
                        className={`chat-message ${isOwnMessage ? "is-own-message" : ""}`}
                        key={message.id}
                      >
                        <p>{message.content}</p>
                        <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                      </div>
                    )
                  })}
                </div>

                {conversationError && <p className="chat-error" role="alert">{conversationError}</p>}
                <form className="chat-compose" onSubmit={handleSendMessage}>
                  <label className="visually-hidden" htmlFor="chat-message">Message</label>
                  <textarea
                    id="chat-message"
                    maxLength={4000}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder={`Message ${selectedContact.name}`}
                    required
                    rows={2}
                    value={draft}
                  />
                  <button className="button button-primary" disabled={sending || !draft.trim()} type="submit">
                    {sending ? "Sending…" : "Send"}
                  </button>
                </form>
              </>
            ) : (
              <div className="chat-no-selection">
                <h2>{contactsLoading ? "Loading chat…" : "Choose someone to chat with"}</h2>
                <p>Pick a person from the list to see your conversation.</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}

export default ChatPage
