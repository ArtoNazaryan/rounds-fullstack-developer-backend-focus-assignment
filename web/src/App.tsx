import type { ReactElement } from 'react';
import { Route, Routes } from 'react-router';
import { AppLayout } from './components/AppLayout';
import { CompetitorListPage } from './pages/CompetitorListPage';
import { CompetitorTimelinePage } from './pages/CompetitorTimelinePage';
import { NotFoundPage } from './pages/NotFoundPage';

export function App(): ReactElement {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<CompetitorListPage />} />
        <Route path="competitors/:id" element={<CompetitorTimelinePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
