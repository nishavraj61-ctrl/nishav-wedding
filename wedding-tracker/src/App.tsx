import { useCallback, useEffect, useRef, useState } from 'react';
import { useEdgeSwipeBack } from './lib/useEdgeSwipeBack';
import { ArrowLeft, Eye, FileText, LayoutDashboard, MoreHorizontal, Palette, Send, Users, UsersRound, Wallet, BarChart3, type LucideIcon } from 'lucide-react';
import { useApp } from './lib/app';
import { useLang } from './lib/i18n';
import type { InviteTab, ManageTab, MoreTarget } from './lib/nav';
import AccessDenied from './components/AccessDenied';
import AttendanceView from './components/AttendanceView';
import CateringView from './components/CateringView';
import Dashboard from './components/Dashboard';
import DesignView from './components/DesignView';
import EntryView from './components/EntryView';
import EventsView from './components/EventsView';
import GuestsView from './components/GuestsView';
import InfoView from './components/InfoView';
import InviteOverview from './components/InviteOverview';
import type { ListKind } from './components/GuestStatusList';
import Login from './components/Login';
import MoneyView from './components/MoneyView';
import MoreView from './components/MoreView';
import PreviewView from './components/PreviewView';
import ReportsView from './components/ReportsView';
import SendView from './components/SendView';
import ShoppingView from './components/ShoppingView';
import SyncView from './components/SyncView';
import TeamView from './components/TeamView';
import TopBar, { type Dash } from './components/TopBar';
import VendorsView from './components/VendorsView';

interface Tab<T extends string> { id: T; label: string; icon: LucideIcon }
const INVITE_TABS: Tab<InviteTab>[] = [
  { id: 'overview', label: 'सारांश', icon: BarChart3 },
  { id: 'guests', label: 'पाहुना', icon: Users },
  { id: 'send', label: 'पठाउनुहोस्', icon: Send },
  { id: 'info', label: 'जानकारी', icon: FileText },
  { id: 'preview', label: 'Preview', icon: Eye },
  { id: 'design', label: 'डिजाइन', icon: Palette },
];
const MANAGE_TABS: Tab<ManageTab>[] = [
  { id: 'home', label: 'ड्यासबोर्ड', icon: LayoutDashboard },
  { id: 'team', label: 'टिम', icon: UsersRound },
  { id: 'guests', label: 'पाहुना', icon: Users },
  { id: 'money', label: 'खर्च', icon: Wallet },
  { id: 'more', label: 'अरू', icon: MoreHorizontal },
];

