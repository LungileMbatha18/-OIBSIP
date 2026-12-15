import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { TOKEN_KEY } from './api.js';

/**
 * Subscribes to live order events for the signed-in user (or all orders for admins).
 * `onReconnect` lets pages re-fetch so nothing is missed while the socket was down.
 */
export function useOrderEvents({ onCreated, onUpdated, onReconnect }) {
  const handlers = useRef({});
  handlers.current = { onCreated, onUpdated, onReconnect };

  useEffect(() => {
    const socket = io(import.meta.env.VITE_API_URL || undefined, {
      auth: { token: localStorage.getItem(TOKEN_KEY) },
      transports: ['websocket', 'polling'],
    });
    let first = true;
    socket.on('connect', () => {
      if (!first) handlers.current.onReconnect?.();
      first = false;
    });
    socket.on('order:created', (o) => handlers.current.onCreated?.(o));
    socket.on('order:updated', (o) => handlers.current.onUpdated?.(o));
    return () => socket.disconnect();
  }, []);
}
