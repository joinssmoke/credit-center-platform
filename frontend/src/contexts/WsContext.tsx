import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  ReactNode,
} from 'react';
import { Message } from '../types';

interface WsContextValue {
  connected: boolean;
  sendMessage: (clientId: string, text: string, file?: Message['file'], replyTo?: string) => void;
  editMessage: (id: string, text: string) => void;
  deleteMessage: (id: string) => void;
  sendTyping: (clientId: string) => void;
  markReadAll: (clientId: string) => void;
  onNewMessage: (handler: (msg: Message) => void) => () => void;
  onMessageUpdated: (handler: (msg: Message) => void) => () => void;
  onMessageDeleted: (handler: (payload: { id: string; clientId: string }) => void) => () => void;
  onTyping: (handler: (payload: { clientId: string; sender: string }) => void) => () => void;
  onReadUpdated: (handler: (payload: { clientId: string }) => void) => () => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onOfferUpdated: (handler: (data: any) => void) => () => void;
}

const WsContext = createContext<WsContextValue | null>(null);

type Handler = (...args: unknown[]) => void;
type HandlersMap = Record<string, Set<Handler>>;

export function WsProvider({ token, children }: { token: string; children: ReactNode }): JSX.Element {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const handlersRef = useRef<HandlersMap>({});
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>();
  const mountedRef = useRef(true);

  const emit = useCallback((event: string, ...args: unknown[]) => {
    const handlers = handlersRef.current[event];
    if (handlers) handlers.forEach((h) => h(...args));
  }, []);

  const subscribe = useCallback(
    <T,>(event: string, handler: (arg: T) => void) => {
      if (!handlersRef.current[event]) handlersRef.current[event] = new Set();
      handlersRef.current[event].add(handler as Handler);
      return () => {
        handlersRef.current[event]?.delete(handler as Handler);
      };
    },
    []
  );

  const connect = useCallback(() => {
    if (!mountedRef.current) return;

    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const host = import.meta.env.DEV ? 'localhost:3001' : window.location.host;
    const ws = new WebSocket(`${protocol}://${host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth', payload: { token } }));
    };

    ws.onmessage = (event) => {
      let data: { type: string; payload: unknown };
      try { data = JSON.parse(event.data); } catch { return; }

      const { type, payload } = data;

      if (type === 'auth:ok') { setConnected(true); return; }
      if (type === 'auth:error') { console.error('WS auth error'); return; }
      if (type === 'message:new') emit('message:new', payload);
      if (type === 'message:updated') emit('message:updated', payload);
      if (type === 'message:deleted') emit('message:deleted', payload);
      if (type === 'typing') emit('typing', payload);
      if (type === 'read:updated') emit('read:updated', payload);
    };

    ws.onclose = () => {
      setConnected(false);
      if (mountedRef.current) {
        reconnectTimer.current = setTimeout(connect, 3000);
      }
    };

    ws.onerror = () => ws.close();
  }, [token, emit]);

  useEffect(() => {
    mountedRef.current = true;
    connect();
    return () => {
      mountedRef.current = false;
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((payload: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const sendMessage = useCallback(
    (clientId: string, text: string, file?: Message['file'], replyTo?: string) =>
      send({ type: 'message:send', payload: { clientId, text, file, replyTo } }),
    [send]
  );

  const editMessage = useCallback(
    (id: string, text: string) => send({ type: 'message:edit', payload: { id, text } }),
    [send]
  );

  const deleteMessage = useCallback(
    (id: string) => send({ type: 'message:delete', payload: { id } }),
    [send]
  );

  const sendTyping = useCallback(
    (clientId: string) => send({ type: 'typing', payload: { clientId } }),
    [send]
  );

  const markReadAll = useCallback(
    (clientId: string) => send({ type: 'read:all', payload: { clientId } }),
    [send]
  );

  const onNewMessage = useCallback(
    (handler: (msg: Message) => void) => subscribe('message:new', handler),
    [subscribe]
  );
  const onMessageUpdated = useCallback(
    (handler: (msg: Message) => void) => subscribe('message:updated', handler),
    [subscribe]
  );
  const onMessageDeleted = useCallback(
    (handler: (payload: { id: string; clientId: string }) => void) =>
      subscribe('message:deleted', handler),
    [subscribe]
  );
  const onTyping = useCallback(
    (handler: (payload: { clientId: string; sender: string }) => void) =>
      subscribe('typing', handler),
    [subscribe]
  );
  const onReadUpdated = useCallback(
    (handler: (payload: { clientId: string }) => void) =>
      subscribe('read:updated', handler),
    [subscribe]
  );
  const onOfferUpdated = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (handler: (data: any) => void) =>
      subscribe('offer:updated', handler),
    [subscribe]
  );

  return (
    <WsContext.Provider
      value={{
        connected,
        sendMessage,
        editMessage,
        deleteMessage,
        sendTyping,
        markReadAll,
        onNewMessage,
        onMessageUpdated,
        onMessageDeleted,
        onTyping,
        onReadUpdated,
        onOfferUpdated,
      }}
    >
      {children}
    </WsContext.Provider>
  );
}

export function useWs() {
  const ctx = useContext(WsContext);
  if (!ctx) throw new Error('useWs must be inside WsProvider');
  return ctx;
}
