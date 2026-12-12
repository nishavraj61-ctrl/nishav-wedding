import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, ExternalLink, MessageCircle, Send } from 'lucide-react';
import { db } from '../lib/db';
import { useApp } from '../lib/app';
import { useLang } from '../lib/i18n';
import { guestUrl, useCountryCode, useInviteBase } from '../lib/inviteApi';
import { DEFAULT_TEMPLATES, fillTemplate, whatsappUrl } from '../lib/inviteMsg';
import { shareViaMessenger } from '../lib/messenger';
import { normaliseName, normalisePhone } from '../lib/names';
import { toInviteState, useRecords, type InviteStatus } from '../lib/records';
import type { Guest } from '../types';
import { btnSmall, CopyButton, inputCls, Segmented } from './ui';

/** Which list is open: one invitation status, "not marked sent at all", or "never opened the link". */
export type ListKind = InviteStatus | 'notSent' | 'notOpened';
const STATUS_LABEL: Record<InviteStatus, string> = { not_sent: 'पठाइएको छैन', ready: 'तयार', sent: 'पठाइयो', pending: 'पर्खँदै' };
type Sort = 'name' | 'new' | 'status';
const ORDER: Record<InviteStatus, number> = { not_sent: 0, ready: 1, pending: 2, sent: 3 };

