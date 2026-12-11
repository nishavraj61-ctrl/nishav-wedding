import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import InvitationPage from './pages/InvitationPage';
import InvitePage from './pages/InvitePage';
import MemoriesPage from './pages/MemoriesPage';

// The admin area is loaded only when /admin is opened, so guests download less.
const AdminPage = lazy(() => import('./pages/AdminPage'));

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<InvitationPage />} />
      <Route path="/invite/:token" element={<InvitePage />} />
      <Route
        path="/admin"
        element={
          <Suspense fallback={<div className="min-h-screen bg-ivory-100" />}>
            <AdminPage />
          </Suspense>
        }
      />
      <Route
        path="/admin/guests"
        element={
          <Suspense fallback={<div className="min-h-screen bg-ivory-100" />}>
            <AdminPage view="guests" />
          </Suspense>
        }
      />
      <Route
        path="/admin/media"
        element={
          <Suspense fallback={<div className="min-h-screen bg-ivory-100" />}>
            <AdminPage view="media" />
          </Suspense>
        }
      />
      <Route path="/memories" element={<MemoriesPage />} />
      <Route
        path="/admin/memories"
        element={
          <Suspense fallback={<div className="min-h-screen bg-ivory-100" />}>
            <AdminPage view="memories" />
          </Suspense>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
