import { useMemo, useState } from 'react';
import { FONT_OPTIONS } from '../../lib/fonts';
import { PRESETS, DEFAULT_BLESSING, DEFAULT_DESIGN } from '../../lib/traditional';
import { cardInputFor } from '../../lib/traditionalCard';
import TraditionalCardView from '../public/TraditionalCardView';
import type { FamilySide, InvitationData, TraditionalDesign, TraditionalDetails, TraditionalInvitation } from '../../types/invitation';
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

const DETAIL_FIELDS: { key: keyof TraditionalDetails; label: string; ph?: string }[] = [
  { key: 'weddingDate', label: 'विवाह मिति (वि.सं.)', ph: 'वैशाख २६, २०८४' },
  { key: 'weddingDateAd', label: 'ई.सं. मिति (ऐच्छिक)', ph: 'May 9, 2027' },
  { key: 'weekday', label: 'बार' },
  { key: 'time', label: 'समय' },
  { key: 'venue', label: 'स्थल' },
  { key: 'venueAddress', label: 'स्थल ठेगाना' },
  { key: 'receptionDate', label: 'रिसेप्सन मिति' },
  { key: 'receptionTime', label: 'रिसेप्सन समय' },
  { key: 'receptionVenue', label: 'रिसेप्सन स्थल' },
  { key: 'contact', label: 'सम्पर्क नम्बर' },
  { key: 'other', label: 'अन्य जानकारी' },
];

/** निमन्त्रणा व्यवस्थापन → जानकारी → पारिवारिक विवरण (Nepali only; every field optional). */
export function FamilyEditor({ value, onChange }: Pick<Props, "value" | "onChange">) {
  return (
    <div className="space-y-5">
      <SideForm id="tg" title="वर पक्ष" side={value.groom} onChange={(groom) => onChange({ ...value, groom })} />
      <SideForm id="tb" title="वधू पक्ष" side={value.bride} onChange={(bride) => onChange({ ...value, bride })} />
      <fieldset className="space-y-4 rounded-2xl border border-gold-500/50 p-4">
        <legend className="px-2 font-semibold text-crimson-700">विवाह कार्यक्रम</legend>
        {DETAIL_FIELDS.map((f) => (
          <TextField key={f.key} id={`td-${f.key}`} label={f.label} placeholder={f.ph} value={value.details[f.key]} onChange={(v) => onChange({ ...value, details: { ...value.details, [f.key]: v } })} />
        ))}
      </fieldset>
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

const sizeRows: { key: 'titleSize' | 'bodySize' | 'paragraphSpacing'; label: string; min: number; max: number; step: number }[] = [
  { key: 'titleSize', label: 'शीर्षकको आकार', min: 0.7, max: 1.4, step: 0.05 },
  { key: 'bodySize', label: 'लेखनको आकार', min: 0.7, max: 1.4, step: 0.05 },
  { key: 'paragraphSpacing', label: 'अनुच्छेद दूरी', min: 0.6, max: 1.6, step: 0.1 },
];

/** निमन्त्रणा व्यवस्थापन → डिजाइन → परम्परागत निमन्त्रणा पत्र, with a live preview. */
export function DesignEditor({ value, data, onChange }: Props) {
  const d = value.design;
  const [fit, setFit] = useState<{ fits: boolean; scale: number } | null>(null);
  const set = (p: Partial<TraditionalDesign>) => onChange({ ...value, design: { ...d, ...p } });
  const input = useMemo(() => cardInputFor({ ...data, traditionalInvitation: value }, 'आदरणीय पाहुना जी'), [data, value]);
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
        {fit && !fit.fits && (
          <p role="alert" data-testid="fit-warning" className="mb-2 rounded-xl border border-crimson-600 bg-crimson-700/10 px-4 py-3 text-base text-crimson-700">
            ⚠ सबै विवरण एक पृष्ठमा अट्न सकेन। नाम/ठेगाना छोट्याउनुहोस् वा लेखनको आकार घटाउनुहोस्।
          </p>
        )}
        {fit && fit.fits && fit.scale < 1 && <p className="mb-2 text-sm text-maroon-900/60">लामो विवरणका कारण अक्षर स्वतः सानो पारिएको छ ({Math.round(fit.scale * 100)}%)।</p>}
        <div className="mx-auto max-w-sm" data-no-swipe>
          <TraditionalCardView input={input} onResult={setFit} className="w-full rounded-lg border border-gold-500 shadow-lg" />
        </div>
      </div>
    </div>
  );
}
