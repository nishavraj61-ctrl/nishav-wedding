import { useEffect, useState } from 'react';

/** Wedding time is Nepal time (UTC+05:45). Returns epoch ms, or null if date not set. */
export function eventTargetMs(adDate: string, time: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(adDate)) return null;
  const t = /^\d{2}:\d{2}$/.test(time) ? time : '00:00';
  const ms = Date.parse(`${adDate}T${t}:00+05:45`);
  return Number.isNaN(ms) ? null : ms;
}

export type CountdownStatus = 'tba' | 'upcoming' | 'today' | 'past';

export interface CountdownValue {
  status: CountdownStatus;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

const DAY = 86_400_000;

export function useCountdown(targetMs: number | null): CountdownValue {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (targetMs === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [targetMs]);

  if (targetMs === null) return { status: 'tba', days: 0, hours: 0, minutes: 0, seconds: 0 };

  const diff = targetMs - now;
  if (diff <= 0) {
    return { status: diff > -DAY ? 'today' : 'past', days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const total = Math.floor(diff / 1000);
  return {
    status: 'upcoming',
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}
