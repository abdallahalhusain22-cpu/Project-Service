'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getStoredUser, getToken, onAuthChange } from '@/lib/auth';
import { scopeTicketsForUser, type Ticket } from '@/lib/tickets-client';
import { TicketCard } from '@/app/tickets/TicketCard';

export function SolvedTicketsClient({ tickets }: { tickets: Ticket[] }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [visibleTickets, setVisibleTickets] = useState<Ticket[]>([]);

  useEffect(() => {
    const sync = () => {
      const token = getToken();
      const user = getStoredUser();
      if (!token) {
        router.replace('/login?next=%2Ftickets%2Fsolved');
        return;
      }
      setVisibleTickets(scopeTicketsForUser(tickets, user));
      setReady(true);
    };

    sync();
    return onAuthChange(sync);
  }, [router, tickets]);

  if (!ready) return <p>Checking session…</p>;

  return (
    <div>
      {visibleTickets.map((ticket) => (
        <TicketCard key={ticket.id} ticket={ticket} />
      ))}
    </div>
  );
}