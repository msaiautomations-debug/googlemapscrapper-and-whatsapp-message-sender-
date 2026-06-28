import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'

const BASE = import.meta.env.VITE_BACKEND_URL || ''

export function useSocket() {
  const socketRef = useRef(null)
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    socketRef.current = io(BASE, { transports: ['websocket', 'polling'] })
    socketRef.current.on('connect', () => setConnected(true))
    socketRef.current.on('disconnect', () => setConnected(false))

    return () => {
      socketRef.current?.disconnect()
    }
  }, [])

  const on = (event, cb) => {
    socketRef.current?.on(event, cb)
    return () => socketRef.current?.off(event, cb)
  }

  const off = (event, cb) => socketRef.current?.off(event, cb)

  return { socket: socketRef.current, connected, on, off }
}
