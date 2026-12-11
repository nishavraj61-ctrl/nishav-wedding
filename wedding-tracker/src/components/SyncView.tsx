import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Loader2, LogOut, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { db } from '../lib/db';
import { useApp } from '../lib/app';
import type { Attendance, Guest, OutboxOp, SettingsDoc } from '../types';
import { btnGhost, btnPrimary, btnSmall, Card, Field, Header, inputCls } from './ui';
import { getLang, tr as t } from '../lib/i18n';

function describe(op: OutboxOp): { title: string; mine: string; cloud: string } {
  const show = (v: unknown) => (v === null || v === undefined ? t('हटाइएको') : String(v));
  if (op.kind === 'guest-update') {
    const m = op.payload as Guest;
    const c = op.cloudCopy as Guest | null;
    const fields: (keyof Guest)[] = ['nameNe', 'salutationNe', 'group', 'phone', 'maxAttendees'];
    const diff = fields.filter((f) => !c || m[f] !== c[f]);
    return { title: `${t('पाहुना')}: ${m.nameNe || m.nameEn}`, mine: diff.map((f) => `${f}: ${show(m[f])}`).join('\n'), cloud: c ? diff.map((f) => `${f}: ${show(c[f])}`).join('\n') : t('cloud मा हटाइएको छ') };
  }
  if (op.kind === 'attendance-set') {
    const m = op.payload as Attendance;
    const c = op.cloudCopy as Attendance | null;
    return { title: t('उपस्थिति'), mine: `${t('आएका')}: ${m.actual}`, cloud: c ? `${t('आएका')}: ${c.actual}` : '—' };
  }
  if (op.kind === 'record-set') {
    const m = op.payload as { data?: Record<string, unknown>; deleted?: boolean };
    const c = op.cloudCopy as { data?: Record<string, unknown>; deleted?: boolean } | null;
    const name = (x: typeof m | null) => String(x?.data?.title ?? x?.data?.name ?? '');
    return { title: `${t('रेकर्ड')}: ${name(m) || op.key}`, mine: m.deleted ? t('लुकाइएको') : `${name(m)} (${t('यो फोनको परिवर्तन')})`, cloud: c ? (c.deleted ? t('लुकाइएको') : `${name(c)} (${t('अर्को ठाउँको परिवर्तन')})`) : t('cloud मा छैन') };
  }
  const m = op.payload as SettingsDoc;
  return { title: `${t('सेटिङ')}: ${m.id}`, mine: t('यो फोनको परिवर्तन'), cloud: t('अर्को ठाउँको परिवर्तन') };
}

