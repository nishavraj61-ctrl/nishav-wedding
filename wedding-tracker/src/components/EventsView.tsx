import { useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../lib/app';
import { toEvent, useRecords, type WeddingEvent } from '../lib/records';
import { btnPrimary, btnSmall, Card, DraftInput, Field, Header, inputCls } from './ui';
import { tr as t } from '../lib/i18n';

const blank = (): WeddingEvent => ({ id: crypto.randomUUID(), title: '', date: '', time: '', venue: '', notes: '', schedule: [], tasks: [] });
const body = (e: WeddingEvent) => ({ title: e.title, date: e.date, time: e.time, venue: e.venue, notes: e.notes, schedule: e.schedule, tasks: e.tasks });

function Row({ e }: { e: WeddingEvent }) {
  const { saveRecord } = useApp();
  const [open, setOpen] = useState(false);
  const [task, setTask] = useState('');
  const [sTime, setSTime] = useState('');
  const [sTitle, setSTitle] = useState('');
  const [confirm, setConfirm] = useState(false);
  const save = (p: Partial<WeddingEvent>) => saveRecord('weddingEvents', e.id, body({ ...e, ...p }));
  const done = e.tasks.filter((k) => k.done).length;
  return (
    <li className="overflow-hidden rounded-2xl border border-gold-500/50 bg-white">
      <button type="button" className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{e.title || t('(नाम छैन)')}</span>
          <span className="block truncate text-sm text-maroon-900/60">{[e.date, e.time, e.venue].filter(Boolean).join(' · ') || t('मिति राखिएको छैन')}</span>
          {e.tasks.length > 0 && <span className="block text-sm text-maroon-900/70">{t('तयारी {done} / {all}', { done, all: e.tasks.length })}</span>}
        </span>
        <ChevronDown className={`h-5 w-5 text-gold-600 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="space-y-4 border-t border-gold-500/30 p-4">
          <Field label={t('कार्यक्रमको नाम')}><DraftInput value={e.title} placeholder={t('विवाह / रिसेप्सन / मेहन्दी')} onCommit={(v) => void save({ title: v })} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('मिति')}><input className={inputCls} type="date" value={e.date} onChange={(ev) => void save({ date: ev.target.value })} /></Field>
            <Field label={t('समय')}><input className={inputCls} type="time" value={e.time} onChange={(ev) => void save({ time: ev.target.value })} /></Field>
          </div>
          <Field label={t('स्थान')}><DraftInput value={e.venue} onCommit={(v) => void save({ venue: v })} /></Field>

          <div>
            <h3 className="mb-2 font-semibold">{t('कार्यक्रम तालिका')}</h3>
            <ul className="space-y-1">
              {[...e.schedule].sort((a, b) => a.time.localeCompare(b.time)).map((s) => (
                <li key={s.id} className="flex items-center gap-2 text-sm"><span className="w-14 shrink-0 font-semibold">{s.time}</span><span className="min-w-0 flex-1">{s.title}</span>
                  <button type="button" className={`${btnSmall} !min-h-8 text-crimson-700`} aria-label={t('हटाउनुहोस्')} onClick={() => void save({ schedule: e.schedule.filter((x) => x.id !== s.id) })}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /></button></li>
              ))}
            </ul>
            <div className="mt-2 grid grid-cols-[6rem_1fr_auto] gap-2">
              <input className={inputCls} type="time" aria-label={t('समय')} value={sTime} onChange={(ev) => setSTime(ev.target.value)} />
              <input className={inputCls} placeholder={t('के हुन्छ')} aria-label={t('कार्यक्रम')} value={sTitle} onChange={(ev) => setSTitle(ev.target.value)} />
              <button type="button" className={btnSmall} disabled={!sTitle.trim()} onClick={() => { void save({ schedule: [...e.schedule, { id: crypto.randomUUID(), time: sTime, title: sTitle.trim() }] }); setSTime(''); setSTitle(''); }} aria-label={t('तालिकामा थप्नुहोस्')}><Plus className="h-4 w-4" aria-hidden="true" /></button>
            </div>
          </div>

          <div>
            <h3 className="mb-2 font-semibold">{t('तयारीका काम')}</h3>
            <ul className="space-y-1">
              {e.tasks.map((k) => (
                <li key={k.id} className="flex items-center gap-2">
                  <input type="checkbox" className="h-5 w-5" checked={k.done} onChange={() => void save({ tasks: e.tasks.map((x) => (x.id === k.id ? { ...x, done: !x.done } : x)) })} aria-label={k.title} />
                  <span className={`min-w-0 flex-1 ${k.done ? 'text-maroon-900/50 line-through' : ''}`}>{k.title}</span>
                  <button type="button" className={`${btnSmall} !min-h-8 text-crimson-700`} aria-label={t('हटाउनुहोस्')} onClick={() => void save({ tasks: e.tasks.filter((x) => x.id !== k.id) })}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex gap-2">
              <input className={inputCls} placeholder={t('नयाँ काम')} aria-label={t('नयाँ काम')} value={task} onChange={(ev) => setTask(ev.target.value)} />
              <button type="button" className={btnSmall} disabled={!task.trim()} onClick={() => { void save({ tasks: [...e.tasks, { id: crypto.randomUUID(), title: task.trim(), done: false, due: '' }] }); setTask(''); }} aria-label={t('काम थप्नुहोस्')}><Plus className="h-4 w-4" aria-hidden="true" /></button>
            </div>
          </div>

          {confirm ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-crimson-600/40 bg-crimson-600/10 p-3">
              <span className="mr-auto text-crimson-700">{t('यो कार्यक्रम लुकाउने?')}</span>
              <button type="button" className={`${btnSmall} border-crimson-700 bg-crimson-700 text-ivory-50`} onClick={() => void saveRecord('weddingEvents', e.id, body(e), true)}>{t('हो')}</button>
              <button type="button" className={btnSmall} onClick={() => setConfirm(false)}>{t('होइन')}</button>
            </div>
          ) : <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4" aria-hidden="true" />{t('कार्यक्रम हटाउनुहोस्')}</button>}
        </div>
      )}
    </li>
  );
}

export default function EventsView() {
  const { saveRecord } = useApp();
  const events = useRecords('weddingEvents', toEvent);
  const [title, setTitle] = useState('');
  const [adding, setAdding] = useState(false);
  if (!events) return null;
  const sorted = [...events].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  return (
    <>
      <Header title={t('कार्यक्रम')} sub={t('विवाह, रिसेप्सन र अन्य रीतिरिवाज')} />
      <main className="mx-auto max-w-2xl space-y-3 px-4 pt-4">
        <button type="button" className={`${btnPrimary} w-full`} onClick={() => setAdding((a) => !a)}><Plus className="h-5 w-5" aria-hidden="true" />{t('नयाँ कार्यक्रम')}</button>
        {adding && (
          <Card title={t('नयाँ कार्यक्रम')}>
            <Field label={t('नाम')}><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('जस्तै: विवाह')} /></Field>
            <button type="button" className={`${btnPrimary} mt-3 w-full`} disabled={!title.trim()} onClick={() => { const b = blank(); void saveRecord('weddingEvents', b.id, body({ ...b, title: title.trim() })); setTitle(''); }}>{t('थप्नुहोस्')}</button>
          </Card>
        )}
        {sorted.length === 0 ? <p className="rounded-xl bg-white px-4 py-6 text-center text-maroon-900/65">{t('अहिले कुनै कार्यक्रम छैन।')}</p> : <ul className="space-y-2">{sorted.map((e) => <Row key={e.id} e={e} />)}</ul>}
      </main>
    </>
  );
}
