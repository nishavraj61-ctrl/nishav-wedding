import { useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../lib/app';
import { vendorTotals } from '../lib/money';
import { rs, toExpense, toVendor, useRecords, VENDOR_STATUS, type Vendor, type VendorStatus } from '../lib/records';
import { btnPrimary, btnSmall, Card, DraftInput, Field, Header, inputCls } from './ui';
import { tr as t } from '../lib/i18n';

const blank = (): Vendor => ({ id: crypto.randomUUID(), name: '', service: '', phone: '', status: 'inquiry', notes: '' });

function Row({ v, totals }: { v: Vendor; totals: ReturnType<typeof vendorTotals> }) {
  const { saveRecord } = useApp();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const patch = (p: Partial<Vendor>) => saveRecord('vendors', v.id, { ...v, ...p });
  return (
    <li className="overflow-hidden rounded-2xl border border-gold-500/50 bg-white">
      <button type="button" className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{v.name || t('(नाम छैन)')}</span>
          <span className="block truncate text-sm text-maroon-900/60">{[v.service, t(VENDOR_STATUS[v.status])].filter(Boolean).join(' · ')}</span>
          {totals.total > 0 && <span className="block text-sm text-maroon-900/70">{t('जम्मा {a} · तिरेको {b} · बाँकी {c}', { a: rs(totals.total), b: rs(totals.paid), c: rs(totals.remaining) })}{totals.nextDue ? ` · ${t('अर्को म्याद')} ${totals.nextDue}` : ''}</span>}
        </span>
        <ChevronDown className={`h-5 w-5 text-gold-600 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="space-y-3 border-t border-gold-500/30 p-4">
          <Field label={t('नाम')}><DraftInput value={v.name} onCommit={(x) => void patch({ name: x })} /></Field>
          <Field label={t('सेवा')}><DraftInput value={v.service} placeholder={t('हल / क्याटरिङ / फोटोग्राफर')} onCommit={(x) => void patch({ service: x })} /></Field>
          <Field label={t('फोन')}><DraftInput type="tel" inputMode="tel" value={v.phone} onCommit={(x) => void patch({ phone: x })} /></Field>
          <Field label={t('Booking अवस्था')}>
            <select className={inputCls} value={v.status} onChange={(e) => void patch({ status: e.target.value as VendorStatus })}>
              {(Object.keys(VENDOR_STATUS) as VendorStatus[]).map((k) => <option key={k} value={k}>{t(VENDOR_STATUS[k])}</option>)}
            </select>
          </Field>
          <Field label={t('टिप्पणी')}><DraftInput value={v.notes} onCommit={(x) => void patch({ notes: x })} /></Field>
          <p className="text-sm text-maroon-900/60">{t('Advance र बाँकी रकम "खर्च" ट्याबमा यो vendor जोडेर राख्नुहोस्; यहाँ आफै जोडिन्छ।')}</p>
          {confirm ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-crimson-600/40 bg-crimson-600/10 p-3">
              <span className="mr-auto text-crimson-700">{t('यो vendor लुकाउने?')}</span>
              <button type="button" className={`${btnSmall} border-crimson-700 bg-crimson-700 text-ivory-50`} onClick={() => void saveRecord('vendors', v.id, { ...v }, true)}>{t('हो')}</button>
              <button type="button" className={btnSmall} onClick={() => setConfirm(false)}>{t('होइन')}</button>
            </div>
          ) : <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4" aria-hidden="true" />{t('हटाउनुहोस्')}</button>}
        </div>
      )}
    </li>
  );
}

export default function VendorsView() {
  const { saveRecord } = useApp();
  const vendors = useRecords('vendors', toVendor);
  const expenses = useRecords('expenses', toExpense);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Vendor>(blank());
  if (!vendors || !expenses) return null;
  const add = async () => {
    if (!draft.name.trim()) return;
    await saveRecord('vendors', draft.id, { ...draft, name: draft.name.trim() });
    setDraft(blank());
  };
  return (
    <>
      <Header title={t('Vendor र Booking')} sub={`${vendors.length} vendor`} />
      <main className="mx-auto max-w-2xl space-y-3 px-4 pt-4">
        <button type="button" className={`${btnPrimary} w-full`} onClick={() => setAdding((a) => !a)}><Plus className="h-5 w-5" aria-hidden="true" />{t('नयाँ vendor')}</button>
        {adding && (
          <Card title={t('नयाँ vendor')}>
            <div className="space-y-3">
              <Field label={t('नाम')}><input className={inputCls} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
              <Field label={t('सेवा')}><input className={inputCls} value={draft.service} onChange={(e) => setDraft({ ...draft, service: e.target.value })} placeholder={t('हल / क्याटरिङ / फोटोग्राफर')} /></Field>
              <Field label={t('फोन')}><input className={inputCls} type="tel" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} /></Field>
              <button type="button" className={`${btnPrimary} w-full`} disabled={!draft.name.trim()} onClick={() => void add()}>{t('थप्नुहोस्')}</button>
            </div>
          </Card>
        )}
        {vendors.length === 0 ? <p className="rounded-xl bg-white px-4 py-6 text-center text-maroon-900/65">{t('अहिले कोही छैन।')}</p> : <ul className="space-y-2">{vendors.map((v) => <Row key={v.id} v={v} totals={vendorTotals(expenses, v.id)} />)}</ul>}
      </main>
    </>
  );
}