export default function SyncView() {
  const app = useApp();
  const conflicts = useLiveQuery(() => db.outbox.where('status').equals('conflict').toArray(), [], []);
  const base = useLiveQuery(() => db.settings.get('app'), []);
  const [url, setUrl] = useState<string | null>(null);
  const [cc, setCc] = useState<string | null>(null);
  const ccSaved = typeof base?.data.defaultCountryCode === 'string' ? base.data.defaultCountryCode : '977';
  const baseUrl = url ?? (typeof base?.data.inviteBaseUrl === 'string' ? base.data.inviteBaseUrl : '');

  return (
    <>
      <Header title={t('Sync र सेटिङ')} sub={app.user?.email} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        <Card title={t('अवस्था')}>
          {!app.cloudMode ? (
            <p className="text-maroon-900/80">{t('डेमो मोड: Firebase जोडिएको छैन। सबै डाटा यही फोनमा मात्र छ र invitation साइटसँग sync हुँदैन।')}</p>
          ) : (
            <ul className="space-y-1 text-maroon-900/85">
              <li className="flex items-center gap-2">{app.online ? <Wifi className="h-4 w-4 text-green-800" aria-hidden="true" /> : <WifiOff className="h-4 w-4 text-crimson-700" aria-hidden="true" />}{app.online ? t('इन्टरनेट छ') : t('इन्टरनेट छैन: परिवर्तन फोनमा सुरक्षित छन्')}</li>
              <li>{t('पठाउन बाँकी:')}<b>{app.pending}</b></li>
              <li>{t('सल्टाउन बाँकी (conflict):')}<b>{app.conflicts}</b></li>
              <li>{t('अन्तिम sync')}: {app.lastSync ? new Date(app.lastSync).toLocaleTimeString(getLang() === 'ne' ? 'ne-NP' : 'en-GB') : '—'}</li>
            </ul>
          )}
          {app.syncError && <p className="mt-2 text-sm text-maroon-900/65">{app.syncError}</p>}
          {app.notAdmin && <p className="mt-2 rounded-xl bg-crimson-600/10 px-3 py-2 text-crimson-700" role="alert">{t('यो खाता admin होइन, त्यसैले डाटा देखिँदैन। admin खाताले लग इन गर्नुहोस्।')}<span className="mt-1 block text-xs opacity-70">{app.notAdminInfo}</span></p>}
          {app.cloudMode && (
            <button type="button" className={`${btnPrimary} mt-3 w-full`} onClick={app.syncNow} disabled={app.syncing || !app.online}>
              {app.syncing ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-5 w-5" aria-hidden="true" />}
              {t('अहिले sync गर्नुहोस्')}
            </button>
          )}
        </Card>

        {conflicts.length > 0 && (
          <Card title={t('दुई ठाउँमा फरक परिवर्तन')}>
            <p className="mb-3 text-sm text-maroon-900/70">{t('एउटै कुरा यो फोन र अर्को ठाउँ (जस्तै invitation admin) दुवैमा फेरिएको छ। केही पनि आफै मेटिएको छैन। कुन राख्ने छान्नुहोस्।')}</p>
            <ul className="space-y-3">
              {conflicts.map((op) => {
                const d = describe(op);
                return (
                  <li key={op.seq} className="rounded-xl border border-crimson-600/30 p-3">
                    <p className="font-semibold">{d.title}</p>
                    <p className="mt-1 whitespace-pre-line text-sm"><b>{t('यो फोन:')}</b> {d.mine}</p>
                    <p className="mt-1 whitespace-pre-line text-sm"><b>Cloud:</b> {d.cloud}</p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" className={btnSmall} onClick={() => void app.resolve(op.seq!, 'mine')}>{t('मेरो राख्नुहोस्')}</button>
                      <button type="button" className={btnSmall} onClick={() => void app.resolve(op.seq!, 'cloud')}>{t('Cloud को राख्नुहोस्')}</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        <Card title={t('Invitation साइटको ठेगाना')}>
          <Field label={t('Link बनाउन चाहिन्छ')} hint={t('जस्तै: https://your-wedding.web.app')}>
            <input className={inputCls} value={baseUrl} onChange={(e) => setUrl(e.target.value)} inputMode="url" autoCapitalize="none" />
          </Field>
          <div className="mt-3">
            <Field label={t('WhatsApp को देश code (नम्बर 0 बाट सुरु भए)')} hint={t('नेपाल 977 · जापान 81। +81… लेखिएको नम्बरमा यो प्रयोग हुँदैन।')}>
              <input className={inputCls} value={cc ?? ccSaved} onChange={(e) => setCc(e.target.value.replace(/\D/g, ''))} inputMode="numeric" />
            </Field>
          </div>
          <button type="button" className={`${btnGhost} mt-3 w-full`} onClick={() => void app.saveSettings('app', { ...(base?.data ?? {}), inviteBaseUrl: baseUrl.trim(), defaultCountryCode: (cc ?? ccSaved).trim() || '977' }).then(() => { setUrl(null); setCc(null); })}>
            {t('सेभ')}
          </button>
        </Card>

        <button type="button" className={`${btnGhost} w-full`} onClick={() => void app.signOut().then(() => window.location.reload())}>
          <LogOut className="h-5 w-5" aria-hidden="true" />
          {t('लग आउट')}
        </button>
      </main>
    </>
  );
}