function BottomNav<T extends string>({ tabs, current, onPick, badge }: { tabs: Tab<T>[]; current: T; onPick: (t: T) => void; badge?: { id: T; text: string } }) {
  const { t } = useLang();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-gold-500/50 bg-ivory-50/95 pb-[env(safe-area-inset-bottom)] backdrop-blur" aria-label={t('मुख्य मेनु')}>
      <ul className="mx-auto grid max-w-2xl" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((x) => {
          const Icon = x.icon;
          const on = current === x.id;
          return (
            <li key={x.id}>
              <button type="button" onClick={() => onPick(x.id)} aria-current={on ? 'page' : undefined} className={`relative flex min-h-16 w-full flex-col items-center justify-center gap-0.5 text-[11px] ${on ? 'font-semibold text-crimson-700' : 'text-maroon-900/65'}`}>
                <Icon className="h-6 w-6" aria-hidden="true" />
                {t(x.label)}
                {badge && badge.id === x.id && badge.text && <span className="absolute right-3 top-1.5 rounded-full bg-crimson-700 px-1.5 text-[10px] text-ivory-50">{badge.text}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default function App() {
  const app = useApp();
  const { t } = useLang();
  const [dash, setDash] = useState<Dash>('entry');
  const [iTab, setITab] = useState<InviteTab>('overview');
  const [mTab, setMTab] = useState<ManageTab>('home');
  const [sub, setSub] = useState<MoreTarget | null>(null);
  const [list, setList] = useState<ListKind | null>(null);

  // How deep the person is: 0 main screen, 1 a dashboard, 2 a tab, 3 a page inside "More".
  const depth = dash === 'entry' ? 0 : 1 + (dash === 'invite' ? (iTab !== 'overview' ? 1 : 0) + (iTab === 'overview' && list ? 1 : 0) : (mTab !== 'home' ? 1 : 0) + (mTab === 'more' && sub ? 1 : 0));
  const applyLevel = useCallback((lvl: number) => {
    if (lvl <= 0) setDash('entry');
    else if (lvl === 1) {
      setITab('overview');
      setMTab('home');
      setSub(null);
      setList(null);
    } else if (lvl === 2) {
      setSub(null);
      setList(null);
    }
  }, []);
  // The browser's Back button, the edge swipe and the in-app buttons all share one history, with no extra or looping entries.
  const pushed = useRef(0);
  useEffect(() => {
    try {
      window.history.replaceState({ lvl: 0 }, '');
    } catch {
      /* history blocked: in-app buttons still work */
    }
    const onPop = (e: PopStateEvent) => {
      const lvl = (e.state as { lvl?: number } | null)?.lvl ?? 0;
      pushed.current = lvl;
      applyLevel(lvl);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [applyLevel]);
  useEffect(() => {
    try {
      if (depth > pushed.current) {
        for (let l = pushed.current + 1; l <= depth; l++) window.history.pushState({ lvl: l }, '');
        pushed.current = depth;
      } else if (depth < pushed.current) {
        const back = pushed.current - depth;
        pushed.current = depth;
        window.history.go(-back);
      }
    } catch {
      pushed.current = depth;
    }
  }, [depth]);
  useEdgeSwipeBack(() => {
    if (depth > 0) window.history.back();
  });
  if (app.user === undefined) return <div className="min-h-screen bg-ivory-100" role="status" aria-label="Loading" />;
  if (app.user === null) return <Login onDone={() => window.location.reload()} />;
  if (app.user.denied) return <AccessDenied reason={app.user.denied} email={app.user.email} />;

  const alert = app.conflicts > 0 ? `${app.conflicts} conflict` : app.pending > 0 ? `${app.pending}` : '';
  const goManage = (tab: ManageTab, s: MoreTarget | null = null) => {
    setDash('manage');
    setMTab(tab);
    setSub(s);
  };

  return (
    <div className={dash === 'entry' ? 'min-h-screen' : 'pb-nav min-h-screen'}>
      <TopBar dash={dash} go={setDash} />

      {dash === 'entry' && <EntryView go={setDash} settings={() => goManage('more', 'sync')} />}

      {dash === 'invite' && (
        <>
          {iTab === 'overview' && <InviteOverview list={list} setList={setList} />}
          {iTab === 'guests' && <GuestsView />}
          {iTab === 'send' && <SendView />}
          {iTab === 'info' && <InfoView onDesign={() => setITab('design')} />}
          {iTab === 'preview' && <PreviewView />}
          {iTab === 'design' && <DesignView />}
          <BottomNav tabs={INVITE_TABS} current={iTab} onPick={(x) => { setITab(x); setList(null); }} />
        </>
      )}

      {dash === 'manage' && (
        <>
          {mTab === 'home' && <Dashboard go={goManage} goInvite={(l) => { setList(l); setITab('overview'); setDash('invite'); }} />}
          {mTab === 'team' && <TeamView />}
          {mTab === 'guests' && <GuestsView />}
          {mTab === 'money' && <MoneyView />}
          {mTab === 'more' && !sub && <MoreView go={setSub} />}
          {mTab === 'more' && sub && (
            <>
              <button type="button" onClick={() => setSub(null)} className="flex min-h-11 w-full items-center gap-1.5 bg-maroon-950 px-4 text-sm text-gold-300"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('अरू')}</button>
              {sub === 'attend' && <AttendanceView />}
              {sub === 'food' && <CateringView />}
              {sub === 'vendors' && <VendorsView />}
              {sub === 'events' && <EventsView />}
              {sub === 'shop' && <ShoppingView />}
              {sub === 'reports' && <ReportsView />}
              {sub === 'sync' && <SyncView />}
            </>
          )}
          <BottomNav tabs={MANAGE_TABS} current={mTab} onPick={(x) => { setMTab(x); setSub(null); }} badge={{ id: 'more', text: alert }} />
        </>
      )}
    </div>
  );
}
