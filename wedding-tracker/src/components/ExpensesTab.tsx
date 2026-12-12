import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, History, Pencil, Plus, RotateCcw, Search, Trash2, Undo2 } from 'lucide-react';
import { useApp } from '../lib/app';
import { correctPayment, isDuplicatePayment, isOverdue, newExpenseWithAdvance, paidOf, remainingOf, restorePayment, statusOf, voidPayment, type ExpenseStatus } from '../lib/money';
import { rs, todayStr, type Budget, type Expense, type Payment, type Vendor } from '../lib/records';
import { btnPrimary, btnSmall, Card, Field, inputCls } from './ui';
import { tr as t } from '../lib/i18n';

const num = (v: string) => (v === '' ? 0 : Number(v));
export const METHODS: { id: string; label: string }[] = [
  { id: 'cash', label: 'नगद' },
  { id: 'bank', label: 'बैंक ट्रान्सफर' },
  { id: 'wallet', label: 'eSewa / Khalti' },
  { id: 'cheque', label: 'चेक' },
  { id: 'card', label: 'कार्ड' },
  { id: 'other', label: 'अन्य' },
];
const methodLabel = (id?: string) => (id ? t(METHODS.find((m) => m.id === id)?.label ?? id) : '');
const STATUS_TXT: Record<ExpenseStatus, string> = { paid: 'पूरा तिरियो', partial: 'आंशिक तिरेको', pending: 'भुक्तानी बाँकी' };
const STATUS_CLS: Record<ExpenseStatus, string> = { paid: 'bg-green-100 text-green-800', partial: 'bg-gold-400/40 text-maroon-900', pending: 'bg-ivory-200 text-maroon-900/80' };

const toRecord = (x: Expense) => ({ title: x.title, category: x.category, vendorId: x.vendorId, amount: x.amount, dueDate: x.dueDate, notes: x.notes, payments: x.payments });

function MethodSelect({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <select className={inputCls} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{t('— भुक्तानी तरिका —')}</option>
      {METHODS.map((m) => <option key={m.id} value={m.id}>{t(m.label)}</option>)}
    </select>
  );
}

