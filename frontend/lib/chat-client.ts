import { io, Socket } from 'socket.io-client';
import { getToken } from './auth';

export const GATEWAY_URL = (
  process.env.NEXT_PUBLIC_GATEWAY_URL ||
  process.env.NEXT_PUBLIC_API_GATEWAY_URL ||
  'http://localhost:4000'
).replace(/\/+$/, '');

export interface ChatRoom {
  id?: string;
  _id: string;
  name: string;
  ticketId?: string;
  participants?: string[];
  status?: 'open' | 'closed';
  updatedAt?: string;
}

export interface ChatMessage {
  id?: string;
  _id: string;
  roomId: string;
  sender: string;
  senderRole?: 'customer' | 'agent' | 'system';
  content: string;
  createdAt?: string;
}

function buildAuthHeaders(token?: string | null): HeadersInit {
  const resolved = token ?? getToken();
  return resolved ? { Authorization: `Bearer ${resolved}` } : {};
}

export async function fetchRooms(token?: string | null): Promise<ChatRoom[]> {
  const res = await fetch(`${GATEWAY_URL}/api/chat/rooms`, {
    cache: 'no-store',
    headers: buildAuthHeaders(token),
  });
  if (!res.ok) {
    throw new Error(`Failed to load chat rooms (${res.status})`);
  }
  return res.json();
}

export async function createChatRoom(
  payload: {
    name: string;
    ticketId?: string;
    participants?: string[];
  },
  token?: string | null,
): Promise<ChatRoom> {
  const res = await fetch(`${GATEWAY_URL}/api/chat/rooms`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeaders(token),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Failed to create chat room (${res.status})`);
  }
  return res.json();
}

export function createChatSocket(token?: string | null): Socket {
  const resolved = token ?? getToken();
  return io(GATEWAY_URL, {
    path: '/ws/chat/socket.io',
    transports: ['websocket', 'polling'],
    autoConnect: true,
    auth: resolved ? { token: resolved } : undefined,
    query: resolved ? { token: resolved } : undefined,
  });
}

export async function getOrCreateRoomByTicket(
  ticketId: string,
  token?: string | null,
): Promise<ChatRoom> {
  const res = await fetch(
    `${GATEWAY_URL}/api/chat/rooms/by-ticket/${encodeURIComponent(ticketId)}`,
    {
      method: 'POST',
      cache: 'no-store',
      headers: buildAuthHeaders(token),
    },
  );
  if (!res.ok) {
    throw new Error(`Failed to open ticket chat room (${res.status})`);
  }
  return res.json();
}