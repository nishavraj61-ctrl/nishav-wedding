import { useMemo, useState } from 'react';
import { FONT_OPTIONS } from '../../lib/fonts';
import { PRESETS, DEFAULT_BLESSING, DEFAULT_DESIGN } from '../../lib/traditional';
import { DEFAULT_TEXTS, MAX_BLOCKS, MAX_TEXT, SLOTS, TEXT_TOKENS, diffBrideTexts, effective, isOverridden, resolveBrideTexts } from '../../lib/cardText';
import { cardInputFor } from '../../lib/traditionalCard';
import { useFamilyList } from '../../hooks/useFamilyList';
import TraditionalCard from '../public/trad/TraditionalCard';
import type { Lang } from '../../lib/lang';
import type { BlockSlot, FamilySide, InvitationData, LangTexts, TextKey, TraditionalDesign, TraditionalInvitation } from '../../types/invitation';
import { btnSmall, inputCls, Label, TextField } from './ui';

interface Props {
  value: TraditionalInvitation;
  data: InvitationData;
  onChange: (v: TraditionalInvitation) => void;
}

function SideForm({ id, title, side, onChange }: { id: string; title: string; side: FamilySide; onChange: (s: FamilySide) => void }) {
  const set = (p: Partial<FamilySide>) => onChange({ ...side, ...p });
  return (
    <fieldset className="space-y-4 rounded-2xl border border-gold-500/50 p-4">
      <legend className="px-2 font-semibold text-crimson-700">{title}</legend>
      <TextField id={`${id}-name`} label={id === 'tg' ? 'वरको नाम' : 'वधूको नाम'} value={side.name} onChange={(v) => set({ name: v })} />
      <TextField id={`${id}-father`} label="बुबाको नाम" value={side.fatherName} onChange={(v) => set({ fatherName: v })} />
      <div>
        <Label htmlFor={`${id}-status`}>बुबाको अवस्था</Label>
        <select id={`${id}-status`} className={inputCls} value={side.fatherStatus} onChange={(e) => set({ fatherStatus: e.target.value === 'late' ? 'late' : 'alive' })}>
          <option value="alive">जीवित</option>
          <option value="late">स्वर्गीय</option>
        </select>
      </div>
      <TextField id={`${id}-mother`} label="आमाको नाम" value={side.motherName} onChange={(v) => set({ motherName: v })} />
      <TextField id={`${id}-addr`} label="पारिवारिक ठेगाना" value={side.address} onChange={(v) => set({ address: v })} />
      <TextField id={`${id}-extra`} label="थप परिचय (ऐच्छिक)" value={side.extra} onChange={(v) => set({ extra: v })} multiline rows={2} />
    </fieldset>
  );
}

/** निमन्त्रणा व्यवस्थापन → जानकारी → पारिवारिक विवरण (Nepali only; every field optional). */
export function FamilyEditor({ value, onChange }: Pick<Props, "value" | "onChange">) {
  return (
    <div className="space-y-5">
      <SideForm id="tg" title="वर पक्ष" side={value.groom} onChange={(groom) => onChange({ ...value, groom })} />
      <SideForm id="tb" title="वधू पक्ष" side={value.bride} onChange={(bride) => onChange({ ...value, bride })} />
      <TextField
        id="t-msg"
        label="निमन्त्रणा सन्देश"
        hint={`खाली छोडेमा यो पाठ प्रयोग हुन्छ: ${DEFAULT_BLESSING}`}
        value={value.invitationMessage}
        onChange={(v) => onChange({ ...value, invitationMessage: v })}
        multiline
        rows={4}
      />
      <p className="text-sm text-maroon-900/60">पूरा नमुना तल "परम्परागत निमन्त्रणा पत्र" भागमा हेर्न सकिन्छ।</p>
    </div>
  );
}

const SAMPLE_GUEST = { ne: 'श्रीमान् रामबहादुर थापा ज्यू', en: 'Mr. Ram Bahadur Thapa' };

