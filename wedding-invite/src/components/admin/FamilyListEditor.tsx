import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useFamilyList } from '../../hooks/useFamilyList';
import { addCategory, addName, deleteCategory, deleteName, editName, moveCategory, moveName, moveNameToCategory, renameCategory, type FamilyList } from '../../lib/family';
import { SIDE_LABEL, type Side } from '../../lib/side';
import { saveFamily } from '../../lib/store';
import { btnPrimary, btnSmall, inputCls, Label } from './ui';

interface Props {
  /** the family whose list is shown */
  side: Side;
  /** may this login change it? (own family only, unless the admin has full rights) */
  canEdit: boolean;
  onNotice: (kind: 'ok' | 'error', msg: string) => void;
}

const iconBtn = 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gold-500/70 bg-white text-maroon-900 disabled:opacity-30';

/** निमन्त्रणा व्यवस्थापन → जानकारी → दर्शनाभिलाषी / प्रार्थी of ONE family. The other family's list is shown read-only. */
export default function FamilyListEditor({ side, canEdit, onNotice }: Props) {
  const { list: stored, loading } = useFamilyList(side);
  const [draft, setDraft] = useState<FamilyList | null>(null);
  const [busy, setBusy] = useState(false);
  const [newCat, setNewCat] = useState('');
  const [newName, setNewName] = useState<Record<string, string>>({});
  // the draft starts from what is saved; after that the admin's edits are kept until they save
  useEffect(() => {
    if (!loading && !draft) setDraft(stored);
  }, [loading, stored, draft]);
  const l = draft ?? stored;
  const set = (f: (x: FamilyList) => FamilyList) => canEdit && setDraft(f(l));
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(stored);

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      await saveFamily(side, draft);
      onNotice('ok', `${SIDE_LABEL[side].ne}को सूची सेभ भयो।`);
    } catch (err) {
      console.error(err);
      onNotice('error', 'सेभ गर्न सकिएन। अनुमति वा इन्टरनेट जाँच्नुहोस्।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4" data-testid={`family-editor-${side}`}>
      <p className={`rounded-xl px-4 py-3 text-base ${canEdit ? 'bg-gold-400/25 text-maroon-900' : 'bg-ivory-100 text-maroon-900/80'}`} data-testid={`family-banner-${side}`}>
        {canEdit ? `✏️ तपाईं ${SIDE_LABEL[side].ne}को सूची व्यवस्थापन गर्दै हुनुहुन्छ।` : `👁 ${SIDE_LABEL[side].ne}को सूची (हेर्न मात्र मिल्छ — यो अर्को परिवारको हो)।`}
      </p>
      {l.categories.map((c, ci) => (
        <fieldset key={c.id} className="space-y-3 rounded-2xl border border-gold-500/50 p-3" data-testid={`cat-${side}-${c.id}`}>
          <div className="flex items-center gap-2">
            <input aria-label="Category" className={inputCls} value={c.title} disabled={!canEdit} onChange={(e) => set((x) => renameCategory(x, c.id, e.target.value))} />
            {canEdit && (
              <>
                <button type="button" className={iconBtn} aria-label="माथि" disabled={ci === 0} onClick={() => set((x) => moveCategory(x, c.id, -1))}><ArrowUp className="h-4 w-4" /></button>
                <button type="button" className={iconBtn} aria-label="तल" disabled={ci === l.categories.length - 1} onClick={() => set((x) => moveCategory(x, c.id, 1))}><ArrowDown className="h-4 w-4" /></button>
                <button type="button" className={iconBtn} aria-label="Category हटाउनुहोस्" onClick={() => set((x) => deleteCategory(x, c.id))}><Trash2 className="h-4 w-4" /></button>
              </>
            )}
          </div>
          {c.names.map((n, ni) => (
            <div key={n.id} className="flex flex-wrap items-center gap-2">
              <input aria-label="नाम" className={`${inputCls} min-w-0 flex-1`} value={n.text} disabled={!canEdit} onChange={(e) => set((x) => editName(x, c.id, n.id, e.target.value))} />
              {canEdit && (
                <>
                  <select aria-label="Category परिवर्तन" className="min-h-11 max-w-[9rem] rounded-xl border border-gold-500/60 bg-white px-2 text-sm" value={c.id} onChange={(e) => set((x) => moveNameToCategory(x, c.id, n.id, e.target.value))}>
                    {l.categories.map((o) => (
                      <option key={o.id} value={o.id}>{o.title || '—'}</option>
                    ))}
                  </select>
                  <button type="button" className={iconBtn} aria-label="माथि" disabled={ni === 0} onClick={() => set((x) => moveName(x, c.id, n.id, -1))}><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" className={iconBtn} aria-label="तल" disabled={ni === c.names.length - 1} onClick={() => set((x) => moveName(x, c.id, n.id, 1))}><ArrowDown className="h-4 w-4" /></button>
                  <button type="button" className={iconBtn} aria-label="नाम हटाउनुहोस्" onClick={() => set((x) => deleteName(x, c.id, n.id))}><Trash2 className="h-4 w-4" /></button>
                </>
              )}
            </div>
          ))}
          {canEdit && (
            <div className="flex gap-2">
              <input aria-label="नयाँ नाम" placeholder="नयाँ नाम (नेपालीमा)" className={`${inputCls} min-w-0 flex-1`} value={newName[c.id] ?? ''} onChange={(e) => setNewName({ ...newName, [c.id]: e.target.value })} data-testid={`new-name-${c.id}`} />
              <button
                type="button"
                className={btnSmall}
                data-testid={`add-name-${c.id}`}
                onClick={() => {
                  const v = (newName[c.id] ?? '').trim();
                  if (!v) return;
                  set((x) => addName(x, c.id, v));
                  setNewName({ ...newName, [c.id]: '' });
                }}
              >
                <Plus className="h-4 w-4" /> थप्नुहोस्
              </button>
            </div>
          )}
        </fieldset>
      ))}
      {canEdit && (
        <div className="flex gap-2">
          <input aria-label="नयाँ Category" placeholder="नयाँ Category (जस्तै: पारिवारिक मित्रहरू)" className={`${inputCls} min-w-0 flex-1`} value={newCat} onChange={(e) => setNewCat(e.target.value)} data-testid={`new-cat-${side}`} />
          <button type="button" className={btnSmall} data-testid={`add-cat-${side}`} onClick={() => { if (newCat.trim()) { set((x) => addCategory(x, newCat)); setNewCat(''); } }}>
            <Plus className="h-4 w-4" /> Category
          </button>
        </div>
      )}
      <fieldset className="space-y-3 rounded-2xl border border-gold-500/50 p-3">
        <legend className="px-2 font-semibold text-crimson-700">प्रार्थी विवरण ({SIDE_LABEL[side].ne})</legend>
        <div>
          <Label htmlFor={`pr-${side}`} hint="एक लाइनमा एक नाम। खाली छोडे आमाबुवा/परिवारको नाम आफैं आउँछ।">प्रार्थी (परिवारको नाम)</Label>
          <textarea id={`pr-${side}`} rows={3} className={inputCls} disabled={!canEdit} value={l.prarthi.lines} onChange={(e) => set((x) => ({ ...x, prarthi: { ...x.prarthi, lines: e.target.value } }))} />
        </div>
        <div>
          <Label htmlFor={`prc-${side}`}>सम्पर्क नम्बर (यही परिवारको कार्डमा मात्र)</Label>
          <input id={`prc-${side}`} className={inputCls} disabled={!canEdit} value={l.prarthi.contact} onChange={(e) => set((x) => ({ ...x, prarthi: { ...x.prarthi, contact: e.target.value } }))} />
        </div>
      </fieldset>
      {canEdit && (
        <button type="button" className={btnPrimary} disabled={busy || !dirty} onClick={() => void save()} data-testid={`family-save-${side}`}>
          {busy ? 'सेभ हुँदैछ...' : dirty ? `${SIDE_LABEL[side].ne}को सूची सेभ गर्नुहोस्` : 'सबै सेभ भइसक्यो'}
        </button>
      )}
    </div>
  );
}
