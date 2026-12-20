'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Ticket } from '@/lib/tickets-client';

const DESCRIPTION_LIMIT = 200;

type TicketCardProps = {
  ticket: Ticket;
  showChatButton?: boolean;
  onMarkSolved?: (ticketId: string) => Promise<void> | void;
  busy?: boolean;
};

export function TicketCard({
  ticket,
  showChatButton = false,
  onMarkSolved,
  busy = false,
}: TicketCardProps) {
  const [expanded, setExpanded] = useState(false);

  const description = ticket.description?.trim() ?? '';
  const isLong = description.length > DESCRIPTION_LIMIT;
  const visibleDescription = !description
    ? 'No description provided.'
    : expanded || !isLong
      ? description
      : `${description.slice(0, DESCRIPTION_LIMIT).trimEnd()}…`;

  const chatHref = ticket.roomId
    ? `/chat?roomId=${encodeURIComponent(ticket.roomId)}`
    : `/chat?ticketId=${encodeURIComponent(ticket.id)}`;

  return (
    <article className="ticket-card">
      <div className="ticket-card-top">
        <div>
          <h2 className="ticket-title">{ticket.title}</h2>
          <div className="ticket-meta">
            <span>ID: <code>{ticket.id}</code></span>
            <span>Owner: <code>{ticket.ownerId}</code></span>
            {ticket.createdAt && (
              <span>Created: {new Date(ticket.createdAt).toLocaleString()}</span>
            )}
            {ticket.status === 'solved' && ticket.resolvedAt && (
              <span>Solved: {new Date(ticket.resolvedAt).toLocaleString()}</span>
            )}
          </div>
        </div>

        <span
          className={`ticket-status ${
            ticket.status === 'open' ? 'is-open' : 'is-solved'
          }`}
        >
          {ticket.status}
        </span>
      </div>

      <p
        className={`ticket-description ${
          !description ? 'is-empty' : expanded ? 'is-expanded' : ''
        }`}
      >
        {visibleDescription}
      </p>

      {isLong && (
        <button
          type="button"
          className="ticket-toggle-btn"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}

      <div className="ticket-actions">
        {showChatButton && (
          <Link
            href={chatHref}
            className="btn ticket-chat-btn"
            data-stub="ticket-chat-room"
          >
            Open chat room
          </Link>
        )}

        {ticket.status === 'open' && onMarkSolved && (
          <button
            type="button"
            className="ticket-solve-btn"
            disabled={busy}
            onClick={() => onMarkSolved(ticket.id)}
          >
            {busy ? 'Updating…' : 'Mark as solved'}
          </button>
        )}
      </div>
    </article>
  );
}