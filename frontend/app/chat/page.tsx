'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type SubmitEvent,
} from 'react';
import { Socket } from 'socket.io-client';
import {
  getStoredUser,
  getToken,
  onAuthChange,
  type User,
} from '@/lib/auth';
import {
  ChatMessage,
  ChatRoom,
  createChatSocket,
  fetchRooms,
  getOrCreateRoomByTicket,
} from '@/lib/chat-client';

function roomIdOf(room: ChatRoom): string {
  return room.id ?? room._id;
}

function messageIdOf(msg: ChatMessage): string {
  return msg.id ?? msg._id;
}

function getUserLabel(user: User | null): string {
  if (!user) return '';
  return user.name || user.email || user.id;
}

function formatUserRoleLabel(role: User['role']): string {
  if (role === 'admin') return 'Admin';
  if (role === 'agent') return 'Support Agent';
  return 'Customer';
}

function ChatPageContent() {
  const searchParams = useSearchParams();
  const ticketIdParam = searchParams.get('ticketId')?.trim() || '';

  const socketRef = useRef<Socket | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const prevMessageCountRef = useRef(0);
  const provisionedTicketRef = useRef<string>('');

  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authToken, setAuthToken] = useState<string | undefined>(undefined);

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string>('');

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');

  const activeRoomIdRef = useRef(activeRoomId);
  useEffect(() => {
    activeRoomIdRef.current = activeRoomId;
  }, [activeRoomId]);

  useEffect(() => {
    const syncAuth = () => {
      setAuthUser(getStoredUser());
      setAuthToken(getToken());
      setAuthReady(true);
    };
    syncAuth();
    return onAuthChange(syncAuth);
  }, []);

  const upsertRoom = useCallback((room: ChatRoom) => {
    const id = roomIdOf(room);
    setRooms((prev) => {
      const filtered = prev.filter((r) => roomIdOf(r) !== id);
      return [room, ...filtered];
    });
    return id;
  }, []);

  const activeRoom = rooms.find((r) => roomIdOf(r) === activeRoomId) || null;
  const isRoomClosed = activeRoom?.status === 'closed';
  const currentUserLabel = getUserLabel(authUser);

  const loadRooms = useCallback(
    async (selectFirstIfEmpty = false) => {
      if (!authToken) return;
      try {
        const list = await fetchRooms(authToken);
        setRooms(list);
        if (selectFirstIfEmpty && list.length > 0 && !ticketIdParam) {
          setActiveRoomId((prev) => prev || roomIdOf(list[0]));
        }
      } catch (err: any) {
        setError(err?.message || 'Could not load rooms');
      }
    },
    [authToken, ticketIdParam],
  );

  useEffect(() => {
    if (!authReady || !authUser || !authToken || !ticketIdParam) return;
    if (provisionedTicketRef.current === ticketIdParam) return;
    provisionedTicketRef.current = ticketIdParam;

    let cancelled = false;
    (async () => {
      try {
        const room = await getOrCreateRoomByTicket(ticketIdParam, authToken);
        if (cancelled) return;
        const id = upsertRoom(room);
        setActiveRoomId(id);
      } catch (err: any) {
        if (cancelled) return;
        setError(err?.message || 'Could not open ticket chat room');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, authUser, authToken, ticketIdParam, upsertRoom]);

  useEffect(() => {
    if (!authReady) return;

    if (!authUser || !authToken) {
      provisionedTicketRef.current = '';
      setRooms([]);
      setActiveRoomId('');
      setMessages([]);
      setTypingUsers([]);
      setConnected(false);
      socketRef.current?.disconnect();
      socketRef.current = null;
      return;
    }

    let cancelled = false;
    setError('');
    void loadRooms(true);

    const socket = createChatSocket(authToken);
    socketRef.current = socket;

    socket.on('connect', () => {
      if (cancelled) return;
      setConnected(true);
      setError('');
      if (activeRoomIdRef.current) {
        socket.emit('room:join', { roomId: activeRoomIdRef.current });
      }
    });

    socket.on('disconnect', () => {
      if (cancelled) return;
      setConnected(false);
    });

    socket.on('connect_error', () => {
      if (cancelled) return;
      setConnected(false);
      setError('Unable to connect to live chat via API Gateway.');
    });

    socket.on('error', (err: unknown) => {
      if (cancelled) return;
      const message =
        typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message?: unknown }).message ?? 'Chat error')
          : 'Chat authorization failed.';
      setError(message);
    });

    socket.on('room:history', (history: ChatMessage[]) => {
      if (cancelled) return;
      setMessages(Array.isArray(history) ? history : []);
    });

    socket.on('message:new', (msg: ChatMessage) => {
      if (cancelled) return;
      const msgId = messageIdOf(msg);
      setMessages((prev) => {
        if (prev.some((m) => messageIdOf(m) === msgId)) return prev;
        return [...prev, msg];
      });
    });

    socket.on(
      'typing:update',
      (payload: { roomId: string; user: string; isTyping: boolean }) => {
        if (cancelled) return;
        if (payload.roomId && payload.roomId !== activeRoomIdRef.current) return;
        setTypingUsers((prev) => {
          const withoutUser = prev.filter((u) => u !== payload.user);
          return payload.isTyping && payload.user
            ? [...withoutUser, payload.user]
            : withoutUser;
        });
      },
    );

    return () => {
      cancelled = true;
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      socket.disconnect();
      socketRef.current = null;
    };
  }, [authReady, authUser, authToken, loadRooms]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !activeRoomId || !authToken) return;

    setMessages([]);
    setTypingUsers([]);
    prevMessageCountRef.current = 0;

    socket.emit('room:join', { roomId: activeRoomId });

    return () => {
      socket.emit('room:leave', { roomId: activeRoomId });
    };
  }, [activeRoomId, authToken]);

  useEffect(() => {
    const prevCount = prevMessageCountRef.current;
    prevMessageCountRef.current = messages.length;

    if (messages.length > prevCount) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, activeRoomId]);

  function emitTyping(isTyping: boolean) {
    const socket = socketRef.current;
    if (!socket || !activeRoomId || isRoomClosed) return;
    socket.emit('typing:update', { roomId: activeRoomId, isTyping });
  }

  function handleDraftChange(value: string) {
    setDraft(value);
    if (!activeRoomId || isRoomClosed) return;
    emitTyping(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => emitTyping(false), 1500);
  }

  function handleSendMessage(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = draft.trim();
    const socket = socketRef.current;
    if (!trimmed || !socket || !activeRoomId || isRoomClosed) return;

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    emitTyping(false);

    socket.emit('message:send', {
      roomId: activeRoomId,
      content: trimmed,
    });

    setDraft('');
  }

  if (!authReady) {
    return (
      <main className="chat-page">
        <p className="chat-empty">Checking session...</p>
      </main>
    );
  }

  if (!authUser || !authToken) {
    return (
      <main className="chat-page">
        <div className="chat-card chat-empty-state">
          <h1>Sign in required</h1>
          <p className="chat-subtitle">
            Please log in through the portal to access support chat rooms.
          </p>
          <Link href="/login" className="btn-primary">
            Go to Login
          </Link>
        </div>
      </main>
    );
  }

  const otherTypingUsers = typingUsers.filter(
    (u) => u !== currentUserLabel && u !== authUser?.email,
  );

  return (
    <main className="chat-page">
      <header className="chat-header">
        <div>
          <h1>Live Support Chat</h1>
          <p className="chat-subtitle">
            Real-time room messaging and typing indicators via API Gateway.
          </p>
        </div>
        <div className="chat-header-controls">
          <span
            className={`status-badge ${connected ? 'status-online' : 'status-offline'}`}
          >
            {connected ? 'Connected' : 'Disconnected'}
          </span>
          <span className="chat-user-pill">{currentUserLabel}</span>
          <span className="chat-role-tag">
            {formatUserRoleLabel(authUser.role)}
          </span>
        </div>
      </header>

      {error && <p className="auth-error">{error}</p>}

      <div className="chat-layout">
        <aside className="chat-sidebar">
          <div className="chat-card">
            <h2>Ticket Rooms</h2>

            <div className="chat-room-list">
              {rooms.length === 0 ? (
                <p className="chat-empty">
                  No ticket rooms yet. Open a room from your tickets.
                </p>
              ) : (
                rooms.map((room) => {
                  const id = roomIdOf(room);
                  const staffHint = room.participants?.find(
                    (p) => p !== currentUserLabel && p !== authUser.email,
                  );

                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveRoomId(id)}
                      className={`chat-room-item ${
                        id === activeRoomId ? 'is-active' : ''
                      }`}
                    >
                      <div className="chat-room-title">{room.name}</div>
                      <div className="chat-room-meta">
                        {room.ticketId ? `Ticket #${room.ticketId}` : 'Ticket'} ·{' '}
                        {room.status || 'open'}
                      </div>
                      {staffHint && (
                        <div className="chat-room-meta">Member: {staffHint}</div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        <section className="chat-card chat-thread-card">
          {activeRoom ? (
            <>
              <div className="chat-thread-header">
                <div>
                  <h2>{activeRoom.name}</h2>
                  <p className="chat-room-meta">
                    Room ID: {roomIdOf(activeRoom)}
                    {activeRoom.ticketId ? ` · Ticket #${activeRoom.ticketId}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void loadRooms(false)}
                >
                  Refresh Rooms
                </button>
              </div>

              <div className="chat-messages">
                {messages.length === 0 ? (
                  <p className="chat-empty">
                    No messages in this room yet. Start the conversation below.
                  </p>
                ) : (
                  messages.map((msg) => {
                    const isSelf =
                      msg.sender === authUser.name ||
                      msg.sender === authUser.email ||
                      msg.sender === authUser.id;
                    return (
                      <div
                        key={messageIdOf(msg)}
                        className={`chat-message ${
                          isSelf ? 'is-self' : 'is-other'
                        }`}
                      >
                        <div className="chat-message-meta">
                          <strong>{msg.sender}</strong>
                          {msg.senderRole && (
                            <span className="chat-role-tag">
                              {msg.senderRole === 'customer' ? 'Customer' : 'Agent'}
                            </span>
                          )}
                          {msg.createdAt && (
                            <span>
                              {new Date(msg.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                        </div>
                        <div className="chat-message-body">{msg.content}</div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <div className="chat-typing-bar">
                {otherTypingUsers.length > 0 && (
                  <span>
                    {otherTypingUsers.join(', ')}{' '}
                    {otherTypingUsers.length === 1 ? 'is' : 'are'} typing...
                  </span>
                )}
              </div>

              <form onSubmit={handleSendMessage} className="chat-composer">
                <input
                  type="text"
                  placeholder={
                    isRoomClosed
                      ? 'This ticket is solved; chat is read-only.'
                      : 'Write a support message...'
                  }
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  disabled={!connected || !activeRoomId || isRoomClosed}
                />
                <button
                  type="submit"
                  disabled={
                    !connected || !activeRoomId || isRoomClosed || !draft.trim()
                  }
                >
                  Send
                </button>
              </form>
            </>
          ) : (
            <div className="chat-empty-state">
              <p>Select a ticket room on the left to chat.</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <main className="chat-page">
          <p className="chat-empty">Loading chat...</p>
        </main>
      }
    >
      <ChatPageContent />
    </Suspense>
  );
}