/** New expense, with the advance paid at booking time entered in the same form. */
function NewExpenseForm({ categories, vendors, expenses, onDone }: { categories: string[]; vendors: Vendor[]; expenses: Expense[]; onDone: (id: string, remaining: number) => void }) {
  const { saveRecord } = useApp();
  const today = todayStr();
  const [vendorId, setVendorId] = useState('');
  const [newVendor, setNewVendor] = useState('');
  const [category, setCategory] = useState('');
  const [title, setTitle] = useState('');
  const [total, setTotal] = useState('');
  const [advance, setAdvance] = useState('');
  const [payDate, setPayDate] = useState(today);
  const [method, setMethod] = useState('');
  const [due, setDue] = useState('');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState('');
  const [dupAsk, setDupAsk] = useState(false);
  const busy = useRef(false);

  const totalN = num(total);
  const advN = num(advance);
  const remaining = Math.max(0, totalN - advN);

  const save = async (force = false) => {
    if (busy.current) return; // a double tap must not create two records
    if (!title.trim()) return setErr(t('के को खर्च हो लेख्नुहोस्।'));
    if (!(totalN > 0)) return setErr(t('कुल तय रकम लेख्नुहोस्।'));
    if (advN < 0 || advN > totalN) return setErr(t('सुरुको भुक्तानी कुल रकमभन्दा बढी हुन सक्दैन।'));
    const nv = vendorId === '__new' ? newVendor.trim() : '';
    if (vendorId === '__new' && !nv) return setErr(t('Vendor को नाम लेख्नुहोस्।'));
    const same = expenses.some((e) => e.title.trim().toLowerCase() === title.trim().toLowerCase() && e.amount === totalN && e.vendorId === (vendorId === '__new' ? '' : vendorId));
    if (same && !force) { setErr(''); return setDupAsk(true); }
    busy.current = true;
    setErr('');
    try {
      let vid = vendorId;
      if (vendorId === '__new') {
        const ex = vendors.find((v) => v.name.trim().toLowerCase() === nv.toLowerCase());
        vid = ex ? ex.id : crypto.randomUUID();
        if (!ex) await saveRecord('vendors', vid, { name: nv, service: category.trim(), phone: '', status: 'booked', notes: '' });
      }
      const e = newExpenseWithAdvance({ id: crypto.randomUUID(), title: title.trim(), category: category.trim(), vendorId: vid, amount: totalN, dueDate: due, notes: notes.trim() }, { amount: advN, date: payDate || today, method, note: advN > 0 ? t('सुरुको भुक्तानी (advance)') : '' });
      await saveRecord('expenses', e.id, toRecord(e));
      onDone(e.id, remainingOf(e));
    } finally {
      busy.current = false;
    }
  };

  return (
    <Card title={t('नयाँ खर्च')}>
      <div className="space-y-3">
        <Field label={t('Vendor / सेवा प्रदायक')}>
          <select className={inputCls} value={vendorId} onChange={(e) => setVendorId(e.target.value)} data-testid="x-vendor">
            <option value="">{t('— छैन / पछि —')}</option>
            {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            <option value="__new">{t('➕ नयाँ vendor थप्नुहोस्')}</option>
          </select>
        </Field>
        {vendorId === '__new' && <input className={inputCls} placeholder={t('Vendor को नाम (जस्तै: Studio Himal)')} aria-label={t('Vendor को नाम')} value={newVendor} onChange={(e) => setNewVendor(e.target.value)} data-testid="x-newvendor" />}
        <Field label={t('शीर्षक (category)')}>
          <input className={inputCls} list="exp-cats" value={category} onChange={(e) => setCategory(e.target.value)} placeholder={t('हल / खाना / कपडा / फोटो')} data-testid="x-category" />
          <datalist id="exp-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label={t('के को खर्च? (विवरण)')}><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('जस्तै: क्यामेरा म्यान')} data-testid="x-title" /></Field>
        <Field label={t('कुल तय रकम (NPR)')}><input className={inputCls} type="number" inputMode="numeric" min={0} value={total} onChange={(e) => setTotal(e.target.value)} placeholder="100000" data-testid="x-total" /></Field>
        <div className="rounded-2xl border border-gold-500/50 bg-ivory-100 p-3">
          <Field label={t('सुरुमै तिरेको (advance)')} hint={t('अहिले नै केही तिर्नुभयो भने यहीँ लेख्नुहोस्। नतिरेको भए खाली छोड्नुहोस्।')}>
            <input className={inputCls} type="number" inputMode="numeric" min={0} value={advance} onChange={(e) => setAdvance(e.target.value)} placeholder="10000" data-testid="x-advance" />
          </Field>
          {advN > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <input className={inputCls} type="date" aria-label={t('भुक्तानी मिति')} value={payDate} onChange={(e) => setPayDate(e.target.value)} />
              <MethodSelect value={method} onChange={setMethod} label={t('भुक्तानी तरिका')} />
            </div>
          )}
          <p className={`mt-3 flex items-center justify-between rounded-xl px-3 py-2 text-base font-semibold ${advN > totalN ? 'bg-crimson-600/10 text-crimson-700' : 'bg-white'}`} data-testid="x-remaining" aria-live="polite">
            <span>{t('बाँकी रकम (आफैँ गणना)')}</span><span>{rs(remaining)}</span>
          </p>
        </div>
        <Field label={t('बाँकी भुक्तानी गर्ने अन्तिम मिति')}><input className={inputCls} type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        <Field label={t('टिप्पणी')}><input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        {err && <p className="text-crimson-700" role="alert">{err}</p>}
        {dupAsk && (
          <div className="rounded-xl border border-gold-500 bg-gold-400/20 p-3" role="alert">
            <p className="text-sm">{t('यही नाम, vendor र रकमको खर्च पहिले नै छ। फेरि थप्ने?')}</p>
            <div className="mt-2 flex gap-2"><button type="button" className={btnSmall} onClick={() => { setDupAsk(false); void save(true); }}>{t('हो, थप्नुहोस्')}</button><button type="button" className={btnSmall} onClick={() => setDupAsk(false)}>{t('रद्द')}</button></div>
          </div>
        )}
        <button type="button" className={`${btnPrimary} w-full`} onClick={() => void save()} data-testid="x-save">{t('खर्च सेभ गर्नुहोस्')}</button>
      </div>
    </Card>
  );
}

