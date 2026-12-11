import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Trash2 } from 'lucide-react';
import { db } from '../lib/db';
import { useApp } from '../lib/app';
import { defaultCatering, headcount, quantities, readCatering, type CateringSettings } from '../lib/catering';
import { summarize } from '../lib/stats';
import { btnPrimary, btnSmall, Card, Header, inputCls, Stat } from './ui';
import { tr as t } from '../lib/i18n';

export default function CateringView() {
  const { saveSettings } = useApp();
  const data = useLiveQuery(async () => ({
    guests: await db.guests.toArray(),
    rsvps: await db.rsvps.toArray(),
    att: await db.attendance.toArray(),
    saved: await db.settings.get('catering'),
  }), []);
  const [draft, setDraft] = useState<CateringSettings>(defaultCatering);
  const [loadedKey, setLoadedKey] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);

  // load saved settings once (and again if another device changed them while there are no unsaved edits)
  const savedAt = data?.saved?.updatedAt ?? 0;
  useEffect(() => {
    if (!data) return;
    if (loadedKey === null || (savedAt !== loadedKey && !saved)) {
      setDraft(readCatering(data.saved?.data));
      setLoadedKey(savedAt);
    }
  }, [data, savedAt, loadedKey, saved]);

  if (!data) return null;
  const s = summarize(data.guests, data.rsvps, data.att, null);
  const h = headcount(s.expectedPeople, s.pendingCapacity, draft);
  const rows = quantities(draft.items, h.total);
  const num = (v: string) => (v === '' ? 0 : Number(v));
  const patch = (p: Partial<CateringSettings>) => {
    setSaved(false);
    setDraft((d) => ({ ...d, ...p }));
  };

  return (
    <>
      <Header title={t('खानाको हिसाब')} sub={t('उपस्थिति अनुसार परिमाण')} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        <Card title={t('कति जनाको लागि?')}>
          <div className="grid grid-cols-2 gap-2">
            <Stat label={t('पक्का आउने (RSVP)')} value={h.confirmed} />
            <Stat label={t('जवाफ बाँकीबाट अनुमान')} value={h.pendingGuess} sub={t('{n} जनाको {p}%', { n: s.pendingCapacity, p: draft.pendingPct })} />
            <Stat label={t('सुरक्षित थप (buffer)')} value={h.buffer} sub={`${draft.bufferPct}%`} />
            <Stat label={t('जम्मा तयारी')} value={h.total} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="block text-sm">{t('जवाफ बाँकी मध्ये आउने (%)')}
              <input type="number" inputMode="numeric" className={inputCls} value={draft.pendingPct} min={0} max={300} onChange={(e) => patch({ pendingPct: num(e.target.value) })} />
            </label>
            <label className="block text-sm">{t('थप buffer (%)')}
              <input type="number" inputMode="numeric" className={inputCls} value={draft.bufferPct} min={0} max={300} onChange={(e) => patch({ bufferPct: num(e.target.value) })} />
            </label>
          </div>
        </Card>

        <Card title={t('प्रति व्यक्ति परिमाण')}>
          <p className="mb-3 rounded-xl bg-gold-400/25 px-3 py-2 text-sm">{t('तलका मान उदाहरण मात्र हुन्। आफ्नो caterer ले भनेको परिमाण अनुसार बदल्नुहोस्।')}</p>
          <ul className="space-y-3">
            {draft.items.map((it, i) => (
              <li key={it.id} className="rounded-xl bg-ivory-100 p-3">
                <div className="grid grid-cols-[1fr_5rem] gap-2">
                  <input className={inputCls} value={it.name} aria-label={t('सामग्री')} onChange={(e) => patch({ items: draft.items.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                  <input className={inputCls} value={it.unit} aria-label={t('एकाइ')} onChange={(e) => patch({ items: draft.items.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)) })} />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input type="number" inputMode="decimal" step="any" min={0} className={`${inputCls} max-w-[7rem]`} value={it.perPerson} aria-label={t('प्रति व्यक्ति')} onChange={(e) => patch({ items: draft.items.map((x, j) => (j === i ? { ...x, perPerson: num(e.target.value) } : x)) })} />
                  <span className="text-sm text-maroon-900/65">{it.unit} / {t('जना')}</span>
                  <span className="ml-auto text-lg font-semibold">{rows[i]?.total} {it.unit}</span>
                  <button type="button" className={`${btnSmall} text-crimson-700`} aria-label={t('हटाउनुहोस्')} onClick={() => patch({ items: draft.items.filter((_, j) => j !== i) })}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" className={`${btnSmall} mt-3`} onClick={() => patch({ items: [...draft.items, { id: crypto.randomUUID(), name: '', unit: 'kg', perPerson: 0 }] })}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('सामग्री थप्नुहोस्')}
          </button>
        </Card>

        <button type="button" className={`${btnPrimary} w-full`} onClick={() => void saveSettings('catering', { pendingPct: draft.pendingPct, bufferPct: draft.bufferPct, items: draft.items }).then(() => setSaved(true))}>
          {t('सेभ गर्नुहोस्')}
        </button>
        {saved && <p className="text-center text-green-800" role="status">{t('सेभ भयो।')}</p>}
      </main>
    </>
  );
}
