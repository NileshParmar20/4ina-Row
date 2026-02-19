import { useEffect, useRef, useCallback } from "react";
import { io } from "socket.io-client";
import useAuthStore from "../stores/authStore";

let socketInstance = null;

/**
 * useSocket – returns a stable socket singleton tied to the current auth token.
 * Call once at the app level; pass the instance to child components.
 */
export function useSocket() {
  const token = useAuthStore((s) => s.token);
  const socketRef = useRef(null);

  useEffect(() => {
    if (!token) {
      if (socketInstance) {
        socketInstance.disconnect();
        socketInstance = null;
      }
      return;
    }

    if (!socketInstance || !socketInstance.connected) {
      socketInstance = io(import.meta.env.VITE_WS_URL || "http://localhost:3001", {
        auth: { token },
        transports: ["websocket"],
        reconnectionAttempts: 5,
        reconnectionDelay:    1_000,
      });

      socketInstance.on("connect",       () => console.log("[Socket] connected",    socketInstance.id));
      socketInstance.on("disconnect",    (r) => console.log("[Socket] disconnected", r));
      socketInstance.on("connect_error", (e) => console.error("[Socket] error",     e.message));
    }

    socketRef.current = socketInstance;

    return () => {
      // Only disconnect on token change (logout), not re-renders
    };
  }, [token]);

  const emit = useCallback((event, data) => {
    socketInstance?.emit(event, data);
  }, []);

  const on = useCallback((event, handler) => {
    socketInstance?.on(event, handler);
    return () => socketInstance?.off(event, handler);
  }, []);

  return { socket: socketRef.current, emit, on };
}

export function getSocket() {
  return socketInstance;
}
