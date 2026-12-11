import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '../lib/app';
import { rs, todayStr, toShop, useRecords, type ShopItem, type ShopKind } from '../lib/records';
import { btnPrimary, btnSmall, Card, Field, Header, inputCls, Stat } from './ui';
import { tr as t } from '../lib/i18n';

type Tab = 'item' | 'gift' | 'task';
const TABS: { id: Tab; label: string }[] = [
  { id: 'item', label: 'सामान' },
  { id: 'gift', label: 'उपहार / सगुन' },
  { id: 'task', label: 'काम' },
];
const KIND_LABEL: Record<ShopKind, string> = { item: 'सामान', gift: 'उपहार', sagun: 'सगुन', task: 'काम' };
const body = (s: ShopItem) => ({ kind: s.kind, title: s.title, qty: s.qty, estPrice: s.estPrice, done: s.done, due: s.due, person: s.person, direction: s.direction, amount: s.amount, notes: s.notes });
const blank = (kind: ShopKind): ShopItem => ({ id: crypto.randomUUID(), kind, title: '', qty: 1, estPrice: 0, done: false, due: '', person: '', direction: 'received', amount: 0, notes: '' });
const num = (v: string) => (v === '' ? 0 : Number(v));

export default function ShoppingView() {
  const { saveRecord } = useApp();
  const all = useRecords('shopping', toShop);
  const [tab, setTab] = useState<Tab>('item');
  const [d, setD] = useState<ShopItem>(blank('item'));
  const [adding, setAdding] = useState(false);
  if (!all) return null;
  const today = todayStr();
  const list = all.filter((s) => (tab === 'gift' ? s.kind === 'gift' || s.kind === 'sagun' : s.kind === tab));
  const switchTab = (t: Tab) => {
    setTab(t);
    setD(blank(t === 'gift' ? 'gift' : t));
  };
  const save = (s: ShopItem, deleted = false) => saveRecord('shopping', s.id, body(s), deleted);
  const add = async () => {
    if (!d.title.trim() && !(tab === 'gift' && d.person.trim())) return;
    await save({ ...d, title: d.title.trim(), person: d.person.trim() });
    setD(blank(d.kind));
  };

  const items = all.filter((s) => s.kind === 'item');
  const estPending = items.filter((s) => !s.done).reduce((t, s) => t + s.estPrice * s.qty, 0);
  const given = all.filter((s) => (s.kind === 'gift' || s.kind === 'sagun') && s.direction === 'given').reduce((t, s) => t + s.amount, 0);
  const received = all.filter((s) => (s.kind === 'gift' || s.kind === 'sagun') && s.direction === 'received').reduce((t, s) => t + s.amount, 0);

  return (
    <>
      <Header title={t('सपिङ, उपहार र काम')} sub={t('विवाह तयारीको सूची')} />
      <main className="mx-auto max-w-2xl space-y-3 px-4 pt-4">
        <div className="grid grid-cols-3 gap-1 rounded-full bg-white p-1" role="tablist">
          {TABS.map((tb) => (
            <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id} onClick={() => switchTab(tb.id)} className={`min-h-11 rounded-full text-sm ${tab === tb.id ? 'bg-crimson-700 font-semibold text-ivory-50' : 'text-maroon-900'}`}>{t(tb.label)}</button>
          ))}
        </div>

        {tab === 'item' && <div className="grid grid-cols-2 gap-2"><Stat label={t('किन्न बाँकी')} value={items.filter((s) => !s.done).length} /><Stat label={t('बाँकीको अनुमानित मूल्य')} value={rs(estPending)} /></div>}
        {tab === 'gift' && <div className="grid grid-cols-2 gap-2"><Stat label={t('पाएको जम्मा')} value={rs(received)} /><Stat label={t('दिएको जम्मा')} value={rs(given)} /></div>}

        <button type="button" className={`${btnPrimary} w-full`} onClick={() => setAdding((a) => !a)}><Plus className="h-5 w-5" aria-hidden="true" />{t('थप्नुहोस्')}</button>
        {adding && (
          <Card>
            <div className="space-y-3">
              {tab === 'gift' && (
                <div className="grid grid-cols-2 gap-2">
                  <Field label={t('प्रकार')}><select className={inputCls} value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as ShopKind })}><option value="gift">{t('उपहार')}</option><option value="sagun">{t('सगुन')}</option></select></Field>
                  <Field label={t('दिएको / पाएको')}><select className={inputCls} value={d.direction} onChange={(e) => setD({ ...d, direction: e.target.value as 'given' | 'received' })}><option value="received">{t('पाएको')}</option><option value="given">{t('दिएको')}</option></select></Field>
                </div>
              )}
              {tab === 'gift' && <Field label={t('कसले / कसलाई')}><input className={inputCls} value={d.person} onChange={(e) => setD({ ...d, person: e.target.value })} /></Field>}
              <Field label={tab === 'gift' ? t('के (वा विवरण)') : t('के')}><input className={inputCls} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder={tab === 'item' ? t('जस्तै: लेहेंगा') : tab === 'task' ? t('जस्तै: कार्ड छपाउने') : t('जस्तै: सुनको सिक्का')} /></Field>
              {tab === 'item' && (
                <div className="grid grid-cols-2 gap-2">
                  <Field label={t('संख्या')}><input className={inputCls} type="number" inputMode="numeric" min={1} value={d.qty} onChange={(e) => setD({ ...d, qty: Math.max(1, num(e.target.value)) })} /></Field>
                  <Field label={t('अनुमानित मूल्य (प्रति एक)')}><input className={inputCls} type="number" inputMode="numeric" min={0} value={d.estPrice || ''} onChange={(e) => setD({ ...d, estPrice: num(e.target.value) })} /></Field>
                </div>
              )}
              {tab === 'gift' && <Field label={t('रकम (NPR, भए)')}><input className={inputCls} type="number" inputMode="numeric" min={0} value={d.amount || ''} onChange={(e) => setD({ ...d, amount: num(e.target.value) })} /></Field>}
              {tab === 'task' && <Field label={t('म्याद')}><input className={inputCls} type="date" value={d.due} onChange={(e) => setD({ ...d, due: e.target.value })} /></Field>}
              <button type="button" className={`${btnPrimary} w-full`} onClick={() => void add()}>{t('सेभ')}</button>
            </div>
          </Card>
        )}

        {list.length === 0 ? <p className="rounded-xl bg-white px-4 py-6 text-center text-maroon-900/65">{t('अहिले केही छैन।')}</p> : (
          <ul className="space-y-2">
            {list.map((s) => {
              const overdue = s.kind === 'task' && !s.done && s.due && s.due < today;
              return (
                <li key={s.id} className="flex items-center gap-3 rounded-2xl border border-gold-500/50 bg-white px-4 py-3">
                  {(s.kind === 'item' || s.kind === 'task') && <input type="checkbox" className="h-6 w-6 shrink-0" checked={s.done} aria-label={s.title} onChange={() => void save({ ...s, done: !s.done })} />}
                  <div className="min-w-0 flex-1">
                    <p className={`truncate font-semibold ${s.done ? 'text-maroon-900/50 line-through' : ''}`}>{s.title || s.person}</p>
                    <p className={`truncate text-sm ${overdue ? 'font-semibold text-crimson-700' : 'text-maroon-900/60'}`}>
                      {s.kind === 'item' && [t('{n} वटा', { n: s.qty }), s.estPrice ? t('अनुमान {amount}', { amount: rs(s.estPrice * s.qty) }) : '', s.done ? t('किनिसकियो') : t('किन्न बाँकी')].filter(Boolean).join(' · ')}
                      {s.kind === 'task' && (s.due ? `${s.due}${overdue ? ` · ${t('म्याद गुज्रियो')}` : ''}` : t('म्याद छैन'))}
                      {(s.kind === 'gift' || s.kind === 'sagun') && [t(KIND_LABEL[s.kind]), s.direction === 'given' ? t('दिएको') : t('पाएको'), s.person, s.amount ? rs(s.amount) : ''].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <button type="button" className={`${btnSmall} text-crimson-700`} aria-label={t('हटाउनुहोस्')} onClick={() => void save(s, true)}><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
