import { useEffect, useMemo, type CSSProperties } from 'react';
import { Loader2 } from 'lucide-react';
import AdminDashboard from '../components/admin/AdminDashboard';
import AdminLogin from '../components/admin/AdminLogin';
import GuestsManager from '../components/admin/GuestsManager';
import MediaManager from '../components/admin/MediaManager';
import MemoriesManager from '../components/admin/MemoriesManager';
import AccessDenied from '../components/admin/AccessDenied';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { fontVars } from '../lib/fonts';

export default function AdminPage({ view = 'invitation' }: { view?: 'invitation' | 'guests' | 'media' | 'memories' }) {
  const { user, loading, failed } = useAdminAuth();
  const style = useMemo(() => fontVars({ name: 'tiro', heading: 'tiro', body: 'mukta' }) as CSSProperties, []);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Admin | विवाह निमन्त्रणा';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.title = prevTitle;
      meta.remove();
    };
  }, []);

  return (
    <div style={style} className="font-body">
      {loading ? (
        <div className="flex min-h-screen items-center justify-center bg-ivory-100" role="status">
          <Loader2 className="h-8 w-8 animate-spin text-crimson-700" aria-label="Loading" />
        </div>
      ) : failed ? (
        <div className="flex min-h-screen items-center justify-center bg-ivory-100 px-6 text-center">
          <p className="text-xl text-crimson-700">Login सेवा सुरु हुन सकेन। Firebase settings जाँच्नुहोस्।</p>
        </div>
      ) : user?.denied ? (
        <AccessDenied email={user.email} reason={user.denied} />
      ) : user ? (
        view === 'guests' ? <GuestsManager email={user.demo ? 'Demo admin' : user.email} /> : view === 'media' ? <MediaManager email={user.demo ? 'Demo admin' : user.email} /> : view === 'memories' ? <MemoriesManager email={user.demo ? 'Demo admin' : user.email} side={user.side} full={user.full} /> : <AdminDashboard user={user} />
      ) : (
        <AdminLogin />
      )}
    </div>
  );
}
