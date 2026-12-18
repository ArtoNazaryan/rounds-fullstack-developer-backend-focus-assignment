import type { ReactElement } from 'react';
import { Link, Outlet } from 'react-router';
import { useLiveUpdates } from '../hooks/useLiveUpdates';

export function AppLayout(): ReactElement {
  useLiveUpdates();
  return (
    <main className="page">
      <header className="page-header">
        <Link to="/" className="brand">
          CompetitorPulse
        </Link>
      </header>
      <Outlet />
    </main>
  );
}
