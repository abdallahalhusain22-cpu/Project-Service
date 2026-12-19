import Link from 'next/link';
import { requireServerToken } from '@/lib/require-auth';
import { fetchTickets } from '@/lib/tickets-client';
import { TicketsBoard } from '@/app/tickets/TicketsBoard';

export const dynamic = 'force-dynamic';

export default async function SolvedTicketsPage() {
  const token = await requireServerToken('/tickets/solved');
  const initialTickets = await fetchTickets('solved', token, {
    cache: 'no-store',
  });

  return (
    <main className="tickets-page">
      <header className="tickets-header">
        <div>
          <h1>Solved Tickets</h1>
          <p className="tickets-subtitle">
            Tickets that have already been resolved.
          </p>
        </div>

        <div className="tickets-header-actions">
          <Link href="/tickets" className="btn tickets-secondary-link">
            Open tickets
          </Link>
        </div>
      </header>

      <TicketsBoard initialTickets={initialTickets} status="solved" />
    </main>
  );
}