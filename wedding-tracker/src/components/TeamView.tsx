import { useState } from 'react';
import { CalendarClock, ChevronDown, MessageCircle, Phone, Plus, Trash2, UserPlus } from 'lucide-react';
import { useApp } from '../lib/app';
import { useLang } from '../lib/i18n';
import { useCountryCode } from '../lib/inviteApi';
import { telUrl, whatsappUrl } from '../lib/inviteMsg';
import { TEAM_CATEGORIES, todayStr, toMember, toTeamTask, useRecords, type TeamCategory, type TeamMember, type TeamTask } from '../lib/records';
import { btnPrimary, btnSmall, Card, CopyButton, DraftInput, Field, Header, inputCls, Segmented, Stat } from './ui';

const CAT_LABEL: Record<TeamCategory, string> = { family: 'परिवार', relatives: 'नातेदार', friends: 'साथीभाइ', hall: 'हल / स्थल', catering: 'खाना / क्याटरिङ', decoration: 'सजावट', photo: 'फोटो / भिडियो', transport: 'यातायात', reception: 'स्वागत / अतिथि', other: 'अन्य' };
type Filter = 'all' | 'pending' | 'done' | 'late';

const blankMember = (): TeamMember => ({ id: crypto.randomUUID(), name: '', phone: '', category: 'family', responsibility: '', notes: '' });