function PaymentLine({ p, e, write }: { p: Payment; e: Expense; write: (x: Expense) => Promise<void> }) {
  const [edit, setEdit] = useState(false);
  const [hist, setHist] = useState(false);
  const [amt, setAmt] = useState(String(p.amount));
  const [date, setDate] = useState(p.date);
  const [method, setMethod] = useState(p.method ?? '');
  const [note, setNote] = useState(p.note);
  const save = async () => {
    const a = Number(amt);
    if (!(a > 0)) return;
    await write(correctPayment(e, p.id, { date, amount: a, method, note: note.trim() }, new Date().toISOString()));
    setEdit(false);
  };
  if (edit) {
    return (
      <li className="space-y-2 rounded-xl border border-gold-500/60 bg-ivory-100 p-2">
        <div className="grid grid-cols-2 gap-2">
          <input className={inputCls} type="number" inputMode="numeric" aria-label={t('भुक्तानी रकम')} value={amt} onChange={(ev) => setAmt(ev.target.value)} />
          <input className={inputCls} type="date" aria-label={t('मिति')} value={date} onChange={(ev) => setDate(ev.target.value)} />
          <MethodSelect value={method} onChange={setMethod} label={t('भुक्तानी तरिका')} />
          <input className={inputCls} placeholder={t('टिप्पणी')} value={note} onChange={(ev) => setNote(ev.target.value)} />
        </div>
        <p className="text-xs text-maroon-900/60">{t('पुरानो विवरण इतिहासमा सुरक्षित रहन्छ।')}</p>
        <div className="flex gap-2"><button type="button" className={btnSmall} onClick={() => void save()}><Check className="h-4 w-4" aria-hidden="true" />{t('सुधार सेभ')}</button><button type="button" className={btnSmall} onClick={() => setEdit(false)}>{t('रद्द')}</button></div>
      </li>
    );
  }
  const n = p.revisions?.length ?? 0;
  return (
    <li className={`rounded-xl px-2 py-1.5 text-sm ${p.voided ? 'bg-crimson-600/5' : ''}`} data-testid="pay-line">
      <div className="flex items-center gap-2">
        <span className="w-24 shrink-0 text-maroon-900/65">{p.date}</span>
        <span className={`font-semibold ${p.voided ? 'text-maroon-900/40 line-through' : ''}`}>{rs(p.amount)}</span>
        <span className="min-w-0 flex-1 truncate text-maroon-900/60">{[methodLabel(p.method), p.note].filter(Boolean).join(' · ')}</span>
        {p.voided ? (
          <button type="button" className={`${btnSmall} !min-h-8`} onClick={() => void write(restorePayment(e, p.id))}><Undo2 className="h-3.5 w-3.5" aria-hidden="true" />{t('फर्काउनुहोस्')}</button>
        ) : (
          <>
            <button type="button" className={`${btnSmall} !min-h-8`} aria-label={t('भुक्तानी सुधार्नुहोस्')} onClick={() => setEdit(true)}><Pencil className="h-3.5 w-3.5" aria-hidden="true" /></button>
            <button type="button" className={`${btnSmall} !min-h-8 text-crimson-700`} aria-label={t('भुक्तानी रद्द गर्नुहोस्')} onClick={() => void write(voidPayment(e, p.id, new Date().toISOString()))}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /></button>
          </>
        )}
      </div>
      {p.voided && <p className="text-xs text-crimson-700">{t('रद्द गरिएको (जोडफलमा गनिँदैन, इतिहासमा रहन्छ)')}</p>}
      {n > 0 && (
        <>
          <button type="button" className="mt-0.5 inline-flex items-center gap-1 text-xs text-maroon-900/60 underline" onClick={() => setHist((h) => !h)}><History className="h-3 w-3" aria-hidden="true" />{t('सुधारको इतिहास ({n})', { n })}</button>
          {hist && <ul className="mt-1 space-y-0.5 text-xs text-maroon-900/60">{p.revisions!.map((r, i) => <li key={i}>{r.at.slice(0, 10)}: {r.date} · {rs(r.amount)}{r.method ? ` · ${methodLabel(r.method)}` : ''}{r.note ? ` · ${r.note}` : ''}</li>)}</ul>}
        </>
      )}
    </li>
  );
}

