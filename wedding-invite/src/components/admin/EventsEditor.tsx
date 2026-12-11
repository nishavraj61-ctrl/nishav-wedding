import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { BS_MONTHS_EN, BS_MONTHS_NE, BS_YEARS, bsToAd, daysInBsMonth } from '../../lib/bsDate';
import { formatAdDate } from '../../lib/format';
import { emptyEvent } from '../../lib/merge';
import type { EventInfo } from '../../types/invitation';
import { EVENT_SIDE_LABEL } from '../../lib/side';
import { BiField, btnGhost, btnSmall, inputCls, Label, TextField } from './ui';

interface Props {
  events: EventInfo[];
  countdownEventId: string;
  onChange: (events: EventInfo[]) => void;
  onCountdown: (id: string) => void;
}

export default function EventsEditor({ events, countdownEventId, onChange, onCountdown }: Props) {
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const patch = (id: string, p: Partial<EventInfo>) => onChange(events.map((e) => (e.id === id ? { ...e, ...p } : e)));

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= events.length) return;
    const next = events.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  const setBs = (e: EventInfo, p: { bsYear?: number; bsMonth?: number; bsDay?: number }) => {
    const y = p.bsYear ?? e.bsYear;
    const m = p.bsMonth ?? e.bsMonth;
    let d = p.bsDay ?? e.bsDay;
    if (y && m && d > daysInBsMonth(y, m)) d = daysInBsMonth(y, m); // e.g. day 32 in a 30 day month
    patch(e.id, { bsYear: y, bsMonth: m, bsDay: d });
  };

  const remove = (id: string) => {
    const next = events.filter((e) => e.id !== id);
    onChange(next);
    if (id === countdownEventId && next[0]) onCountdown(next[0].id);
    setConfirmId(null);
  };

  const add = () => {
    const e = emptyEvent();
    onChange([...events, e]);
    if (events.length === 0) onCountdown(e.id);
  };

  return (
    <div className="space-y-5">
      {events.length === 0 && <p className="rounded-xl bg-ivory-100 px-4 py-3 text-maroon-900/70">अहिले कुनै कार्यक्रम छैन। तल "नयाँ कार्यक्रम थप्नुहोस्" थिच्नुहोस्।</p>}

      {events.map((e, i) => {
        const days = e.bsYear && e.bsMonth ? daysInBsMonth(e.bsYear, e.bsMonth) : 32;
        const ad = e.bsYear && e.bsMonth && e.bsDay ? bsToAd(e.bsYear, e.bsMonth, e.bsDay) : '';
        const p = `ev-${e.id}`;
        return (
          <div key={e.id} className="space-y-5 rounded-2xl border border-gold-500/50 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="min-w-0 truncate text-lg font-semibold text-crimson-700">{e.titleNe || e.titleEn || `कार्यक्रम ${i + 1}`}</h3>
              <div className="flex shrink-0 gap-1.5">
                <button type="button" className={btnSmall} onClick={() => move(i, -1)} disabled={i === 0} aria-label="माथि सार्नुहोस् (Move up)">
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button type="button" className={btnSmall} onClick={() => move(i, 1)} disabled={i === events.length - 1} aria-label="तल सार्नुहोस् (Move down)">
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <BiField id={`${p}-title`} label="कार्यक्रमको नाम" ne={e.titleNe} en={e.titleEn} onNe={(v) => patch(e.id, { titleNe: v })} onEn={(v) => patch(e.id, { titleEn: v })} nePlaceholder="जस्तै: शुभ विवाह" enPlaceholder="e.g. Wedding Ceremony" />

            <fieldset>
              <legend className="mb-1.5 text-base font-semibold text-crimson-700">मिति (नेपाली / BS)</legend>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label htmlFor={`${p}-y`}>साल</Label>
                  <select id={`${p}-y`} className={inputCls} value={e.bsYear || ''} onChange={(ev) => setBs(e, { bsYear: Number(ev.target.value) || 0 })}>
                    <option value="">—</option>
                    {BS_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor={`${p}-m`}>महिना</Label>
                  <select id={`${p}-m`} className={inputCls} value={e.bsMonth || ''} onChange={(ev) => setBs(e, { bsMonth: Number(ev.target.value) || 0 })}>
                    <option value="">—</option>
                    {BS_MONTHS_NE.map((m, k) => (
                      <option key={m} value={k + 1}>
                        {m} ({BS_MONTHS_EN[k]})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor={`${p}-d`}>गते</Label>
                  <select id={`${p}-d`} className={inputCls} value={e.bsDay || ''} onChange={(ev) => setBs(e, { bsDay: Number(ev.target.value) || 0 })}>
                    <option value="">—</option>
                    {Array.from({ length: days }, (_, k) => k + 1).map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="mt-2 rounded-xl bg-ivory-100 px-3 py-2 text-base text-maroon-900">
                {ad ? (
                  <>
                    English (AD) मिति: <strong>{formatAdDate(ad, 'en')}</strong> — आफैं हिसाब भयो
                  </>
                ) : (
                  'महिना र गते छानेपछि English (AD) मिति आफैं देखिन्छ।'
                )}
              </p>
            </fieldset>

            <div>
              <Label htmlFor={`${p}-side`}>कसले देख्ने? (Who sees this event)</Label>
              <select id={`${p}-side`} className={inputCls} value={e.side ?? 'both'} onChange={(ev) => patch(e.id, { side: ev.target.value as EventInfo['side'] })} data-testid="event-side">
                <option value="both">{EVENT_SIDE_LABEL.both}</option>
                <option value="groom">{EVENT_SIDE_LABEL.groom}</option>
                <option value="bride">{EVENT_SIDE_LABEL.bride}</option>
              </select>
              <p className="mt-1 text-sm text-maroon-900/60">पक्ष छानेपछि त्यो पक्षका पाहुनाले मात्र यो कार्यक्रम देख्छन्। (e.g. Mehendi)</p>
            </div>
            <TextField id={`${p}-time`} type="time" label="कार्यक्रम सुरु हुने समय (नेपाल समय)" hint="Countdown यही समयसम्म गन्छ। थाहा छैन भने खाली छोड्नुहोस्।" value={e.ceremonyTime} onChange={(v) => patch(e.id, { ceremonyTime: v })} />

            <BiField id={`${p}-lagna`} label="शुभ लग्न" ne={e.lagnaNe} en={e.lagnaEn} onNe={(v) => patch(e.id, { lagnaNe: v })} onEn={(v) => patch(e.id, { lagnaEn: v })} nePlaceholder="जस्तै: बिहान ९:१५ बजे" enPlaceholder="e.g. 9:15 AM" />
            <BiField id={`${p}-venue`} label="स्थानको नाम" ne={e.venueNe} en={e.venueEn} onNe={(v) => patch(e.id, { venueNe: v })} onEn={(v) => patch(e.id, { venueEn: v })} />
            <BiField id={`${p}-addr`} label="ठेगाना" ne={e.addressNe} en={e.addressEn} onNe={(v) => patch(e.id, { addressNe: v })} onEn={(v) => patch(e.id, { addressEn: v })} multiline rows={2} />
            <TextField id={`${p}-map`} type="url" inputMode="url" label="Google Maps link" hint="Google Maps मा ठाउँ खोलेर Share > Copy link गर्नुहोस्, अनि यहाँ paste गर्नुहोस्।" placeholder="https://maps.app.goo.gl/..." value={e.mapUrl} onChange={(v) => patch(e.id, { mapUrl: v })} />

            <label className="flex min-h-12 items-center gap-3 rounded-xl bg-ivory-100 px-4 py-2 text-base text-maroon-900">
              <input type="radio" name="countdown-event" className="h-5 w-5 accent-[#7f1626]" checked={countdownEventId === e.id} onChange={() => onCountdown(e.id)} />
              यो कार्यक्रमको Countdown देखाउने
            </label>

            {confirmId === e.id ? (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-crimson-600/40 bg-crimson-600/10 p-3">
                <span className="mr-auto text-base text-crimson-700">पक्का हटाउने?</span>
                <button type="button" className={`${btnSmall} border-crimson-700 bg-crimson-700 text-ivory-50 hover:bg-maroon-800`} onClick={() => remove(e.id)}>
                  हो, हटाउनुहोस्
                </button>
                <button type="button" className={btnSmall} onClick={() => setConfirmId(null)}>
                  होइन
                </button>
              </div>
            ) : (
              <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => setConfirmId(e.id)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                यो कार्यक्रम हटाउनुहोस्
              </button>
            )}
          </div>
        );
      })}

      <button type="button" className={`${btnGhost} w-full`} onClick={add}>
        <Plus className="h-5 w-5" aria-hidden="true" />
        नयाँ कार्यक्रम थप्नुहोस्
      </button>
    </div>
  );
}
