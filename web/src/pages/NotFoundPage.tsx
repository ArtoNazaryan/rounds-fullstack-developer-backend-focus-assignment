import type { ReactElement } from 'react';
import { Link } from 'react-router';

export function NotFoundPage(): ReactElement {
  return (
    <p>
      Page not found. <Link to="/">Back to competitors</Link>
    </p>
  );
}
