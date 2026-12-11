import type { Attendance, Guest, Rsvp } from '../types';

export interface Summary {
  invitations: number;
  capacity: number; // people covered by all invitations
  yes: number; // invitations that said yes
  declined: number;
  pending: number;
  expectedPeople: number; // sum of confirmed attendees (never above an invitation's limit)
  pendingCapacity: number; // people covered by invitations with no answer yet
  actualPeople: number; // recorded on the day
  attendanceRecorded: number; // invitations with an actual count
  opened: number | null; // invitations opened at least once (null = not known)
}

export function summarize(guests: Guest[], rsvps: Rsvp[], attendance: Attendance[], opens: Record<string, number> | null): Summary {
  const byToken = new Map(rsvps.map((r) => [r.token, r]));
  const byGuest = new Map(attendance.map((a) => [a.guestId, a]));
  const s: Summary = { invitations: guests.length, capacity: 0, yes: 0, declined: 0, pending: 0, expectedPeople: 0, pendingCapacity: 0, actualPeople: 0, attendanceRecorded: 0, opened: opens ? 0 : null };
  for (const g of guests) {
    s.capacity += g.maxAttendees;
    const r = byToken.get(g.token);
    if (r?.status === 'yes') {
      s.yes += 1;
      s.expectedPeople += Math.min(r.attendees, g.maxAttendees);
    } else if (r?.status === 'no') s.declined += 1;
    else {
      s.pending += 1;
      s.pendingCapacity += g.maxAttendees;
    }
    const a = byGuest.get(g.id);
    if (a) {
      s.actualPeople += a.actual;
      s.attendanceRecorded += 1;
    }
    if (opens && (opens[g.token] ?? 0) > 0) s.opened = (s.opened ?? 0) + 1;
  }
  return s;
}

export interface GroupRow {
  group: string;
  invitations: number;
  expected: number;
  actual: number;
}

/** Family/group-wise attendance. */
export function byGroup(guests: Guest[], rsvps: Rsvp[], attendance: Attendance[]): GroupRow[] {
  const byToken = new Map(rsvps.map((r) => [r.token, r]));
  const byGuest = new Map(attendance.map((a) => [a.guestId, a]));
  const map = new Map<string, GroupRow>();
  for (const g of guests) {
    const key = g.group.trim() || 'समूह छैन';
    const row = map.get(key) ?? { group: key, invitations: 0, expected: 0, actual: 0 };
    row.invitations += 1;
    const r = byToken.get(g.token);
    if (r?.status === 'yes') row.expected += Math.min(r.attendees, g.maxAttendees);
    row.actual += byGuest.get(g.id)?.actual ?? 0;
    map.set(key, row);
  }
  return Array.from(map.values());
}
