import { useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../lib/app';
import { toExpense, toVendor, useBudget, useRecords, type Budget } from '../lib/records';
import { btnSmall, Card, DraftInput, Field, Header } from './ui';
import { tr as t } from '../lib/i18n';
import MoneyOverview from './MoneyOverview';
import ExpensesTab from './ExpensesTab';

const num = (v: string) => (v === '' ? 0 : Number(v));

export function BudgetCard({ budget }: { budget: Budget }) {
  const { saveSettings } = useApp();
  const [open, setOpen] = useState(false);
  const save = (b: Budget) => saveSettings('budget', { total: b.total, categories: b.categories });
  return (
    <Card title={t('बजेट (NPR)')}>
      <Field label={t('कुल बजेट')}>
        <DraftInput type="number" inputMode="numeric" min={0} value={budget.total ? String(budget.total) : ''} placeholder="0" aria-label={t('कुल बजेट')} onCommit={(v) => void save({ ...budget, total: num(v) })} />
      </Field>
      <button type="button" className={`${btnSmall} mt-3`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        {t('शीर्षक अनुसार सीमा ({n})', { n: budget.categories.length })}
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          {budget.categories.map((c, i) => (
            <div key={c.id} className="grid grid-cols-[1fr_7rem_auto] items-center gap-2">
              <DraftInput value={c.name} aria-label={t('शीर्षक')} onCommit={(v) => void save({ ...budget, categories: budget.categories.map((x, j) => (j === i ? { ...x, name: v } : x)) })} />
              <DraftInput type="number" inputMode="numeric" value={c.limit ? String(c.limit) : ''} placeholder={t('सीमा')} aria-label={t('सीमा')} onCommit={(v) => void save({ ...budget, categories: budget.categories.map((x, j) => (j === i ? { ...x, limit: num(v) } : x)) })} />
              <button type="button" className={`${btnSmall} text-crimson-700`} aria-label={t('हटाउनुहोस्')} onClick={() => void save({ ...budget, categories: budget.categories.filter((_, j) => j !== i) })}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
          <button type="button" className={btnSmall} onClick={() => void save({ ...budget, categories: [...budget.categories, { id: crypto.randomUUID(), name: '', limit: 0 }] })}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('शीर्षक थप्नुहोस् (हल, खाना, कपडा …)')}
          </button>
        </div>
      )}
    </Card>
  );
}


type Sub = 'overview' | 'pay';

/** Budget & expenses: two clearly separate sub-tabs. */
export default function MoneyView() {
  const budget = useBudget();
  const expenses = useRecords('expenses', toExpense);
  const vendors = useRecords('vendors', toVendor);
  const [sub, setSub] = useState<Sub>('overview');
  const [focus, setFocus] = useState<string | null>(null);
  if (!budget || !expenses || !vendors) return null;
  const tabs: { id: Sub; label: string; hint: string }[] = [
    { id: 'overview', label: t('खर्च सारांश'), hint: t('बजेट, चार्ट, म्याद') },
    { id: 'pay', label: t('खर्च र भुक्तानी'), hint: t('थप्नुहोस्, तिर्नुहोस्') },
  ];
  return (
    <>
      <Header title={t('बजेट र खर्च')} sub={t('सबै रकम NPR मा')} />
      <div className="sticky top-0 z-20 border-b border-gold-500/40 bg-ivory-50/95 px-4 py-2 backdrop-blur">
        <div role="tablist" aria-label={t('खर्चका भाग')} className="mx-auto grid max-w-2xl grid-cols-2 gap-2">
          {tabs.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={sub === x.id} onClick={() => setSub(x.id)} data-testid={`money-tab-${x.id}`} className={`min-h-14 rounded-2xl border px-2 text-center transition active:scale-[0.98] ${sub === x.id ? 'border-crimson-700 bg-crimson-700 text-ivory-50 shadow' : 'border-gold-500/60 bg-white text-maroon-900'}`}>
              <span className="block text-base font-semibold leading-tight">{x.label}</span>
              <span className={`block text-xs ${sub === x.id ? 'text-ivory-50/80' : 'text-maroon-900/55'}`}>{x.hint}</span>
            </button>
          ))}
        </div>
      </div>
      {sub === 'overview' ? (
        <MoneyOverview budget={budget} expenses={expenses} vendors={vendors} onOpen={(id) => { setFocus(id); setSub('pay'); }} budgetCard={<BudgetCard budget={budget} />} />
      ) : (
        <ExpensesTab budget={budget} expenses={expenses} vendors={vendors} focus={focus} onFocused={() => setFocus(null)} />
      )}
    </>
  );
}
