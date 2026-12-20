'use client';

import { useState } from 'react';
import {
  createTicket,
  markTicketSolved,
  type Ticket,
  type TicketStatus,
} from '@/lib/tickets-client';
import { TicketCard } from '@/app/tickets/TicketCard';
import { getOrCreateRoomByTicket } from '@/lib/chat-client';

type TicketsBoardProps = {
  initialTickets: Ticket[];
  status: TicketStatus;
};

export function TicketsBoard({ initialTickets, status }: TicketsBoardProps) {
  const [tickets, setTickets] = useState<Ticket[]>(initialTickets);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: React.SubmitEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;

    setSubmitting(true);
    setError(null);
    try {
      const created = await createTicket({
        title: trimmedTitle,
        description: description.trim() || undefined,
      });
      
      let ticketWithRoom = created;
      try {
        const room = await getOrCreateRoomByTicket(created.id);
        const roomId = room.id ?? room._id;
        if (roomId) {
          ticketWithRoom = { ...created, roomId };
        }
      } catch {
        // Non-blocking: /chat?ticketId=... will still provision on entry
      }
      
      if (ticketWithRoom.status === status) {
        setTickets((prev) => [ticketWithRoom, ...prev]);
      }

      setTitle('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create ticket.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkSolved(ticketId: string) {
    setBusyTicketId(ticketId);
    setError(null);
    try {
      await markTicketSolved(ticketId);
      setTickets((prev) => prev.filter((t) => t.id !== ticketId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update ticket.');
    } finally {
      setBusyTicketId(null);
    }
  }

  return (
    <section>
      {status === 'open' && (
        <section className="card tickets-create-card">
          <form className="tickets-create-form" onSubmit={handleCreate}>
            <label className="field">
              <span>Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Short summary of the issue"
                required
              />
            </label>

            <label className="field">
              <span>Description</span>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add details or reproduction steps (optional)"
              />
            </label>

            <div className="tickets-form-footer">
              <button type="submit" disabled={submitting}>
                {submitting ? 'Creating…' : 'Create ticket'}
              </button>
            </div>
          </form>
        </section>
      )}

      {error && <p className="error tickets-error">{error}</p>}

      {tickets.length === 0 ? (
        <p className="tickets-empty">
          {status === 'open' ? 'No open tickets.' : 'No solved tickets.'}
        </p>
      ) : (
        <div className="tickets-list">
          {tickets.map((ticket) => (
            <TicketCard
              key={ticket.id}
              ticket={ticket}
              showChatButton={status === 'open'}
              busy={busyTicketId === ticket.id}
              onMarkSolved={status === 'open' ? handleMarkSolved : undefined}
            />
          ))}
        </div>
      )}
    </section>
  );
}