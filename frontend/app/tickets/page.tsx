import Link from 'next/link';
import { requireServerToken } from '@/lib/require-auth';
import { fetchTickets } from '@/lib/tickets-client';
import { TicketsBoard } from '@/app/tickets/TicketsBoard';

export const dynamic = 'force-dynamic';

export default async function OpenTicketsPage() {
  const token = await requireServerToken('/tickets');
  const initialTickets = await fetchTickets('open', token, {
    cache: 'no-store',
  });

  return (
    <main className="tickets-page">
      <header className="tickets-header">
        <div>
          <h1>Open Tickets</h1>
          <p className="tickets-subtitle">
            Tickets that are still active or awaiting resolution.
          </p>
        </div>

        <div className="tickets-header-actions">
          <Link href="/tickets/solved" className="btn tickets-secondary-link">
            Solved tickets
          </Link>
        </div>
      </header>

      <TicketsBoard initialTickets={initialTickets} status="open" />
    </main>
  );
}