/** Filtered guest list behind a clickable dashboard number, with quick Open / Copy / WhatsApp / Messenger actions. */
export default function GuestStatusList({ kind, onBack }: { kind: ListKind; onBack: () => void }) {
  const app = useApp();
  const { t } = useLang();
  const data = useLiveQuery(async () => ({ guests: await db.guests.orderBy('createdAt').toArray(), opens: await db.opens.toArray(), saved: await db.settings.get('messageTemplates') }), []);
  const states = useRecords('invitationStatus', toInviteState);
  const { base } = useInviteBase();
  const cc = useCountryCode();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('name');
  const [note, setNote] = useState('');

  const openBy = useMemo(() => new Map((data?.opens ?? []).map((o) => [o.token, o.count])), [data]);
  const stBy = useMemo(() => new Map((states ?? []).map((s) => [s.guestId, s])), [states]);
  if (!data || !states) return null;
  const stat = (g: Guest): InviteStatus => stBy.get(g.id)?.status ?? 'not_sent';

  const inList = (g: Guest) => (kind === 'notOpened' ? !(openBy.get(g.token) ?? 0) : kind === 'notSent' ? stat(g) !== 'sent' : stat(g) === kind);
  const nq = normaliseName(q);
  const rows = data.guests
    .filter(inList)
    .filter((g) => !q.trim() || normaliseName(g.nameNe || g.nameEn).includes(nq) || normaliseName(g.nameEn).includes(nq) || (normalisePhone(q) !== '' && normalisePhone(g.phone).includes(normalisePhone(q))))
    .sort((a, b) => (sort === 'name' ? (a.nameNe || a.nameEn).localeCompare(b.nameNe || b.nameEn) : sort === 'status' ? ORDER[stat(a)] - ORDER[stat(b)] : b.createdAt - a.createdAt));

  const title = kind === 'notOpened' ? t('Link नखोलेका') : kind === 'notSent' ? t('पठाइयो चिन्ह नलागेका') : t(STATUS_LABEL[kind]);
  const hint = kind === 'notOpened' ? t('यिनले आफ्नो personal link अहिलेसम्म खोलेका छैनन्।') : kind === 'notSent' ? t('यिनलाई तपाईंले "पठाइयो" चिन्ह लगाउनुभएको छैन।') : '';

  const message = (g: Guest) => {
    const tpl = (typeof data.saved?.data.ne === 'string' && (data.saved.data.ne as string).trim()) || DEFAULT_TEMPLATES.ne;
    return fillTemplate(tpl, { salutation: g.salutationNe || g.nameNe || g.nameEn, name: g.nameNe || g.nameEn, link: guestUrl(base, g) });
  };
  /** Opening WhatsApp / Messenger is sharing ACTIVITY only; it never marks the invitation "sent". */
  const noteShared = (g: Guest) => {
    const cur = stBy.get(g.id);
    void app.saveRecord('invitationStatus', g.id, { status: cur?.status === 'not_sent' || !cur ? 'ready' : cur.status, shareCount: (cur?.shareCount ?? 0) + 1, lastSharedAt: new Date().toISOString(), updateNoticeAt: cur?.updateNoticeAt ?? '' });
  };
  const markSent = (g: Guest) => {
    const cur = stBy.get(g.id);
    void app.saveRecord('invitationStatus', g.id, { status: 'sent', shareCount: cur?.shareCount ?? 0, lastSharedAt: cur?.lastSharedAt ?? '', updateNoticeAt: cur?.updateNoticeAt ?? '' });
  };
  const messenger = async (g: Guest) => {
    const r = await shareViaMessenger(guestUrl(base, g));
    if (r === 'opened') noteShared(g);
    setNote(r === 'opened' ? t('Messenger खुल्यो; त्यहाँ कसलाई पठाउने छान्नुहोस्। पठाएपछि "पठाइयो" थिच्नुहोस्।') : r === 'copied' ? t('Messenger खुलेन, त्यसैले link copy गरियो। Messenger खोलेर paste गर्नुहोस्।') : t('Link copy गर्न सकिएन। तलको link आफैँ copy गर्नुहोस्।'));
  };

  return (
    <>
      <div className="bg-gradient-to-b from-maroon-800 to-maroon-950 px-4 pb-4 pt-3 text-gold-300">
        <div className="mx-auto max-w-2xl">
          <button type="button" onClick={onBack} className="mb-1 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-gold-400/60 px-3 text-sm"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('सारांशमा फर्कनुहोस्')}</button>
          <h1 className="text-2xl font-semibold">{title} · {rows.length}</h1>
          {hint && <p className="text-sm text-gold-300/80">{hint}</p>}
        </div>
      </div>
      <main className="mx-auto max-w-2xl space-y-3 px-4 pt-4">
        <input className={inputCls} type="search" placeholder={t('नाम वा फोनले खोज्नुहोस्')} aria-label={t('खोज्नुहोस्')} value={q} onChange={(e) => setQ(e.target.value)} />
        <Segmented<Sort> label={t('क्रम')} value={sort} onChange={setSort} options={[{ v: 'name', label: t('नाम') }, { v: 'new', label: t('नयाँ पहिले') }, { v: 'status', label: t('स्थिति') }]} />
        {note && <p className="rounded-xl bg-ivory-100 px-3 py-2 text-sm" role="status">{note}</p>}
        {rows.length === 0 ? (
          <p className="rounded-2xl border border-gold-500/40 bg-white p-4 text-center text-maroon-900/70">{t('अहिले कोही छैन।')}</p>
        ) : (
          <ul className="space-y-3">
            {rows.map((g) => {
              const s = stat(g);
              const opened = openBy.get(g.token) ?? 0;
              const link = guestUrl(base, g);
              return (
                <li key={g.id} className="rounded-2xl border border-gold-500/50 bg-white p-3" data-testid="status-row">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-lg font-semibold">{g.nameNe || g.nameEn}</p>
                      <p className="text-sm text-maroon-900/60">{g.phone || t('फोन छैन')}{g.group ? ` · ${g.group}` : ''}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1 text-xs">
                      <span className={`rounded-full px-2.5 py-1 ${s === 'sent' ? 'bg-green-100 text-green-800' : s === 'ready' ? 'bg-gold-400/40' : s === 'pending' ? 'bg-ivory-200' : 'bg-crimson-600/10 text-crimson-700'}`}>{t(STATUS_LABEL[s])}</span>
                      <span className={`rounded-full px-2.5 py-1 ${opened ? 'bg-green-100 text-green-800' : 'bg-ivory-200 text-maroon-900/70'}`}>{opened ? t('Link खोल्यो · {n}', { n: opened }) : t('Link नखोलेको')}</span>
                    </div>
                  </div>
                  <p className="mt-2 break-all rounded-lg bg-ivory-100 px-2 py-1.5 text-xs text-maroon-900/75">{link}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <a href={link} target="_blank" rel="noopener noreferrer" className={btnSmall}><ExternalLink className="h-4 w-4" aria-hidden="true" />{t('खोल्नुहोस्')}</a>
                    <CopyButton text={link} label={t('Link copy')} doneLabel={t('Copy भयो ✓')} />
                    <a href={whatsappUrl(g.phone, message(g), cc)} target="_blank" rel="noopener noreferrer" onClick={() => noteShared(g)} className={`${btnSmall} !border-green-700 !text-green-800`}><MessageCircle className="h-4 w-4" aria-hidden="true" />WhatsApp</a>
                    <button type="button" className={`${btnSmall} !border-blue-700 !text-blue-800`} onClick={() => void messenger(g)}><Send className="h-4 w-4" aria-hidden="true" />Messenger</button>
                    {s !== 'sent' && <button type="button" className={btnSmall} onClick={() => markSent(g)}>{t('पठाइयो चिन्ह लगाउनुहोस्')}</button>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
