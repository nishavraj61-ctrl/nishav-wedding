import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronDown, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { db } from '../lib/db';
import { useApp } from '../lib/app';
import { budgetSummary, byCategory, paidOf, remainingOf } from '../lib/money';
import { bucketName, rs, todayStr, toExpense, toVendor, useBudget, useRecords, type Budget, type Expense } from '../lib/records';
import { btnPrimary, btnSmall, Card, DraftInput, Field, Header, inputCls, Stat } from './ui';
import { tr as t } from '../lib/i18n';

const num = (v: string) => (v === '' ? 0 : Number(v));

function BudgetCard({ budget }: { budget: Budget }) {
  const { saveSettings } = useApp();
  const [open, setOpen] = useState(false);
  const save = (b: Budget) => saveSettings('budget', { total: b.total, categories: b.categories });
  return (
    <Card title={t('बजेट (NPR)')}>
      <Field label={t('कुल बजेट')}>
        <DraftInput type="number" inputMode="numeric" min={0} value={budget.total ? String(budget.total) : ''} placeholder="0" aria-label={t('कुल बजेट')} onCommit={(v) => void save({ ...budget, total: num(v) })} />
      </Field>
      <button type="button" className={`${btnSmall} mt-3`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        {t('शीर्षक अनुसार सीमा ({n})', { n: budget.categories.length })}
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          {budget.categories.map((c, i) => (
            <div key={c.id} className="grid grid-cols-[1fr_7rem_auto] items-center gap-2">
              <DraftInput value={c.name} aria-label={t('शीर्षक')} onCommit={(v) => void save({ ...budget, categories: budget.categories.map((x, j) => (j === i ? { ...x, name: v } : x)) })} />
              <DraftInput type="number" inputMode="numeric" value={c.limit ? String(c.limit) : ''} placeholder={t('सीमा')} aria-label={t('सीमा')} onCommit={(v) => void save({ ...budget, categories: budget.categories.map((x, j) => (j === i ? { ...x, limit: num(v) } : x)) })} />
              <button type="button" className={`${btnSmall} text-crimson-700`} aria-label={t('हटाउनुहोस्')} onClick={() => void save({ ...budget, categories: budget.categories.filter((_, j) => j !== i) })}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
          <button type="button" className={btnSmall} onClick={() => void save({ ...budget, categories: [...budget.categories, { id: crypto.randomUUID(), name: '', limit: 0 }] })}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('शीर्षक थप्नुहोस् (हल, खाना, कपडा …)')}
          </button>
        </div>
      )}
    </Card>
  );
}

function ExpenseForm({ initial, categories, vendors, onSave, label }: { initial: Expense; categories: string[]; vendors: { id: string; name: string }[]; onSave: (e: Expense) => Promise<void>; label: string }) {
  const [e, setE] = useState<Expense>(initial);
  const [err, setErr] = useState('');
  const isNew = !initial.title && initial.amount === 0 && initial.payments.length === 0;
  const go = async () => {
    if (!e.title.trim()) return setErr(t('शीर्षक चाहिन्छ।'));
    if (!(e.amount >= 0)) return setErr(t('रकम मिलेन।'));
    setErr('');
    await onSave({ ...e, title: e.title.trim(), category: e.category.trim() });
    if (isNew) setE({ ...initial, id: crypto.randomUUID() });
  };
  return (
    <div className="space-y-3">
      <Field label={t('के को खर्च?')}><input className={inputCls} value={e.title} onChange={(ev) => setE({ ...e, title: ev.target.value })} placeholder={t('जस्तै: पार्टी प्यालेस बुकिङ')} /></Field>
      <Field label={t('शीर्षक (category)')}>
        <input className={inputCls} list="exp-cats" value={e.category} onChange={(ev) => setE({ ...e, category: ev.target.value })} placeholder={t('हल / खाना / कपडा / फोटो')} />
        <datalist id="exp-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
      </Field>
      <Field label={t('कुल रकम (NPR)')}><input className={inputCls} type="number" inputMode="numeric" min={0} value={e.amount || ''} onChange={(ev) => setE({ ...e, amount: num(ev.target.value) })} /></Field>
      <Field label={t('Vendor (ऐच्छिक)')}>
        <select className={inputCls} value={e.vendorId} onChange={(ev) => setE({ ...e, vendorId: ev.target.value })}>
          <option value="">—</option>
          {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
      </Field>
      <Field label={t('भुक्तानी गर्ने अन्तिम मिति')}><input className={inputCls} type="date" value={e.dueDate} onChange={(ev) => setE({ ...e, dueDate: ev.target.value })} /></Field>
      {err && <p className="text-crimson-700" role="alert">{err}</p>}
      <button type="button" className={`${btnPrimary} w-full`} onClick={() => void go()}>{label}</button>
    </div>
  );
}

function ExpenseRow({ e, categories, vendors, today, vendorName }: { e: Expense; categories: string[]; vendors: { id: string; name: string }[]; today: string; vendorName: string }) {
  const { saveRecord } = useApp();
  const [open, setOpen] = useState(false);
  const [amt, setAmt] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState(false);
  const rem = remainingOf(e);
  const overdue = e.dueDate && e.dueDate < today && rem > 0;
  const write = (x: Expense) => saveRecord('expenses', x.id, { title: x.title, category: x.category, vendorId: x.vendorId, amount: x.amount, dueDate: x.dueDate, notes: x.notes, payments: x.payments });
  const addPayment = async () => {
    const a = Number(amt);
    if (!(a > 0)) return;
    await write({ ...e, payments: [...e.payments, { id: crypto.randomUUID(), date, amount: a, note: note.trim() }] });
    setAmt('');
    setNote('');
  };
  return (
    <li className="overflow-hidden rounded-2xl border border-gold-500/50 bg-white">
      <button type="button" className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{e.title}</span>
          <span className="block truncate text-sm text-maroon-900/60">{[e.category, vendorName, rs(e.amount)].filter(Boolean).join(' · ')}</span>
          <span className={`block text-sm ${overdue ? 'font-semibold text-crimson-700' : rem === 0 ? 'text-green-800' : 'text-maroon-900/70'}`}>
            {rem === 0 ? t('✓ पूरा तिरिसकियो') : t('तिर्न बाँकी {amount}', { amount: rs(rem) })}{overdue ? t(' · म्याद गुज्रियो') : e.dueDate ? ` · ${e.dueDate}` : ''}
          </span>
        </span>
        <ChevronDown className={`h-5 w-5 text-gold-600 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="space-y-4 border-t border-gold-500/30 p-4">
          <div>
            <h3 className="mb-2 font-semibold">{t('भुक्तानी इतिहास ({amount})', { amount: rs(paidOf(e)) })}</h3>
            {e.payments.length === 0 && <p className="text-sm text-maroon-900/60">{t('अहिलेसम्म केही तिरिएको छैन।')}</p>}
            <ul className="space-y-1">
              {e.payments.map((p) => (
                <li key={p.id} className="flex items-center gap-2 text-sm">
                  <span className="w-24 shrink-0 text-maroon-900/65">{p.date}</span>
                  <span className="font-semibold">{rs(p.amount)}</span>
                  <span className="min-w-0 flex-1 truncate text-maroon-900/60">{p.note}</span>
                  <button type="button" className={`${btnSmall} !min-h-8 text-crimson-700`} aria-label={t('भुक्तानी हटाउनुहोस्')} onClick={() => void write({ ...e, payments: e.payments.filter((x) => x.id !== p.id) })}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <input className={inputCls} type="number" inputMode="numeric" placeholder={t('रकम')} aria-label={t('भुक्तानी रकम')} value={amt} onChange={(ev) => setAmt(ev.target.value)} />
              <input className={inputCls} type="date" aria-label={t('मिति')} value={date} onChange={(ev) => setDate(ev.target.value)} />
              <input className={`${inputCls} col-span-2`} placeholder={t('टिप्पणी (advance, बाँकी …)')} value={note} onChange={(ev) => setNote(ev.target.value)} />
            </div>
            <button type="button" className={`${btnSmall} mt-2`} disabled={!(Number(amt) > 0)} onClick={() => void addPayment()}><Plus className="h-4 w-4" aria-hidden="true" />{t('भुक्तानी थप्नुहोस्')}</button>
          </div>
          <ExpenseForm initial={e} categories={categories} vendors={vendors} label={t('खर्च सेभ')} onSave={write} />
          {confirm ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-crimson-600/40 bg-crimson-600/10 p-3">
              <span className="mr-auto text-crimson-700">{t('यो खर्च लुकाउने? (मेटिँदैन, पछि फर्काउन सकिन्छ)')}</span>
              <button type="button" className={`${btnSmall} border-crimson-700 bg-crimson-700 text-ivory-50`} onClick={() => void saveRecord('expenses', e.id, { ...e }, true)}>{t('हो')}</button>
              <button type="button" className={btnSmall} onClick={() => setConfirm(false)}>{t('होइन')}</button>
            </div>
          ) : (
            <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4" aria-hidden="true" />{t('खर्च हटाउनुहोस्')}</button>
          )}
        </div>
      )}
    </li>
  );
}

export default function MoneyView() {
  const { saveRecord } = useApp();
  const budget = useBudget();
  const expenses = useRecords('expenses', toExpense);
  const vendors = useRecords('vendors', toVendor);
  const [adding, setAdding] = useState(false);
  const hiddenCount = useLiveQuery(() => db.records.where('col').equals('expenses').filter((r) => r.deleted === true).count(), [], 0);
  if (!budget || !expenses || !vendors) return null;
  const today = todayStr();
  const s = budgetSummary(budget.total, expenses, today);
  const cats = byCategory(expenses, budget.categories);
  const vList = vendors.map((v) => ({ id: v.id, name: v.name }));
  const vName = (id: string) => vendors.find((v) => v.id === id)?.name ?? '';
  const blank = (): Expense => ({ id: crypto.randomUUID(), title: '', category: '', vendorId: '', amount: 0, dueDate: '', notes: '', payments: [] });
  const write = (x: Expense) => saveRecord('expenses', x.id, { title: x.title, category: x.category, vendorId: x.vendorId, amount: x.amount, dueDate: x.dueDate, notes: x.notes, payments: x.payments });

  return (
    <>
      <Header title={t('बजेट र खर्च')} sub={t('सबै रकम NPR मा')} />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        <Card>
          <div className="grid grid-cols-2 gap-2">
            <Stat label={t('कुल बजेट')} value={rs(s.total)} />
            <Stat label={t('जम्मा खर्च (तय)')} value={rs(s.spent)} />
            <Stat label={t('तिरिसकेको')} value={rs(s.paid)} />
            <Stat label={t('तिर्न बाँकी')} value={rs(s.pending)} />
          </div>
          <p className={`mt-3 rounded-xl px-3 py-2 ${s.overBudget ? 'bg-crimson-600/10 font-semibold text-crimson-700' : 'bg-ivory-100'}`} role="status">
            {s.total === 0 ? t('कुल बजेट राख्नुहोस्, अनि बाँकी रकम देखिन्छ।') : s.overBudget ? t('बजेटभन्दा {amount} बढी भयो।', { amount: rs(-s.leftInBudget) }) : t('बजेटमा बाँकी {amount}', { amount: rs(s.leftInBudget) })}
          </p>
          {s.overdue.length > 0 && (
            <p className="mt-2 flex items-start gap-2 rounded-xl bg-gold-400/25 px-3 py-2 text-sm"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t('{n} वटा भुक्तानीको म्याद गुज्रिसक्यो', { n: s.overdue.length })}: {s.overdue.map((e) => e.title).join(', ')}</p>
          )}
        </Card>

        <BudgetCard budget={budget} />

        {cats.length > 0 && (
          <Card title={t('शीर्षक अनुसार')}>
            <ul className="space-y-3">
              {cats.map((c) => {
                const pct = c.limit > 0 ? Math.min(100, Math.round((c.spent / c.limit) * 100)) : 0;
                return (
                  <li key={c.name}>
                    <div className="flex justify-between text-sm"><span className="font-medium">{bucketName(c.name)}</span><span className={c.limit > 0 && c.spent > c.limit ? 'font-semibold text-crimson-700' : ''}>{rs(c.spent)}{c.limit > 0 ? ` / ${rs(c.limit)}` : ''}</span></div>
                    {c.limit > 0 && <div className="mt-1 h-2 overflow-hidden rounded-full bg-ivory-200"><div className={`h-full ${c.spent > c.limit ? 'bg-crimson-600' : 'bg-gold-500'}`} style={{ width: `${pct}%` }} /></div>}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        <button type="button" className={`${btnPrimary} w-full`} onClick={() => setAdding((a) => !a)}><Plus className="h-5 w-5" aria-hidden="true" />{t('नयाँ खर्च थप्नुहोस्')}</button>
        {adding && <Card title={t('नयाँ खर्च')}><ExpenseForm initial={blank()} categories={cats.map((c) => c.name)} vendors={vList} label={t('थप्नुहोस्')} onSave={write} /></Card>}

        {expenses.length === 0 ? <p className="rounded-xl bg-white px-4 py-6 text-center text-maroon-900/65">{t('अहिले कुनै खर्च छैन।')}</p> : (
          <ul className="space-y-2">{expenses.map((e) => <ExpenseRow key={e.id} e={e} categories={cats.map((c) => c.name)} vendors={vList} today={today} vendorName={vName(e.vendorId)} />)}</ul>
        )}
        {hiddenCount > 0 && <p className="text-center text-sm text-maroon-900/55">{t('{n} खर्च लुकाइएको छ (मेटिएको छैन)।', { n: hiddenCount })}</p>}
      </main>
    </>
  );
}