function ExpenseRow({ e, categories, vendors, today, open, onToggle, payOpen, onPayOpen }: { e: Expense; categories: string[]; vendors: Vendor[]; today: string; open: boolean; onToggle: () => void; payOpen: boolean; onPayOpen: (v: boolean) => void }) {
  const { saveRecord } = useApp();
  const [payErr, setPayErr] = useState('');
  const [amt, setAmt] = useState('');
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState('');
  const [note, setNote] = useState('');
  const [dup, setDup] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const busy = useRef(false);
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => { if (open) ref.current?.scrollIntoView({ block: 'nearest' }); }, [open]);
  const write = (x: Expense) => saveRecord('expenses', x.id, toRecord(x));
  const rem = remainingOf(e);
  const paid = paidOf(e);
  const st = statusOf(e);
  const late = isOverdue(e, today);
  const vName = vendors.find((v) => v.id === e.vendorId)?.name ?? '';

  const addPayment = async (force = false) => {
    const a = Number(amt);
    if (!(a > 0) || busy.current) return;
    if (!force && isDuplicatePayment(e, { date, amount: a, method })) return setDup(true);
    busy.current = true;
    setPayErr('');
    try {
      await write({ ...e, payments: [...e.payments, { id: crypto.randomUUID(), date, amount: a, note: note.trim(), ...(method ? { method } : {}) }] });
      setAmt(''); setNote(''); setMethod(''); setDate(today); setDup(false);
      onPayOpen(false); // saved: the form closes, the card stays open with the updated history
    } catch (err) {
      console.error(err);
      setPayErr(t('भुक्तानी सेभ गर्न सकिएन। लेखेको विवरण यहीँ छ; फेरि प्रयास गर्नुहोस्।')); // the typed data stays
    } finally { busy.current = false; }
  };

  // edit-details form state
  const [d, setD] = useState({ title: e.title, category: e.category, vendorId: e.vendorId, amount: String(e.amount || ''), dueDate: e.dueDate, notes: e.notes });
  const saveDetails = async () => {
    if (!d.title.trim() || !(num(d.amount) > 0)) return;
    await write({ ...e, title: d.title.trim(), category: d.category.trim(), vendorId: d.vendorId, amount: num(d.amount), dueDate: d.dueDate, notes: d.notes.trim() });
    setEditing(false);
  };

  return (
    <li ref={ref} className="overflow-hidden rounded-2xl border border-gold-500/50 bg-white" data-testid="expense-row">
      <button type="button" className="block w-full px-4 py-3 text-left" onClick={onToggle} aria-expanded={open}>
        <span className="flex items-start gap-2">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-semibold">{e.title}</span>
            <span className="block truncate text-sm text-maroon-900/60">{[e.category, vName].filter(Boolean).join(' · ') || '—'}</span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1 text-xs">
            <span className={`rounded-full px-2.5 py-0.5 ${STATUS_CLS[st]}`} data-testid="status-chip">{t(STATUS_TXT[st])}</span>
            {late && <span className="rounded-full bg-crimson-600/15 px-2.5 py-0.5 text-crimson-700">{t('म्याद नाघेको')}</span>}
          </span>
          <ChevronDown className={`mt-1 h-5 w-5 shrink-0 text-gold-600 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </span>
        <span className="mt-2 grid grid-cols-3 gap-1 text-center text-xs">
          <span className="rounded-lg bg-ivory-100 py-1"><span className="block text-[10px] text-maroon-900/55">{t('कुल')}</span><b className="text-sm">{rs(e.amount)}</b></span>
          <span className="rounded-lg bg-ivory-100 py-1"><span className="block text-[10px] text-maroon-900/55">{t('तिरेको')}</span><b className="text-sm text-green-800">{rs(paid)}</b></span>
          <span className="rounded-lg bg-ivory-100 py-1"><span className="block text-[10px] text-maroon-900/55">{t('बाँकी')}</span><b className={`text-sm ${rem > 0 ? (late ? 'text-crimson-700' : '') : 'text-green-800'}`} data-testid="row-remaining">{rs(rem)}</b></span>
        </span>
        <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-ivory-200" aria-hidden="true"><span className="block h-full bg-crimson-700" style={{ width: `${e.amount > 0 ? Math.min(100, Math.round((paid / e.amount) * 100)) : 0}%` }} /></span>
        {e.dueDate && rem > 0 && <span className="mt-1 block text-xs text-maroon-900/60">{t('अन्तिम मिति')}: {e.dueDate}</span>}
      </button>

      {open && (
        <div className="space-y-4 border-t border-gold-500/30 p-4">
          <div>
            <h3 className="mb-2 font-semibold">{t('भुक्तानी इतिहास ({amount})', { amount: rs(paid) })}</h3>
            {e.payments.length === 0 && <p className="text-sm text-maroon-900/60">{t('अहिलेसम्म केही तिरिएको छैन।')}</p>}
            <ul className="space-y-1">{e.payments.map((p) => <PaymentLine key={p.id} p={p} e={e} write={write} />)}</ul>
          </div>

          {rem > 0 || e.payments.length === 0 ? (
            !payOpen ? (
              <button type="button" className={`${btnPrimary} !min-h-11 w-full !text-base`} onClick={() => onPayOpen(true)} data-testid="pay-open"><Plus className="h-5 w-5" aria-hidden="true" />{t('नयाँ भुक्तानी थप्नुहोस्')}</button>
            ) : (
            <div className="rounded-2xl border border-gold-500/40 bg-ivory-100 p-3" data-testid="pay-form">
              <h4 className="mb-2 font-semibold">{t('नयाँ भुक्तानी थप्नुहोस्')}</h4>
              <div className="grid grid-cols-2 gap-2">
                <input className={inputCls} type="number" inputMode="numeric" placeholder={t('रकम')} aria-label={t('भुक्तानी रकम')} value={amt} onChange={(ev) => { setAmt(ev.target.value); setDup(false); }} data-testid="pay-amount" />
                <input className={inputCls} type="date" aria-label={t('मिति')} value={date} onChange={(ev) => { setDate(ev.target.value); setDup(false); }} />
                <MethodSelect value={method} onChange={(v) => { setMethod(v); setDup(false); }} label={t('भुक्तानी तरिका')} />
                <input className={inputCls} placeholder={t('टिप्पणी (advance, बाँकी …)')} value={note} onChange={(ev) => setNote(ev.target.value)} />
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={btnSmall} onClick={() => { setAmt(String(rem)); setDup(false); }} disabled={rem <= 0}>{t('बाँकी सबै ({amount})', { amount: rs(rem) })}</button>
                <button type="button" className={`${btnPrimary} !min-h-10 !px-5 !text-sm`} disabled={!(Number(amt) > 0)} onClick={() => void addPayment()} data-testid="pay-add"><Plus className="h-4 w-4" aria-hidden="true" />{t('भुक्तानी थप्नुहोस्')}</button>
                <button type="button" className={btnSmall} onClick={() => { setPayErr(''); setDup(false); onPayOpen(false); }} data-testid="pay-close">{t('रद्द')}</button>
              </div>
              {payErr && <p className="mt-2 text-sm text-crimson-700" role="alert" data-testid="pay-err">{payErr}</p>}
              {Number(amt) > rem && rem > 0 && <p className="mt-2 text-sm text-crimson-700" role="status">{t('यो रकम बाँकीभन्दा {amount} बढी छ।', { amount: rs(Number(amt) - rem) })}</p>}
              {dup && (
                <div className="mt-2 rounded-xl border border-gold-500 bg-gold-400/20 p-3" role="alert" data-testid="pay-dup">
                  <p className="text-sm">{t('त्यही मिति, रकम र तरिकाको भुक्तानी पहिले नै छ। फेरि थप्ने?')}</p>
                  <div className="mt-2 flex gap-2"><button type="button" className={btnSmall} onClick={() => void addPayment(true)}>{t('हो, थप्नुहोस्')}</button><button type="button" className={btnSmall} onClick={() => setDup(false)}>{t('रद्द')}</button></div>
                </div>
              )}
            </div>
            )
          ) : <p className="rounded-xl bg-green-100 px-3 py-2 text-sm text-green-800">{t('✓ पूरा तिरिसकियो')}</p>}

          {editing ? (
            <div className="space-y-3 rounded-2xl border border-gold-500/40 p-3">
              <Field label={t('के को खर्च? (विवरण)')}><input className={inputCls} value={d.title} onChange={(ev) => setD({ ...d, title: ev.target.value })} /></Field>
              <Field label={t('शीर्षक (category)')}><input className={inputCls} list="exp-cats" value={d.category} onChange={(ev) => setD({ ...d, category: ev.target.value })} /><datalist id="exp-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></Field>
              <Field label={t('Vendor / सेवा प्रदायक')}><select className={inputCls} value={d.vendorId} onChange={(ev) => setD({ ...d, vendorId: ev.target.value })}><option value="">—</option>{vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></Field>
              <Field label={t('कुल तय रकम (NPR)')}><input className={inputCls} type="number" inputMode="numeric" value={d.amount} onChange={(ev) => setD({ ...d, amount: ev.target.value })} /></Field>
              <Field label={t('बाँकी भुक्तानी गर्ने अन्तिम मिति')}><input className={inputCls} type="date" value={d.dueDate} onChange={(ev) => setD({ ...d, dueDate: ev.target.value })} /></Field>
              <Field label={t('टिप्पणी')}><input className={inputCls} value={d.notes} onChange={(ev) => setD({ ...d, notes: ev.target.value })} /></Field>
              <div className="flex gap-2"><button type="button" className={`${btnPrimary} !min-h-10 flex-1 !text-sm`} onClick={() => void saveDetails()}>{t('खर्च सेभ')}</button><button type="button" className={btnSmall} onClick={() => setEditing(false)}>{t('रद्द')}</button></div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnSmall} onClick={() => setEditing(true)}><Pencil className="h-4 w-4" aria-hidden="true" />{t('खर्चको विवरण सुधार्नुहोस्')}</button>
              {e.notes && <span className="self-center text-sm text-maroon-900/60">{e.notes}</span>}
            </div>
          )}

          {confirm ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-crimson-600/40 bg-crimson-600/10 p-3">
              <span className="mr-auto text-crimson-700">{t('यो खर्च लुकाउने? (मेटिँदैन, पछि फर्काउन सकिन्छ)')}</span>
              <button type="button" className={`${btnSmall} border-crimson-700 bg-crimson-700 text-ivory-50`} onClick={() => void saveRecord('expenses', e.id, { ...toRecord(e) }, true)}>{t('हो')}</button>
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

type Filter = 'all' | 'pending' | 'partial' | 'paid' | 'overdue';

/** Tab B: add expenses (with the advance in the same form), pay, correct, search and filter. */
export default function ExpensesTab({ budget, expenses, vendors, focus, onFocused }: { budget: Budget; expenses: Expense[]; vendors: Vendor[]; focus: string | null; onFocused: () => void }) {
  const today = todayStr();
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [cat, setCat] = useState('');
  const [msg, setMsg] = useState('');
  const [openId, setOpenId] = useState<string | null>(focus);
  const [payId, setPayId] = useState<string | null>(null);
  const toggle = (id: string) => { setPayId(null); setOpenId((cur) => (cur === id ? null : id)); }; // one card open at a time
  useEffect(() => { if (focus) { setOpenId(focus); onFocused(); } }, [focus, onFocused]);

  // Keep each card where it is: saving a payment must not make the card jump to the end of the list.
  const order = useRef(new Map<string, number>());
  for (const e of expenses) if (!order.current.has(e.id)) order.current.set(e.id, order.current.size);
  const pos = (e: Expense) => order.current.get(e.id) ?? 0;
  const categories = useMemo(() => Array.from(new Set([...budget.categories.map((c) => c.name.trim()), ...expenses.map((e) => e.category.trim())].filter(Boolean))), [budget, expenses]);
  const text = (e: Expense) => `${e.title} ${e.category} ${e.notes} ${vendors.find((v) => v.id === e.vendorId)?.name ?? ''}`.toLowerCase();
  const rows = expenses
    .filter((e) => !q.trim() || text(e).includes(q.trim().toLowerCase()))
    .filter((e) => !cat || e.category.trim() === cat)
    .filter((e) => filter === 'all' || (filter === 'overdue' ? isOverdue(e, today) : statusOf(e) === filter))
    .sort((a, b) => (isOverdue(b, today) ? 1 : 0) - (isOverdue(a, today) ? 1 : 0) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || pos(a) - pos(b));
  const count = (f: Filter) => expenses.filter((e) => (f === 'all' ? true : f === 'overdue' ? isOverdue(e, today) : statusOf(e) === f)).length;
  const chips: { id: Filter; label: string }[] = [{ id: 'all', label: 'सबै' }, { id: 'pending', label: 'भुक्तानी बाँकी' }, { id: 'partial', label: 'आंशिक तिरेको' }, { id: 'paid', label: 'पूरा तिरियो' }, { id: 'overdue', label: 'म्याद नाघेको' }];

  return (
    <main className="mx-auto max-w-2xl space-y-3 px-4 pt-4">
      <button type="button" className={`${btnPrimary} w-full`} onClick={() => setAdding((a) => !a)} data-testid="add-expense"><Plus className="h-5 w-5" aria-hidden="true" />{t('नयाँ खर्च थप्नुहोस्')}</button>
      {msg && <p className="rounded-xl bg-green-100 px-3 py-2 text-green-800" role="status" data-testid="saved-msg">{msg}</p>}
      {adding && <NewExpenseForm categories={categories} vendors={vendors} expenses={expenses} onDone={(id, remaining) => { setAdding(false); setPayId(null); setQ(''); setFilter('all'); setCat(''); setOpenId(id); setMsg(t('खर्च थपियो। बाँकी {amount}', { amount: rs(remaining) })); }} />}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-maroon-900/40" aria-hidden="true" />
        <input className={`${inputCls} pl-10`} type="search" placeholder={t('खर्च, vendor वा शीर्षकले खोज्नुहोस्')} aria-label={t('खोज्नुहोस्')} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label={t('फिल्टर')} data-no-swipe>
        {chips.map((c) => (
          <button key={c.id} type="button" aria-pressed={filter === c.id} onClick={() => setFilter(c.id)} className={`min-h-10 shrink-0 rounded-full border px-3 text-sm ${filter === c.id ? 'border-crimson-700 bg-crimson-700 text-ivory-50' : 'border-gold-500/70 bg-white text-maroon-900'}`}>{t(c.label)} · {count(c.id)}</button>
        ))}
      </div>
      {categories.length > 0 && (
        <select className={inputCls} aria-label={t('शीर्षक')} value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">{t('सबै शीर्षक')}</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      )}

      {expenses.length === 0 ? <p className="rounded-xl bg-white px-4 py-6 text-center text-maroon-900/65">{t('अहिले कुनै खर्च छैन।')}</p> : rows.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-6 text-center text-maroon-900/65"><RotateCcw className="mx-auto mb-1 h-5 w-5" aria-hidden="true" />{t('यो फिल्टरमा केही भेटिएन।')}</p>
      ) : (
        <ul className="space-y-2">{rows.map((e) => <ExpenseRow key={e.id} e={e} categories={categories} vendors={vendors} today={today} open={openId === e.id} onToggle={() => toggle(e.id)} payOpen={payId === e.id && openId === e.id} onPayOpen={(v) => setPayId(v ? e.id : null)} />)}</ul>
      )}
    </main>
  );
}
