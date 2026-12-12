import type { ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { budgetSummary, byCategory, byVendor, daysBetween, remainingOf, upcomingDue } from '../lib/money';
import { bucketName, rs, todayStr, type Budget, type Expense, type Vendor } from '../lib/records';
import { Card, Stat } from './ui';
import { tr as t } from '../lib/i18n';

const pctOf = (n: number, of: number) => (of > 0 ? Math.max(0, Math.min(100, Math.round((n / of) * 100))) : 0);

/** Tab A: where the money stands. Read-only apart from the budget card. */
export default function MoneyOverview({ budget, expenses, vendors, onOpen, budgetCard }: { budget: Budget; expenses: Expense[]; vendors: Vendor[]; onOpen: (id: string) => void; budgetCard: ReactNode }) {
  const today = todayStr();
  const s = budgetSummary(budget.total, expenses, today);
  const cats = byCategory(expenses, budget.categories);
  const vend = byVendor(expenses, vendors.map((v) => ({ id: v.id, name: v.name })));
  const soon = upcomingDue(expenses, today);
  const overdueAmt = s.overdue.reduce((n, e) => n + remainingOf(e), 0);
  const scale = Math.max(s.total, s.spent, 1);
  const paidPct = pctOf(s.paid, scale);
  const pendPct = pctOf(s.pending, scale);
  const freePct = s.total > s.spent ? pctOf(s.total - s.spent, scale) : 0;
  const donut = s.spent > 0 ? Math.round((s.paid / s.spent) * 360) : 0;

  const dueRow = (e: Expense, late: boolean) => {
    const d = daysBetween(today, e.dueDate);
    return (
      <li key={e.id}>
        <button type="button" onClick={() => onOpen(e.id)} className="flex min-h-12 w-full items-center gap-2 py-1.5 text-left" data-testid="due-row">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{e.title}</span>
            <span className={`block text-xs ${late ? 'text-crimson-700' : 'text-maroon-900/60'}`}>{e.dueDate} · {late ? t('{n} दिन ढिलो', { n: -d }) : d === 0 ? t('आज') : t('{n} दिन बाँकी', { n: d })}</span>
          </span>
          <span className={`shrink-0 font-semibold ${late ? 'text-crimson-700' : ''}`}>{rs(remainingOf(e))}</span>
        </button>
      </li>
    );
  };

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
      <Card>
        <div className="grid grid-cols-2 gap-2">
          <Stat valueClass="text-xl" label={t('कुल बजेट')} value={rs(s.total)} />
          <Stat valueClass="text-xl" label={t('जम्मा खर्च (तय)')} value={rs(s.spent)} sub={t('{n} वटा खर्च', { n: expenses.length })} />
          <Stat valueClass="text-xl" label={t('तिरिसकेको')} value={rs(s.paid)} />
          <Stat valueClass="text-xl" label={t('तिर्न बाँकी')} value={rs(s.pending)} sub={t('Outstanding')} />
          <Stat valueClass="text-xl" label={s.overBudget ? t('बजेट नाघ्यो') : t('बजेटमा बाँकी')} value={rs(Math.abs(s.leftInBudget))} sub={s.total ? t('बजेट − तय खर्च') : undefined} />
          <div className={`rounded-xl px-3 py-3 text-center ${s.overdue.length ? 'bg-crimson-600/10' : 'bg-ivory-100'}`}>
            <p className={`text-xl font-semibold ${s.overdue.length ? 'text-crimson-700' : 'text-maroon-900'}`}>{rs(overdueAmt)}</p>
            <p className="text-xs text-maroon-900/70">{t('म्याद नाघेको')}</p>
            <p className="text-[11px] text-maroon-900/50">{t('{n} वटा खर्च', { n: s.overdue.length })}</p>
          </div>
        </div>
        <p className={`mt-3 rounded-xl px-3 py-2 ${s.overBudget ? 'bg-crimson-600/10 font-semibold text-crimson-700' : 'bg-ivory-100'}`} role="status">
          {s.total === 0 ? t('कुल बजेट राख्नुहोस्, अनि बाँकी रकम देखिन्छ।') : s.overBudget ? t('बजेटभन्दा {amount} बढी भयो।', { amount: rs(-s.leftInBudget) }) : t('बजेटमा बाँकी {amount}', { amount: rs(s.leftInBudget) })}
        </p>
      </Card>

      <Card title={t('पैसा कता गयो')}>
        <div className="flex items-center gap-4">
          <div className="relative h-28 w-28 shrink-0 rounded-full" style={{ background: s.spent > 0 ? `conic-gradient(#7f1626 0deg ${donut}deg, #d9b65c ${donut}deg 360deg)` : '#f3e6c8' }} role="img" aria-label={t('तिरिसकेको {a} / तय खर्च {b}', { a: rs(s.paid), b: rs(s.spent) })}>
            <div className="absolute inset-3 flex flex-col items-center justify-center rounded-full bg-white text-center">
              <span className="text-xl font-semibold">{pctOf(s.paid, s.spent)}%</span>
              <span className="text-[10px] text-maroon-900/60">{t('तिरिसकेको')}</span>
            </div>
          </div>
          <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
            <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-crimson-700" aria-hidden="true" /><span className="flex-1">{t('तिरिसकेको')}</span><b>{rs(s.paid)}</b></li>
            <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-gold-400" aria-hidden="true" /><span className="flex-1">{t('तिर्न बाँकी')}</span><b>{rs(s.pending)}</b></li>
            {s.total > 0 && <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm border border-gold-500 bg-ivory-100" aria-hidden="true" /><span className="flex-1">{t('अझै तय नगरेको बजेट')}</span><b>{rs(Math.max(0, s.leftInBudget))}</b></li>}
          </ul>
        </div>
        {s.total > 0 && (
          <div className="mt-4" aria-hidden="true">
            <div className="flex h-4 overflow-hidden rounded-full bg-ivory-200">
              <div className="bg-crimson-700" style={{ width: `${paidPct}%` }} />
              <div className="bg-gold-400" style={{ width: `${pendPct}%` }} />
              <div className="bg-ivory-100" style={{ width: `${freePct}%` }} />
            </div>
          </div>
        )}
      </Card>

      {(s.overdue.length > 0 || soon.length > 0) && (
        <Card title={t('भुक्तानीको म्याद')}>
          {s.overdue.length > 0 && (
            <div className="mb-2 rounded-xl bg-crimson-600/10 px-3 py-1">
              <p className="flex items-center gap-1.5 pt-1 text-sm font-semibold text-crimson-700"><TriangleAlert className="h-4 w-4" aria-hidden="true" />{t('म्याद नाघेको')}</p>
              <ul className="divide-y divide-crimson-600/15">{s.overdue.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map((e) => dueRow(e, true))}</ul>
            </div>
          )}
          {soon.length > 0 && (
            <>
              <p className="text-sm font-semibold text-maroon-900/70">{t('आउँदो ४५ दिनमा')}</p>
              <ul className="divide-y divide-gold-500/20">{soon.map((e) => dueRow(e, false))}</ul>
            </>
          )}
        </Card>
      )}

      {cats.length > 0 && (
        <Card title={t('शीर्षक अनुसार')}>
          <ul className="space-y-3">
            {cats.map((c) => {
              const lim = c.limit > 0;
              const base = Math.max(c.limit, c.spent, 1);
              return (
                <li key={c.name}>
                  <div className="flex justify-between text-sm"><span className="font-medium">{bucketName(c.name)}</span><span className={lim && c.spent > c.limit ? 'font-semibold text-crimson-700' : ''}>{rs(c.spent)}{lim ? ` / ${rs(c.limit)}` : ''}</span></div>
                  <div className="relative mt-1 h-2.5 overflow-hidden rounded-full bg-ivory-200" aria-hidden="true">
                    <div className={`absolute inset-y-0 left-0 ${lim && c.spent > c.limit ? 'bg-crimson-600/40' : 'bg-gold-400'}`} style={{ width: `${pctOf(c.spent, base)}%` }} />
                    <div className="absolute inset-y-0 left-0 bg-crimson-700" style={{ width: `${pctOf(c.paid, base)}%` }} />
                  </div>
                  <p className="text-xs text-maroon-900/55">{t('तिरेको {a} · बाँकी {b}', { a: rs(c.paid), b: rs(Math.max(0, c.spent - c.paid)) })}</p>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card title={t('Vendor अनुसार')}>
        {vend.length === 0 ? <p className="text-maroon-900/65">{t('अहिले कुनै खर्च छैन।')}</p> : (
          <ul className="space-y-3">
            {vend.map((v) => (
              <li key={v.id || 'none'} data-testid="vendor-row">
                <div className="flex justify-between gap-2 text-sm"><span className="min-w-0 truncate font-medium">{v.name || t('Vendor नतोकिएको')} <span className="font-normal text-maroon-900/50">· {t('{n} वटा खर्च', { n: v.count })}</span></span><span className="shrink-0">{rs(v.total)}</span></div>
                <div className="relative mt-1 h-2.5 overflow-hidden rounded-full bg-ivory-200" aria-hidden="true">
                  <div className="absolute inset-y-0 left-0 bg-crimson-700" style={{ width: `${pctOf(v.paid, v.total)}%` }} />
                </div>
                <p className="text-xs text-maroon-900/55">{t('तिरेको {a} · बाँकी {b}', { a: rs(v.paid), b: rs(v.remaining) })}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {budgetCard}
    </main>
  );
}