function MemberCard({ m, tasks, filter }: { m: TeamMember; tasks: TeamTask[]; filter: Filter }) {
  const { saveRecord } = useApp();
  const { t } = useLang();
  const cc = useCountryCode();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const today = todayStr();
  const patch = (p: Partial<TeamMember>) => saveRecord('team', m.id, { ...m, ...p });
  const mine = tasks.filter((x) => x.memberId === m.id);
  const shown = mine.filter((x) => filter === 'all' || (filter === 'pending' && !x.done) || (filter === 'done' && x.done) || (filter === 'late' && !x.done && x.due && x.due < today));
  const saveTask = (x: TeamTask, p: Partial<TeamTask>) => saveRecord('teamTasks', x.id, { ...x, ...p });
  return (
    <li className="overflow-hidden rounded-2xl border border-gold-500/50 bg-white">
      <button type="button" className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{m.name || t('(नाम छैन)')}</span>
          <span className="block truncate text-sm text-maroon-900/60">{[t(CAT_LABEL[m.category]), m.responsibility].filter(Boolean).join(' · ')}</span>
          <span className="block text-sm text-maroon-900/70">{t('काम: {done}/{all} सकिएको', { done: mine.filter((x) => x.done).length, all: mine.length })}</span>
        </span>
        <ChevronDown className={`h-5 w-5 text-gold-600 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      <div className="flex flex-wrap gap-2 px-4 pb-3">
        {m.phone ? (
          <>
            <a className={btnSmall} href={telUrl(m.phone)}><Phone className="h-4 w-4" aria-hidden="true" />{t('Call')}</a>
            <a className={btnSmall} href={whatsappUrl(m.phone, '', cc)} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4" aria-hidden="true" />WhatsApp</a>
            <CopyButton className={btnSmall} text={m.phone} label={t('नम्बर copy')} doneLabel={t('Copy भयो ✓')} />
          </>
        ) : <span className="text-sm text-maroon-900/50">{t('फोन राखिएको छैन')}</span>}
      </div>

      {open && (
        <div className="space-y-3 border-t border-gold-500/30 p-4">
          <Field label={t('नाम')}><DraftInput value={m.name} onCommit={(x) => void patch({ name: x })} /></Field>
          <Field label={t('फोन')}><DraftInput type="tel" inputMode="tel" value={m.phone} onCommit={(x) => void patch({ phone: x })} /></Field>
          <Field label={t('समूह (category)')}>
            <select className={inputCls} value={m.category} onChange={(e) => void patch({ category: e.target.value as TeamCategory })}>
              {TEAM_CATEGORIES.map((c) => <option key={c} value={c}>{t(CAT_LABEL[c])}</option>)}
            </select>
          </Field>
          <Field label={t('जिम्मेवारी')}><DraftInput value={m.responsibility} placeholder={t('जस्तै: खाना हेर्ने')} onCommit={(x) => void patch({ responsibility: x })} /></Field>
          <Field label={t('महत्त्वपूर्ण टिप्पणी')}><DraftInput value={m.notes} onCommit={(x) => void patch({ notes: x })} /></Field>

          {confirm ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-crimson-600/40 bg-crimson-600/10 p-3">
              <span className="mr-auto text-crimson-700">{t('यो सदस्यलाई लुकाउने?')}</span>
              <button type="button" className={`${btnSmall} border-crimson-700 bg-crimson-700 text-ivory-50`} onClick={() => void saveRecord('team', m.id, { ...m }, true)}>{t('हो')}</button>
              <button type="button" className={btnSmall} onClick={() => setConfirm(false)}>{t('होइन')}</button>
            </div>
          ) : <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4" aria-hidden="true" />{t('हटाउनुहोस्')}</button>}
        </div>
      )}

      <div className="border-t border-gold-500/30 px-4 py-3">
        <p className="mb-2 flex items-center gap-1.5 text-sm font-medium"><CalendarClock className="h-4 w-4" aria-hidden="true" />{t('दिइएका कामहरू')}</p>
        {shown.length === 0 ? <p className="text-sm text-maroon-900/55">{t('अहिले कोही छैन।')}</p> : (
          <ul className="space-y-2">
            {shown.map((x) => (
              <li key={x.id} className="flex items-center gap-2">
                <input type="checkbox" className="h-6 w-6 shrink-0" checked={x.done} aria-label={x.title} onChange={() => void saveTask(x, { done: !x.done })} />
                <span className={`min-w-0 flex-1 ${x.done ? 'text-maroon-900/50 line-through' : ''}`}>
                  {x.title}
                  {x.due && <span className={`block text-xs ${!x.done && x.due < today ? 'text-crimson-700' : 'text-maroon-900/55'}`}>{t('म्याद')}: {x.due}{!x.done && x.due < today ? ` · ${t('म्याद नाघ्यो')}` : ''}</span>}
                </span>
                <button type="button" className={`${btnSmall} !min-h-8 text-crimson-700`} aria-label={t('हटाउनुहोस्')} onClick={() => void saveRecord('teamTasks', x.id, { ...x }, true)}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <input className={inputCls} placeholder={t('नयाँ काम')} aria-label={t('नयाँ काम')} value={title} onChange={(e) => setTitle(e.target.value)} />
          <input className={`${inputCls} !w-auto`} type="date" aria-label={t('म्याद')} value={due} onChange={(e) => setDue(e.target.value)} />
        </div>
        <button type="button" className={`${btnSmall} mt-2`} disabled={!title.trim()} onClick={() => { void saveRecord('teamTasks', crypto.randomUUID(), { memberId: m.id, title: title.trim(), due, done: false, notes: '' }); setTitle(''); setDue(''); }}><Plus className="h-4 w-4" aria-hidden="true" />{t('काम थप्नुहोस्')}</button>
      </div>
    </li>
  );
}

/** Management team: private contacts, responsibilities and assigned tasks. Kept apart from wedding guests. */
export default function TeamView() {
  const { saveRecord } = useApp();
  const { t } = useLang();
  const members = useRecords('team', toMember);
  const tasks = useRecords('teamTasks', toTeamTask);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<TeamMember>(blankMember());
  const [filter, setFilter] = useState<Filter>('all');
  if (!members || !tasks) return null;
  const today = todayStr();
  const live = tasks.filter((x) => members.some((m) => m.id === x.memberId));
  const done = live.filter((x) => x.done).length;
  const late = live.filter((x) => !x.done && x.due && x.due < today).length;

  const add = async () => {
    if (!draft.name.trim()) return;
    await saveRecord('team', draft.id, { ...draft, name: draft.name.trim(), phone: draft.phone.trim() });
    setDraft(blankMember());
    setAdding(false);
  };

  return (
    <>
      <Header title={t('Management Team')} sub={t('सम्पर्क, जिम्मेवारी र कामहरू (निजी)')} />
      <main className="mx-auto max-w-2xl space-y-3 px-4 pt-4">
        <div className="grid grid-cols-4 gap-2">
          <Stat label={t('सदस्य')} value={members.length} />
          <Stat label={t('बाँकी काम')} value={live.length - done} />
          <Stat label={t('सकिएको')} value={done} />
          <Stat label={t('म्याद नाघेको')} value={late} />
        </div>
        <Segmented label={t('फिल्टर')} value={filter} onChange={setFilter} options={[{ v: 'all', label: t('सबै') }, { v: 'pending', label: t('बाँकी') }, { v: 'done', label: t('सकिएको') }, { v: 'late', label: t('म्याद नाघेको') }]} />
        <button type="button" className={`${btnPrimary} w-full`} onClick={() => setAdding((a) => !a)}><UserPlus className="h-5 w-5" aria-hidden="true" />{t('नयाँ सदस्य')}</button>
        {adding && (
          <Card title={t('नयाँ सदस्य')}>
            <div className="space-y-3">
              <Field label={t('नाम')}><input className={inputCls} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
              <Field label={t('फोन')}><input className={inputCls} type="tel" inputMode="tel" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} /></Field>
              <Field label={t('समूह (category)')}>
                <select className={inputCls} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as TeamCategory })}>
                  {TEAM_CATEGORIES.map((c) => <option key={c} value={c}>{t(CAT_LABEL[c])}</option>)}
                </select>
              </Field>
              <Field label={t('जिम्मेवारी')}><input className={inputCls} value={draft.responsibility} onChange={(e) => setDraft({ ...draft, responsibility: e.target.value })} placeholder={t('जस्तै: खाना हेर्ने')} /></Field>
              <button type="button" className={`${btnPrimary} w-full`} disabled={!draft.name.trim()} onClick={() => void add()}>{t('थप्नुहोस्')}</button>
            </div>
          </Card>
        )}
        {members.length === 0 ? <p className="rounded-xl bg-white px-4 py-6 text-center text-maroon-900/65">{t('अहिले कोही छैन।')}</p> : <ul className="space-y-2">{members.map((m) => <MemberCard key={m.id} m={m} tasks={live} filter={filter} />)}</ul>}
        <p className="text-center text-sm text-maroon-900/55">{t('यी जानकारी निजी छन् र पाहुना सूचीभन्दा अलग राखिएका छन्।')}</p>
      </main>
    </>
  );
}
