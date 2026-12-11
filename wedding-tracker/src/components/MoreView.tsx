import { useLiveQuery } from 'dexie-react-hooks';
import { BarChart3, CalendarDays, ClipboardCheck, ChevronRight, RefreshCw, ShoppingBag, Store, Utensils, Undo2, type LucideIcon } from 'lucide-react';
import { db } from '../lib/db';
import { useApp } from '../lib/app';
import { useLang } from '../lib/i18n';
import type { MoreTarget } from '../lib/nav';
import { Card, Header, btnSmall } from './ui';


const ITEMS: { id: MoreTarget; label: string; sub: string; icon: LucideIcon }[] = [
  { id: 'attend', label: 'उपस्थिति (विवाहको दिन)', sub: 'को कति जना आए', icon: ClipboardCheck },
  { id: 'food', label: 'खानाको हिसाब', sub: 'कति जनाको कति सामान', icon: Utensils },
  { id: 'vendors', label: 'Vendor र Booking', sub: 'हल, क्याटरिङ, फोटोग्राफर', icon: Store },
  { id: 'events', label: 'कार्यक्रम', sub: 'मिति, तालिका र तयारीका काम', icon: CalendarDays },
  { id: 'shop', label: 'सपिङ, उपहार र काम', sub: 'सामान, सगुन र deadline', icon: ShoppingBag },
  { id: 'reports', label: 'रिपोर्ट', sub: 'CSV बनाउनुहोस्', icon: BarChart3 },
  { id: 'sync', label: 'Sync र सेटिङ', sub: 'इन्टरनेट, conflict, WhatsApp code, लग आउट', icon: RefreshCw },
];

export default function MoreView({ go }: { go: (t: MoreTarget) => void }) {
  const app = useApp();
  const { t } = useLang();
  const hidden = useLiveQuery(() => db.records.filter((r) => r.deleted === true).toArray(), [], []);
  const label = (r: (typeof hidden)[number]) => String(r.data.title ?? r.data.name ?? r.id);
  return (
    <>
      <Header title={t('अरू')} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        <ul className="space-y-2">
          {ITEMS.map((i) => {
            const Icon = i.icon;
            const badge = i.id === 'sync' ? (app.conflicts > 0 ? `${app.conflicts} conflict` : app.pending > 0 ? t('{n} बाँकी', { n: app.pending }) : '') : '';
            return (
              <li key={i.id}>
                <button type="button" onClick={() => go(i.id)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-gold-500/50 bg-white px-4 text-left">
                  <Icon className="h-6 w-6 shrink-0 text-crimson-700" aria-hidden="true" />
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{t(i.label)}</span><span className="block truncate text-sm text-maroon-900/60">{t(i.sub)}</span></span>
                  {badge && <span className="rounded-full bg-crimson-700 px-2 py-0.5 text-xs text-ivory-50">{badge}</span>}
                  <ChevronRight className="h-5 w-5 text-gold-600" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
        {hidden.length > 0 && (
          <Card title={t('लुकाइएका (फर्काउन सकिने)')}>
            <ul className="space-y-2">
              {hidden.map((r) => (
                <li key={r.key} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate">{label(r)}</span>
                  <button type="button" className={btnSmall} onClick={() => void app.saveRecord(r.col, r.id, r.data, false)}><Undo2 className="h-4 w-4" aria-hidden="true" />{t('फर्काउनुहोस्')}</button>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </main>
    </>
  );
}
