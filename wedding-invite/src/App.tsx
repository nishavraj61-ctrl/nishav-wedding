import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useEdgeSwipeBack } from './hooks/useEdgeSwipeBack';
import InvitationPage from './pages/InvitationPage';
import InvitePage from './pages/InvitePage';
import MemoriesPage from './pages/MemoriesPage';

// The admin area is loaded only when /admin is opened, so guests download less.
const AdminPage = lazy(() => import('./pages/AdminPage'));

/** Same as the browser Back button; inside /admin with no earlier page it goes up one level, elsewhere it stays put. */
function useSwipeBack() {
  const nav = useNavigate();
  const { pathname } = useLocation();
  useEdgeSwipeBack(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) nav(-1);
    else if (/^\/admin\/.+/.test(pathname)) nav('/admin', { replace: true });
  });
}

export default function App() {
  useSwipeBack();
  return (
    <Routes>
      <Route path="/" element={<InvitationPage />} />
      <Route path="/invite/:token" element={<InvitePage />} />
      <Route path="/family/groom" element={<InvitationPage familySide="groom" />} />
      <Route path="/family/bride" element={<InvitationPage familySide="bride" />} />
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
