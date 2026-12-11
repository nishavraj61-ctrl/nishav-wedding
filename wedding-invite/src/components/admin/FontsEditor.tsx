import { FONT_OPTIONS, resolveFont } from '../../lib/fonts';
import type { InvitationData, InvitationFonts } from '../../types/invitation';
import { inputCls, Label } from './ui';

interface Props {
  fonts: InvitationFonts;
  sample: Pick<InvitationData, 'groomNe' | 'brideNe' | 'headingNe'>;
  onChange: (f: InvitationFonts) => void;
}

const ROWS: { key: keyof InvitationFonts; label: string; hint: string }[] = [
  { key: 'name', label: 'नामको फन्ट', hint: 'वर र वधूको नाम' },
  { key: 'heading', label: 'शीर्षकको फन्ट', hint: 'शुभ विवाह र section का शीर्षक' },
  { key: 'body', label: 'सामान्य लेखनको फन्ट', hint: 'विवरण, फारम र सन्देश' },
];

export default function FontsEditor({ fonts, sample, onChange }: Props) {
  return (
    <div className="space-y-5">
      {ROWS.map((r) => {
        const f = resolveFont(fonts[r.key]);
        const text = r.key === 'name' ? `${sample.groomNe} & ${sample.brideNe}` : r.key === 'heading' ? sample.headingNe : 'तपाईंको उपस्थिति र आशीर्वादको प्रतीक्षामा';
        return (
          <div key={r.key}>
            <Label htmlFor={`font-${r.key}`} hint={r.hint}>
              {r.label}
            </Label>
            <select id={`font-${r.key}`} className={inputCls} value={f.id} onChange={(e) => onChange({ ...fonts, [r.key]: e.target.value })}>
              {FONT_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <p className="mt-2 break-words rounded-xl bg-ivory-100 px-4 py-3 text-2xl text-maroon-900" style={{ fontFamily: `"${f.family}", serif` }}>
              {text}
            </p>
          </div>
        );
      })}
    </div>
  );
}
