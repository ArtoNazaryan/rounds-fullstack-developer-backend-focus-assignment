import type { ReactElement } from 'react';
import { Link, Outlet } from 'react-router';

export function AppLayout(): ReactElement {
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
