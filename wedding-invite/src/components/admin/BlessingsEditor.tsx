import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ListPlus, Plus, Trash2 } from 'lucide-react';
import { emptyBlessing } from '../../lib/merge';
import type { Blessing } from '../../types/invitation';
import PhotoField from './PhotoField';
import { BiField, btnGhost, btnSmall, TextField } from './ui';

interface Props {
  blessings: Blessing[];
  onChange: (b: Blessing[]) => void;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}

/** "नाम | नाता" per line. A comma also works as the separator. */
function parseLines(text: string): { name: string; relation: string }[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = (line.includes('|') ? line.split('|') : line.split(',')).map((p) => p.trim());
      return { name: parts[0] ?? '', relation: parts[1] ?? '' };
    })
    .filter((x) => x.name !== '');
}

export default function BlessingsEditor({ blessings, onChange, onError, onNotice }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [bulk, setBulk] = useState('');
  const [bulkGroupNe, setBulkGroupNe] = useState('');
  const [bulkGroupEn, setBulkGroupEn] = useState('');

  const groupNeList = useMemo(() => Array.from(new Set(blessings.map((b) => b.groupNe.trim()).filter(Boolean))), [blessings]);
  const groupEnList = useMemo(() => Array.from(new Set(blessings.map((b) => b.groupEn.trim()).filter(Boolean))), [blessings]);

  const patch = (id: string, p: Partial<Blessing>) => onChange(blessings.map((b) => (b.id === id ? { ...b, ...p } : b)));

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= blessings.length) return;
    const next = blessings.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  const addOne = () => {
    const b = emptyBlessing();
    onChange([...blessings, b]);
    setOpenId(b.id);
  };

  const addBulk = () => {
    const rows = parseLines(bulk);
    if (rows.length === 0) {
      onError('कम्तीमा एउटा नाम लेख्नुहोस्। (Write at least one name.)');
      return;
    }
    const added = rows.map((r) => ({ ...emptyBlessing(), nameNe: r.name, relationNe: r.relation, groupNe: bulkGroupNe.trim(), groupEn: bulkGroupEn.trim() }));
    onChange([...blessings, ...added]);
    setBulk('');
    onNotice(`${added.length} जना थपियो। तल "सेभ गर्नुहोस्" थिच्न नबिर्सनुहोस्।\n(${added.length} people added. Remember to press Save.)`);
  };

  return (
    <div className="space-y-5">
      <p className="text-base text-maroon-900/70">
        परिवार र आफन्तहरू समूह अनुसार देखिन्छन् (जस्तै: "वरपक्ष", "वधूपक्ष"). सन्देश लेखेका व्यक्तिको कार्डमा थिच्दा पूरा सन्देश खुल्छ; सन्देश नलेखे नाम मात्र देखिन्छ।
      </p>

      <datalist id="group-ne-list">
        {groupNeList.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>
      <datalist id="group-en-list">
        {groupEnList.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>

      <div className="space-y-3 rounded-2xl border border-gold-500/50 bg-white p-4">
        <h3 className="text-lg font-semibold text-crimson-700">धेरै नाम एकैचोटि थप्नुहोस्</h3>
        <TextField
          id="bulk-names"
          label="नामको सूची"
          hint={'एक लाइनमा एक जना: नाम | नाता\nजस्तै: रामकृष्ण गिरी | काका'}
          value={bulk}
          onChange={setBulk}
          multiline
          rows={6}
          placeholder={'रामकृष्ण गिरी | काका\nसीता गिरी | काकी'}
        />
        <BiField id="bulk-group" label="यी सबै कुन समूहमा?" ne={bulkGroupNe} en={bulkGroupEn} onNe={setBulkGroupNe} onEn={setBulkGroupEn} neList="group-ne-list" enList="group-en-list" nePlaceholder="जस्तै: वरपक्ष" enPlaceholder="e.g. Groom's family" />
        <p className="text-sm text-maroon-900/60">English नाम र फोटो पछि हरेक व्यक्तिमा थिचेर थप्न सकिन्छ। English नाम नभए नेपाली नाम नै देखिन्छ।</p>
        <button type="button" className={`${btnGhost} w-full`} onClick={addBulk}>
          <ListPlus className="h-5 w-5" aria-hidden="true" />
          सूचीमा थप्नुहोस्
        </button>
      </div>

      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-maroon-900">जम्मा {blessings.length} जना</h3>
      </div>

      {blessings.length === 0 && <p className="rounded-xl bg-ivory-100 px-4 py-3 text-maroon-900/70">अहिले कोही छैन, त्यसैले यो भाग guest लाई देखिँदैन।</p>}

      <div className="space-y-2">
        {blessings.map((b, i) => {
          const p = `bl-${b.id}`;
          const open = openId === b.id;
          const label = b.nameNe || b.nameEn || `व्यक्ति ${i + 1}`;
          return (
            <div key={b.id} className="overflow-hidden rounded-2xl border border-gold-500/50 bg-white">
              <button type="button" onClick={() => setOpenId(open ? null : b.id)} aria-expanded={open} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-crimson-700 text-sm text-gold-300">
                  {b.photo ? <img src={b.photo} alt="" className="h-full w-full object-cover" /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold text-maroon-900">{label}</span>
                  <span className="block truncate text-sm text-maroon-900/60">
                    {[b.relationNe || b.relationEn, b.groupNe || b.groupEn].filter(Boolean).join(' · ') || 'नाता/समूह छैन'}
                    {b.messageNe || b.messageEn ? ' · सन्देश छ' : ''}
                  </span>
                </span>
                <ChevronDown className={`h-5 w-5 shrink-0 text-gold-600 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>

              <div hidden={!open} className="space-y-5 border-t border-gold-500/30 p-4">
                <BiField id={`${p}-name`} label="नाम" ne={b.nameNe} en={b.nameEn} onNe={(v) => patch(b.id, { nameNe: v })} onEn={(v) => patch(b.id, { nameEn: v })} />
                <BiField id={`${p}-rel`} label="नाता" ne={b.relationNe} en={b.relationEn} onNe={(v) => patch(b.id, { relationNe: v })} onEn={(v) => patch(b.id, { relationEn: v })} nePlaceholder="जस्तै: काका, दिदी, बाजे" enPlaceholder="e.g. Uncle" />
                <BiField id={`${p}-grp`} label="समूह" hint="एउटै समूह लेखेका सबै एकसाथ देखिन्छन्।" ne={b.groupNe} en={b.groupEn} onNe={(v) => patch(b.id, { groupNe: v })} onEn={(v) => patch(b.id, { groupEn: v })} neList="group-ne-list" enList="group-en-list" nePlaceholder="जस्तै: वरपक्ष" enPlaceholder="e.g. Groom's family" />
                <BiField id={`${p}-msg`} label="आशीर्वादको सन्देश (ऐच्छिक)" hint="खाली छोडे नाम मात्र देखिन्छ।" ne={b.messageNe} en={b.messageEn} onNe={(v) => patch(b.id, { messageNe: v })} onEn={(v) => patch(b.id, { messageEn: v })} multiline rows={4} />
                <PhotoField id={`${p}-photo`} label="फोटो (ऐच्छिक)" hint="फोटो नदिए नामको पहिलो अक्षर देखिन्छ।" value={b.photo} onChange={(url) => patch(b.id, { photo: url })} onError={onError} folder={`blessing-${b.id}`} maxSide={500} round />

                <div className="flex gap-2">
                  <button type="button" className={btnSmall} onClick={() => move(i, -1)} disabled={i === 0} aria-label="माथि सार्नुहोस् (Move up)">
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    माथि
                  </button>
                  <button type="button" className={btnSmall} onClick={() => move(i, 1)} disabled={i === blessings.length - 1} aria-label="तल सार्नुहोस् (Move down)">
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    तल
                  </button>
                </div>

                {confirmId === b.id ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-crimson-600/40 bg-crimson-600/10 p-3">
                    <span className="mr-auto text-base text-crimson-700">पक्का हटाउने?</span>
                    <button
                      type="button"
                      className={`${btnSmall} border-crimson-700 bg-crimson-700 text-ivory-50 hover:bg-maroon-800`}
                      onClick={() => {
                        onChange(blessings.filter((x) => x.id !== b.id));
                        setConfirmId(null);
                        setOpenId(null);
                      }}
                    >
                      हो, हटाउनुहोस्
                    </button>
                    <button type="button" className={btnSmall} onClick={() => setConfirmId(null)}>
                      होइन
                    </button>
                  </div>
                ) : (
                  <button type="button" className={`${btnSmall} text-crimson-700`} onClick={() => setConfirmId(b.id)}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    हटाउनुहोस्
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <button type="button" className={`${btnGhost} w-full`} onClick={addOne}>
        <Plus className="h-5 w-5" aria-hidden="true" />
        एक जना थप्नुहोस्
      </button>
    </div>
  );
}