const sizeRows: { key: 'titleSize' | 'bodySize' | 'paragraphSpacing'; label: string; min: number; max: number; step: number }[] = [
  { key: 'titleSize', label: 'शीर्षकको आकार', min: 0.7, max: 1.4, step: 0.05 },
  { key: 'bodySize', label: 'लेखनको आकार', min: 0.7, max: 1.4, step: 0.05 },
  { key: 'paragraphSpacing', label: 'अनुच्छेद दूरी', min: 0.6, max: 1.6, step: 0.1 },
];

/** निमन्त्रणा व्यवस्थापन → डिजाइन → परम्परागत निमन्त्रणा पत्र, with a live preview. */
export function DesignEditor({ value, data, onChange }: Props) {
  const d = value.design;
  const [lang, setLang] = useState<Lang>('ne');
  const [prevSide, setPrevSide] = useState<'groom' | 'bride'>('groom');
  const { list } = useFamilyList(prevSide);
  const set = (p: Partial<TraditionalDesign>) => onChange({ ...value, design: { ...d, ...p } });
  const family = useMemo(() => cardInputFor({ ...data, traditionalInvitation: value }, '', prevSide, list).family, [data, value, prevSide, list]);
  const check = (id: keyof TraditionalDesign, label: string) => (
    <label className="flex min-h-11 items-center gap-3 text-base text-maroon-900">
      <input type="checkbox" className="h-5 w-5" checked={Boolean(d[id])} onChange={(e) => set({ [id]: e.target.checked })} data-testid={`design-${id}`} />
      {label}
    </label>
  );
  return (
    <div className="space-y-5">
      <div>
        <Label>डिजाइन (रङ्ग शैली)</Label>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(Object.keys(PRESETS) as TraditionalDesign['preset'][]).map((id) => (
            <button key={id} type="button" onClick={() => set({ preset: id, bgColor: '', borderColor: '' })} aria-pressed={d.preset === id} data-testid={`preset-${id}`} className={`${btnSmall} justify-start gap-3 py-2 ${d.preset === id ? 'ring-2 ring-crimson-700' : ''}`}>
              <span className="h-6 w-6 rounded-full border-2" style={{ background: PRESETS[id].bg, borderColor: PRESETS[id].border }} />
              {PRESETS[id].label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="d-bg">पृष्ठभूमि रङ्ग</Label>
          <input id="d-bg" type="color" className="h-12 w-full rounded-xl border border-gold-500/60" value={d.bgColor || PRESETS[d.preset].bg} onChange={(e) => set({ bgColor: e.target.value })} />
        </div>
        <div>
          <Label htmlFor="d-bd">सुनौलो किनारा रङ्ग</Label>
          <input id="d-bd" type="color" className="h-12 w-full rounded-xl border border-gold-500/60" value={d.borderColor || PRESETS[d.preset].border} onChange={(e) => set({ borderColor: e.target.value })} />
        </div>
      </div>
      <div>
        {check('showOrnaments', 'किनारा र कुना सजावट')}
        {check('showGanesh', 'ॐ / श्री गणेश चिन्ह')}
        {check('showCouple', 'वर-वधूको चित्र')}
      </div>
      <div>
        <Label htmlFor="d-font">नेपाली फन्ट</Label>
        <select id="d-font" className={inputCls} value={d.fontId} onChange={(e) => set({ fontId: e.target.value })}>
          {FONT_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>{o.label}</option>
          ))}
        </select>
      </div>
      {sizeRows.map((r) => (
        <div key={r.key}>
          <Label htmlFor={`d-${r.key}`}>{r.label}: {d[r.key].toFixed(2)}</Label>
          <input id={`d-${r.key}`} type="range" className="w-full" min={r.min} max={r.max} step={r.step} value={d[r.key]} onChange={(e) => set({ [r.key]: Number(e.target.value) })} />
        </div>
      ))}
      <div>
        <Label htmlFor="d-ls">अक्षर दूरी: {d.letterSpacing}px</Label>
        <input id="d-ls" type="range" className="w-full" min={0} max={4} step={0.5} value={d.letterSpacing} onChange={(e) => set({ letterSpacing: Number(e.target.value) })} />
      </div>
      <div>
        <Label htmlFor="d-num">अङ्क शैली</Label>
        <select id="d-num" className={inputCls} value={d.numerals} onChange={(e) => set({ numerals: e.target.value === 'latin' ? 'latin' : 'nepali' })}>
          <option value="nepali">नेपाली अङ्क (२०८४)</option>
          <option value="latin">अङ्ग्रेजी अङ्क (2084)</option>
        </select>
      </div>
      <button type="button" className={btnSmall} onClick={() => set({ ...DEFAULT_DESIGN })}>डिजाइन पूर्वनिर्धारितमा फर्काउनुहोस्</button>
      <div>
        <Label>प्रिभ्यू (पाहुनाले यही देख्छन्, यही डाउनलोड हुन्छ)</Label>
        <div className="mb-2 flex flex-wrap gap-2">
          {(['ne', 'en'] as const).map((l) => (
            <button key={l} type="button" className={`${btnSmall} ${lang === l ? 'ring-2 ring-crimson-700' : ''}`} aria-pressed={lang === l} onClick={() => setLang(l)}>{l === 'ne' ? 'नेपाली' : 'English'}</button>
          ))}
          {(['groom', 'bride'] as const).map((s2) => (
            <button key={s2} type="button" className={`${btnSmall} ${prevSide === s2 ? 'ring-2 ring-crimson-700' : ''}`} aria-pressed={prevSide === s2} onClick={() => setPrevSide(s2)}>{s2 === 'groom' ? 'दुलहा पक्षको लिंक' : 'दुलही पक्षको लिंक'}</button>
          ))}
        </div>
        <div className="mx-auto max-w-md" data-no-swipe data-testid="admin-card-preview">
          <TraditionalCard data={{ ...data, traditionalInvitation: value }} lang={lang} family={family} guest={lang === 'en' ? SAMPLE_GUEST.en : SAMPLE_GUEST.ne} instant />
        </div>
      </div>
    </div>
  );
}


/* ------------------------------------------------------------------ editable invitation wording */
const SECTIONS: { key: TextKey; label: string; hint?: string; rows: number }[] = [
  { key: 'ganesh', label: '॥ श्री गणेशाय नमः ॥ (माथिको पङ्क्ति)', rows: 1 },
  { key: 'mangal', label: 'मङ्गलाचरण', rows: 3 },
  { key: 'title', label: '१. हार्दिक निमन्त्रणा शीर्षक', rows: 1 },
  { key: 'greeting', label: '२. पाहुनाको व्यक्तिगत अभिवादन', hint: 'शीर्षकको ठीक मुनि देखिन्छ। {guest} = पाहुनाको आफ्नै नाम/सम्बोधन।', rows: 1 },
  { key: 'groom', label: '३. वर पक्षको परिचय', hint: 'जस्तै: हाम्रा आयुष्मान सुपुत्र श्री {name} (सुपुत्रः {parents}) को', rows: 3 },
  { key: 'bride', label: '४. वधू पक्षको परिचय', hint: 'जस्तै: {address} निवासी हाम्री आयुष्मती सुपुत्री सुश्री {name} (सुपुत्री: {parents}) सँग', rows: 3 },
  { key: 'mainBefore', label: '५क. मुख्य निमन्त्रणा अनुच्छेद (शुभ-विवाह भन्दा माथि)', rows: 2 },
  { key: 'wedding', label: '६. शुभ-विवाह शीर्षक', rows: 1 },
  { key: 'mainAfter', label: '५ख. मुख्य निमन्त्रणा अनुच्छेद (शुभ-विवाह भन्दा तल)', hint: 'निमन्त्रणा सन्देश (पारिवारिक विवरणमा) भन्दा यही पाठ प्राथमिक हुन्छ।', rows: 4 },
  { key: 'darshan', label: '७. दर्शनाभिलाषी शीर्षक', rows: 1 },
  { key: 'prarthi', label: '७. प्रार्थी शीर्षक', rows: 1 },
  { key: 'difficulty', label: '७. असमर्थताको लागि (लेबल)', rows: 1 },
];
const TOKEN_LABEL: Record<string, string> = { guest: 'पाहुना', name: 'नाम', parents: 'अभिभावक', address: 'ठेगाना', extra: 'थप परिचय' };
const SLOT_LABEL: Record<BlockSlot, string> = { afterTitle: 'शीर्षक/नाम मुनि', beforeFamily: 'परिचय अनुच्छेद माथि', afterFamily: 'परिचय अनुच्छेद तल', endOfCard: 'पत्रको अन्त्यमा' };

/** निमन्त्रणा व्यवस्थापन → डिजाइन → निमन्त्रणा पाठ: edit / add / delete every sentence, Nepali and English apart. */
export function TextEditor({ value: stored, data, onChange: emitStored, side = 'groom' }: Props & { side?: 'groom' | 'bride' }) {
  // the bride side's admin edits only her own layer (brideTexts) laid over the shared wording; everyone else edits the shared wording
  const asBride = side === 'bride';
  const value = useMemo(() => (asBride ? { ...stored, texts: resolveBrideTexts(stored.texts, stored.brideTexts) } : stored), [asBride, stored]);
  const onChange = (next: TraditionalInvitation) => emitStored(asBride ? { ...stored, brideTexts: diffBrideTexts(stored.texts, next.texts) } : next);
  const [lang, setLang] = useState<Lang>('ne');
  const [prevSide, setPrevSide] = useState<'groom' | 'bride'>('groom');
  const { list } = useFamilyList(prevSide);
  const lt: LangTexts = value.texts[lang];
  const setLt = (next: LangTexts) => onChange({ ...value, texts: { ...value.texts, [lang]: next } });
  const family = useMemo(() => cardInputFor({ ...data, traditionalInvitation: value }, '', prevSide, list).family, [data, value, prevSide, list]);
  const setVal = (key: TextKey, text: string | null) => {
    const values = { ...lt.values };
    if (text === null || text === DEFAULT_TEXTS[lang][key]) delete values[key];
    else values[key] = text.slice(0, MAX_TEXT);
    setLt({ ...lt, values });
  };
  const setBlock = (id: string, p: Partial<{ text: string; slot: BlockSlot }>) => setLt({ ...lt, custom: lt.custom.map((b) => (b.id === id ? { ...b, ...p } : b)) });
  const addBlock = () => lt.custom.length < MAX_BLOCKS && setLt({ ...lt, custom: [...lt.custom, { id: `b${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, text: '', slot: 'afterFamily' }] });
  const delBlock = (id: string) => setLt({ ...lt, custom: lt.custom.filter((b) => b.id !== id) });
  const eff = (k: TextKey) => effective(value.texts, lang, k);
  return (
    <div className="space-y-5" data-testid="text-editor">
      <p className="rounded-xl bg-ivory-100 px-4 py-3 text-base text-maroon-900/80">
        यहाँ निमन्त्रणा पत्रका तयारी वाक्य बदल्न, मेट्न वा नयाँ पाठ थप्न सकिन्छ। नाम र ठेगाना {'{ }'} भित्र लेखिन्छ (जस्तै {'{name}'}) र "पारिवारिक विवरण" बाट आफैं भरिन्छ।
        {' '}[ ] भित्रको भाग खाली भए त्यो भाग आफैं हट्छ। नेपाली र English छुट्टाछुट्टै सम्हालिन्छ।
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="भाषा">
        {(['ne', 'en'] as const).map((l) => (
          <button key={l} type="button" className={`${btnSmall} ${lang === l ? 'ring-2 ring-crimson-700' : ''}`} aria-pressed={lang === l} data-testid={`text-lang-${l}`} onClick={() => setLang(l)}>
            {l === 'ne' ? 'नेपाली पाठ' : 'English text'}
          </button>
        ))}
      </div>

      {SECTIONS.map((sec) => {
        const over = isOverridden(value.texts, lang, sec.key);
        const cur = eff(sec.key);
        const deleted = over && cur === '';
        const tokens = TEXT_TOKENS[sec.key] ?? [];
        return (
          <div key={sec.key} className="space-y-2 rounded-2xl border border-gold-500/40 p-3" data-testid={`text-section-${sec.key}`}>
            <Label htmlFor={`tx-${lang}-${sec.key}`}>{sec.label}{deleted ? ' — मेटिएको (card मा देखिँदैन)' : over ? ' — सम्पादित' : ''}</Label>
            {sec.hint && <p className="text-sm text-maroon-900/60">{sec.hint}</p>}
            <textarea id={`tx-${lang}-${sec.key}`} data-testid={`text-${lang}-${sec.key}`} className={inputCls} rows={sec.rows} maxLength={MAX_TEXT} value={cur} onChange={(e) => setVal(sec.key, e.target.value)} />
            <div className="flex flex-wrap gap-2">
              {tokens.map((t) => (
                <button key={t} type="button" className={btnSmall} onClick={() => setVal(sec.key, `${cur}${cur && !cur.endsWith(' ') ? ' ' : ''}{${t}}`)}>
                  + {TOKEN_LABEL[t]} {`{${t}}`}
                </button>
              ))}
              <button type="button" className={btnSmall} disabled={cur === ''} data-testid={`text-delete-${sec.key}`} onClick={() => onChange({ ...value, texts: { ...value.texts, [lang]: { ...lt, values: { ...lt.values, [sec.key]: '' } } } })}>मेट्नुहोस्</button>
              <button type="button" className={btnSmall} disabled={!over} data-testid={`text-reset-${sec.key}`} onClick={() => setVal(sec.key, null)}>पूर्वनिर्धारित फर्काउनुहोस्</button>
            </div>
          </div>
        );
      })}

      <div className="space-y-3 rounded-2xl border border-gold-500/50 p-3">
        <p className="font-semibold text-crimson-700">थप पाठ (आफ्नै वाक्य)</p>
        {lt.custom.length === 0 && <p className="text-sm text-maroon-900/60">अहिले कुनै थप पाठ छैन।</p>}
        {lt.custom.map((b, i) => (
          <div key={b.id} className="space-y-2 rounded-xl bg-ivory-100 p-3" data-testid={`text-block-${i}`}>
            <Label htmlFor={`blk-${b.id}`}>थप पाठ {i + 1}</Label>
            <textarea id={`blk-${b.id}`} className={inputCls} rows={2} maxLength={MAX_TEXT} value={b.text} data-testid={`text-block-text-${i}`} onChange={(e) => setBlock(b.id, { text: e.target.value })} />
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="कहाँ देखाउने" className={`${inputCls} !min-h-10 !w-auto`} value={b.slot} data-testid={`text-block-slot-${i}`} onChange={(e) => setBlock(b.id, { slot: SLOTS.includes(e.target.value as BlockSlot) ? (e.target.value as BlockSlot) : 'afterFamily' })}>
                {SLOTS.map((sl) => (
                  <option key={sl} value={sl}>{SLOT_LABEL[sl]}</option>
                ))}
              </select>
              <button type="button" className={btnSmall} data-testid={`text-block-delete-${i}`} onClick={() => delBlock(b.id)}>मेट्नुहोस्</button>
            </div>
          </div>
        ))}
        <button type="button" className={btnSmall} data-testid="text-add-block" disabled={lt.custom.length >= MAX_BLOCKS} onClick={addBlock}>+ नयाँ पाठ थप्नुहोस्</button>
      </div>

      <div>
        <Label>प्रिभ्यू ({lang === 'ne' ? 'नेपाली' : 'English'})</Label>
        <div className="mb-2 flex flex-wrap gap-2">
          {(['groom', 'bride'] as const).map((s2) => (
            <button key={s2} type="button" className={`${btnSmall} ${prevSide === s2 ? 'ring-2 ring-crimson-700' : ''}`} aria-pressed={prevSide === s2} onClick={() => setPrevSide(s2)}>{s2 === 'groom' ? 'दुलहा पक्षको लिंक' : 'दुलही पक्षको लिंक'}</button>
          ))}
        </div>
        <div className="mx-auto max-w-md" data-no-swipe data-testid="text-preview">
          <TraditionalCard data={{ ...data, traditionalInvitation: value }} lang={lang} family={family} guest={SAMPLE_GUEST[lang]} instant />
        </div>
        <p className="mt-2 text-sm text-maroon-900/60">माथिको नमूना नाम केवल प्रिभ्यूका लागि हो। परिवर्तन "सेभ गर्नुहोस्" थिचेपछि मात्र सुरक्षित हुन्छ।</p>
      </div>
    </div>
  );
}
