import { io } from "socket.io-client"

export function connectChatSocket() {
  return io({
    path: "/api/socket.io",
    withCredentials: true,
    autoConnect: false,
  })
}
