/**
 * Firestore rules tests. Run on your Mac:  cd rules-tests && npm install && npm test
 * (needs Java 11+ for the emulator). Each test starts from a clean database.
 */
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let env: RulesTestEnvironment;
const TOKEN = 'AbCdEfGh23456789';

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'wedding-rules-test',
    firestore: { rules: readFileSync(new URL('../wedding-invite/docs/draft/firestore.rules', import.meta.url), 'utf8') },
  });
});
afterAll(async () => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'admins/adminUid'), { ok: true }); // no side written = groom's side
    await setDoc(doc(db, 'admins/brideAdminUid'), { ok: true, side: 'bride', owner: 'brideAdminUid' });
    await setDoc(doc(db, 'invitation/main'), { groomNe: 'x' });
    await setDoc(doc(db, `invitations/${TOKEN}`), { guestId: 'g1', salutationNe: 's', salutationEn: '', maxAttendees: 4, side: 'groom', owner: 'adminUid', openCount: 0 });
    await setDoc(doc(db, 'guests/g1'), { nameNe: 'x', phone: '090', side: 'groom', owner: 'adminUid' });
  });
});

const anon = () => env.unauthenticatedContext().firestore();
const admin = () => env.authenticatedContext('adminUid').firestore();
const brideAdmin = () => env.authenticatedContext('brideAdminUid').firestore();
const stranger = () => env.authenticatedContext('someoneElse').firestore();

describe('public wedding content', () => {
  it('anyone can read invitation/main and invitation/media', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'invitation/main')));
    await assertSucceeds(getDoc(doc(anon(), 'invitation/media')));
  });
  it('only an admin can write invitation docs', async () => {
    await assertFails(setDoc(doc(anon(), 'invitation/main'), { a: 1 }));
    await assertFails(setDoc(doc(stranger(), 'invitation/main'), { a: 1 }));
    await assertFails(setDoc(doc(anon(), 'invitation/media'), { a: 1 }));
    await assertSucceeds(setDoc(doc(admin(), 'invitation/main'), { a: 1 }));
    await assertSucceeds(setDoc(doc(admin(), 'invitation/media'), { a: 1 }));
  });
});

describe('private collections (guest phone numbers etc.)', () => {
  const privateDocs = ['guests/g1', 'households/h', 'attendance/g1', 'settings/s', 'weddingEvents/e', 'expenses/x', 'vendors/v', 'shopping/s', 'team/t', 'teamTasks/t', 'invitationStatus/g1'];
  for (const p of privateDocs) {
    it(`${p}: public and non-admin users cannot read or write`, async () => {
      await assertFails(getDoc(doc(anon(), p)));
      await assertFails(getDoc(doc(stranger(), p)));
      await assertFails(setDoc(doc(anon(), p), { a: 1 }));
      await assertFails(setDoc(doc(stranger(), p), { a: 1 }));
    });
  }
  it('admin can read and write private collections', async () => {
    await assertSucceeds(getDoc(doc(admin(), 'guests/g1')));
    await assertSucceeds(setDoc(doc(admin(), 'guests/g2'), { nameNe: 'y', phone: '1', side: 'groom', owner: 'adminUid' }));
    await assertSucceeds(setDoc(doc(admin(), 'expenses/x'), { amount: 5, side: 'groom', owner: 'adminUid' }));
  });
  it('an admin can read only their own admins record; nobody writes or lists it', async () => {
    await assertSucceeds(getDoc(doc(admin(), 'admins/adminUid')));
    await assertFails(getDoc(doc(admin(), 'admins/brideAdminUid')));
    await assertFails(getDocs(collection(admin(), 'admins')));
    await assertFails(setDoc(doc(admin(), 'admins/other'), { ok: true }));
  });
  it('listing guests is denied to the public', async () => {
    await assertFails(getDocs(collection(anon(), 'guests')));
  });
});

describe('invitations/{token}', () => {
  it('a visitor can get one invitation by token but cannot list', async () => {
    await assertSucceeds(getDoc(doc(anon(), `invitations/${TOKEN}`)));
    await assertFails(getDocs(collection(anon(), 'invitations')));
    await assertSucceeds(getDocs(collection(admin(), 'invitations')));
  });
  it('a visitor can bump openCount by exactly 1', async () => {
    await assertSucceeds(updateDoc(doc(anon(), `invitations/${TOKEN}`), { openCount: 1, lastOpenedAt: 1 }));
  });
  it('a visitor cannot bump by 2, decrease, or change other fields', async () => {
    await assertFails(updateDoc(doc(anon(), `invitations/${TOKEN}`), { openCount: 2 }));
    await assertFails(updateDoc(doc(anon(), `invitations/${TOKEN}`), { openCount: 0 }));
    await assertFails(updateDoc(doc(anon(), `invitations/${TOKEN}`), { openCount: 1, maxAttendees: 99 }));
    await assertFails(updateDoc(doc(anon(), `invitations/${TOKEN}`), { salutationNe: 'hacked' }));
  });
  it('a visitor cannot create or delete invitations', async () => {
    await assertFails(setDoc(doc(anon(), 'invitations/NewToken12345678'), { guestId: 'g', maxAttendees: 1, side: 'groom', owner: 'adminUid', openCount: 0 }));
    await assertFails(deleteDoc(doc(anon(), `invitations/${TOKEN}`)));
  });
  it('admin can create, edit and delete', async () => {
    await assertSucceeds(setDoc(doc(admin(), 'invitations/NewToken12345678'), { guestId: 'g', maxAttendees: 1, side: 'groom', owner: 'adminUid', openCount: 0 }));
    await assertSucceeds(updateDoc(doc(admin(), `invitations/${TOKEN}`), { salutationNe: 'new' }));
    await assertSucceeds(deleteDoc(doc(admin(), `invitations/${TOKEN}`)));
  });
});

describe('rsvpResponses/{token}', () => {
  const ok = { guestId: 'g1', status: 'yes', attendees: 2, side: 'groom', owner: 'adminUid', message: 'hi', updatedAt: 1 };
  it('a visitor can create a valid RSVP and read it back, but not list', async () => {
    await assertSucceeds(setDoc(doc(anon(), `rsvpResponses/${TOKEN}`), ok));
    await assertSucceeds(getDoc(doc(anon(), `rsvpResponses/${TOKEN}`)));
    await assertFails(getDocs(collection(anon(), 'rsvpResponses')));
  });
  it('resending updates the same document', async () => {
    await assertSucceeds(setDoc(doc(anon(), `rsvpResponses/${TOKEN}`), ok));
    await assertSucceeds(setDoc(doc(anon(), `rsvpResponses/${TOKEN}`), { ...ok, attendees: 3 }));
  });
  it('declining must have 0 attendees; yes needs at least 1', async () => {
    await assertSucceeds(setDoc(doc(anon(), `rsvpResponses/${TOKEN}`), { ...ok, status: 'no', attendees: 0 }));
    await assertFails(setDoc(doc(anon(), `rsvpResponses/${TOKEN}`), { ...ok, status: 'no', attendees: 1 }));
    await assertFails(setDoc(doc(anon(), `rsvpResponses/${TOKEN}`), { ...ok, status: 'yes', attendees: 0 }));
  });
  it('rejects more attendees than the invitation allows, or negative', async () => {
    await assertFails(setDoc(doc(anon(), `rsvpResponses/${TOKEN}`), { ...ok, attendees: 5 }));
    await assertFails(setDoc(doc(anon(), `rsvpResponses/${TOKEN}`), { ...ok, attendees: -1 }));
  });
  it('rejects a wrong guestId, a bad status, extra fields and long messages', async () => {
    await assertFails(setDoc(doc(anon(), `rsvpResponses/${TOKEN}`), { ...ok, guestId: 'other' }));
    await assertFails(setDoc(doc(anon(), `rsvpResponses/${TOKEN}`), { ...ok, status: 'maybe' }));
    await assertFails(setDoc(doc(anon(), `rsvpResponses/${TOKEN}`), { ...ok, extra: 1 }));
    await assertFails(setDoc(doc(anon(), `rsvpResponses/${TOKEN}`), { ...ok, message: 'x'.repeat(501) }));
  });
  it('rejects an RSVP for a token that has no invitation', async () => {
    await assertFails(setDoc(doc(anon(), 'rsvpResponses/NoSuchToken123456'), ok));
  });
  it('a visitor cannot delete an RSVP; admin can', async () => {
    await assertSucceeds(setDoc(doc(anon(), `rsvpResponses/${TOKEN}`), ok));
    await assertFails(deleteDoc(doc(anon(), `rsvpResponses/${TOKEN}`)));
    await assertSucceeds(deleteDoc(doc(admin(), `rsvpResponses/${TOKEN}`)));
  });
});

describe("each side's private guests, links and RSVPs", () => {
  const sg = (side: string, extra = {}) => ({ nameNe: 'a', phone: '0', side, ...extra });
  it("a bride-side admin cannot read, change or delete the groom's guest, link or RSVP", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), `rsvpResponses/${TOKEN}`), { guestId: 'g1', status: 'yes', attendees: 2, side: 'groom', owner: 'adminUid', message: '', updatedAt: 1 }));
    await assertFails(getDoc(doc(brideAdmin(), 'guests/g1')));
    await assertFails(updateDoc(doc(brideAdmin(), 'guests/g1'), { phone: 'x' }));
    await assertFails(deleteDoc(doc(brideAdmin(), 'guests/g1')));
    await assertFails(deleteDoc(doc(brideAdmin(), `invitations/${TOKEN}`)));
    await assertFails(updateDoc(doc(brideAdmin(), `invitations/${TOKEN}`), { salutationNe: 'x' }));
    await assertFails(deleteDoc(doc(brideAdmin(), `rsvpResponses/${TOKEN}`)));
  });
  it('listing is limited to your own side, and refused if the query is not limited', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'guests/b1'), sg('bride'));
      await setDoc(doc(ctx.firestore(), 'invitations/BrideToken1234567'), { guestId: 'b1', maxAttendees: 1, side: 'bride', owner: 'brideAdminUid', openCount: 0 });
      await setDoc(doc(ctx.firestore(), 'rsvpResponses/BrideToken1234567'), { guestId: 'b1', status: 'no', attendees: 0, side: 'bride', owner: 'brideAdminUid', message: '', updatedAt: 1 });
    });
    const { query, where } = await import('firebase/firestore');
    for (const col of ['guests', 'invitations', 'rsvpResponses']) {
      await assertSucceeds(getDocs(query(collection(brideAdmin(), col), where('side', '==', 'bride'))));
      await assertSucceeds(getDocs(query(collection(admin(), col), where('side', '==', 'groom'))));
      await assertFails(getDocs(query(collection(brideAdmin(), col), where('side', '==', 'groom'))));
      await assertFails(getDocs(query(collection(admin(), col), where('side', '==', 'bride'))));
      await assertFails(getDocs(collection(brideAdmin(), col)));
      await assertFails(getDocs(collection(admin(), col)));
    }
  });
  it('attendance (wedding day) is private per side too', async () => {
    await assertSucceeds(setDoc(doc(admin(), 'attendance/g1'), { actual: 2, side: 'groom', owner: 'adminUid', updatedAt: 1 }));
    await assertFails(setDoc(doc(admin(), 'attendance/g2'), { actual: 2, side: 'bride', owner: 'brideAdminUid', updatedAt: 1 }));
    await assertFails(setDoc(doc(admin(), 'attendance/g3'), { actual: 2, updatedAt: 1 }));
    await assertFails(getDoc(doc(brideAdmin(), 'attendance/g1')));
    await assertFails(updateDoc(doc(brideAdmin(), 'attendance/g1'), { actual: 9 }));
    await assertFails(deleteDoc(doc(brideAdmin(), 'attendance/g1')));
    const { query, where } = await import('firebase/firestore');
    await assertSucceeds(getDocs(query(collection(admin(), 'attendance'), where('side', '==', 'groom'))));
    await assertFails(getDocs(query(collection(brideAdmin(), 'attendance'), where('side', '==', 'groom'))));
    await assertFails(getDocs(collection(admin(), 'attendance')));
  });
  it("budget, vendors, team, tasks, shopping, events and settings are private per side", async () => {
    const { query, where } = await import('firebase/firestore');
    for (const col of ['expenses', 'vendors', 'weddingEvents', 'shopping', 'team', 'teamTasks', 'invitationStatus', 'settings']) {
      await assertSucceeds(setDoc(doc(admin(), `${col}/r1`), { data: {}, side: 'groom', owner: 'adminUid', updatedAt: 1 }));
      await assertSucceeds(setDoc(doc(brideAdmin(), `${col}/r2`), { data: {}, side: 'bride', owner: 'brideAdminUid', updatedAt: 1 }));
      await assertFails(setDoc(doc(admin(), `${col}/r3`), { data: {}, updatedAt: 1 })); // no side
      await assertFails(setDoc(doc(admin(), `${col}/r4`), { data: {}, side: 'bride', owner: 'brideAdminUid', updatedAt: 1 }));
      await assertFails(getDoc(doc(brideAdmin(), `${col}/r1`)));
      await assertFails(getDoc(doc(admin(), `${col}/r2`)));
      await assertFails(setDoc(doc(brideAdmin(), `${col}/r1`), { data: { hacked: 1 }, side: 'bride', owner: 'brideAdminUid', updatedAt: 2 }));
      await assertFails(deleteDoc(doc(brideAdmin(), `${col}/r1`)));
      await assertSucceeds(getDocs(query(collection(brideAdmin(), col), where('side', '==', 'bride'))));
      await assertFails(getDocs(query(collection(brideAdmin(), col), where('side', '==', 'groom'))));
      await assertFails(getDocs(collection(admin(), col)));
      await assertFails(getDoc(doc(anon(), `${col}/r1`)));
      await assertFails(getDoc(doc(stranger(), `${col}/r1`)));
    }
  });
  it('the Tracker can look up and delete records that do not exist yet (no false denials)', async () => {
    await assertSucceeds(getDoc(doc(admin(), 'guests/nope')));
    await assertSucceeds(getDoc(doc(admin(), 'attendance/nope')));
    await assertSucceeds(deleteDoc(doc(admin(), 'attendance/nope')));
    await assertSucceeds(deleteDoc(doc(brideAdmin(), 'rsvpResponses/NoRsvpYet1234567')));
  });
  it('an admin creates guests, links and answers only for their own side', async () => {
    await assertSucceeds(setDoc(doc(brideAdmin(), 'guests/b2'), sg('bride')));
    await assertFails(setDoc(doc(brideAdmin(), 'guests/b3'), sg('groom')));
    await assertFails(setDoc(doc(admin(), 'guests/g9'), sg('bride')));
    await assertFails(setDoc(doc(admin(), 'guests/g8'), { nameNe: 'no side', phone: '0' }));
    await assertSucceeds(setDoc(doc(brideAdmin(), 'invitations/BrideToken7654321'), { guestId: 'b2', maxAttendees: 1, side: 'bride', owner: 'brideAdminUid', openCount: 0 }));
    await assertFails(setDoc(doc(brideAdmin(), 'invitations/BrideToken0000000'), { guestId: 'b3', maxAttendees: 1, side: 'groom', owner: 'adminUid', openCount: 0 }));
    await assertFails(updateDoc(doc(brideAdmin(), 'guests/b2'), { side: 'groom', owner: 'adminUid' }));
  });
  it("a guest's RSVP must carry the side of their own invitation", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'invitations/BrideToken1234567'), { guestId: 'b1', maxAttendees: 2, side: 'bride', owner: 'brideAdminUid', openCount: 0 }));
    const r = { guestId: 'b1', status: 'yes', attendees: 1, message: '', updatedAt: 1 };
    await assertSucceeds(setDoc(doc(anon(), 'rsvpResponses/BrideToken1234567'), { ...r, side: 'bride', owner: 'brideAdminUid' }));
    await assertFails(setDoc(doc(anon(), 'rsvpResponses/BrideToken1234567'), { ...r, side: 'groom', owner: 'adminUid' }));
    await assertFails(setDoc(doc(anon(), 'rsvpResponses/BrideToken1234567'), r));
  });
  it('the guest can still open their own link and bump the open counter, whichever side', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'invitations/BrideToken1234567'), { guestId: 'b1', maxAttendees: 2, side: 'bride', owner: 'brideAdminUid', openCount: 0 }));
    await assertSucceeds(getDoc(doc(anon(), 'invitations/BrideToken1234567')));
    await assertSucceeds(updateDoc(doc(anon(), 'invitations/BrideToken1234567'), { openCount: 1, lastOpenedAt: 1 }));
  });
});

describe('memories (approved) and memorySubmissions (waiting)', () => {
  const sub = (o: Record<string, unknown> = {}) => ({
    token: TOKEN, path: `guest-uploads/${TOKEN}/a1.jpg`, kind: 'photo', url: 'https://firebasestorage.googleapis.com/x/a1.jpg', thumb: 'https://firebasestorage.googleapis.com/x/a1-t.jpg',
    w: 800, h: 600, videoType: '', by: 'Ram', caption: 'hello', createdAt: 1, status: 'pending', ...o,
  });
  it('anyone can read approved memories; only admin can write them', async () => {
    await assertSucceeds(setDoc(doc(admin(), 'memories/m1'), { url: 'https://x/y.jpg', album: 'couple' }));
    await assertSucceeds(getDoc(doc(anon(), 'memories/m1')));
    await assertSucceeds(getDocs(collection(anon(), 'memories')));
    await assertFails(setDoc(doc(anon(), 'memories/m2'), { url: 'https://x/y.jpg' }));
    await assertFails(setDoc(doc(stranger(), 'memories/m2'), { url: 'https://x/y.jpg' }));
    await assertFails(deleteDoc(doc(anon(), 'memories/m1')));
    await assertSucceeds(deleteDoc(doc(admin(), 'memories/m1')));
  });
  it('a guest with a real invitation token can add a waiting upload', async () => {
    await assertSucceeds(setDoc(doc(anon(), 'memorySubmissions/s1'), sub()));
    await assertSucceeds(setDoc(doc(anon(), 'memorySubmissions/s2'), sub({ kind: 'video', videoType: 'file', path: `guest-uploads/${TOKEN}/v.mp4`, thumb: '' })));
  });
  it('rejects a made-up token, a path in someone else\'s folder, extra fields, and a non-pending status', async () => {
    await assertFails(setDoc(doc(anon(), 'memorySubmissions/s3'), sub({ token: 'NoSuchToken12345', path: 'guest-uploads/NoSuchToken12345/a.jpg' })));
    await assertFails(setDoc(doc(anon(), 'memorySubmissions/s4'), sub({ path: 'guest-uploads/Other123456789/a.jpg' })));
    await assertFails(setDoc(doc(anon(), 'memorySubmissions/s5'), sub({ approved: true })));
    await assertFails(setDoc(doc(anon(), 'memorySubmissions/s6'), sub({ status: 'approved' })));
  });
  it('rejects bad kind, non-https url, long caption/name, YouTube type from guests', async () => {
    await assertFails(setDoc(doc(anon(), 'memorySubmissions/s7'), sub({ kind: 'script' })));
    await assertFails(setDoc(doc(anon(), 'memorySubmissions/s8'), sub({ url: 'javascript:alert(1)' })));
    await assertFails(setDoc(doc(anon(), 'memorySubmissions/s9'), sub({ caption: 'x'.repeat(201) })));
    await assertFails(setDoc(doc(anon(), 'memorySubmissions/s10'), sub({ by: 'x'.repeat(81) })));
    await assertFails(setDoc(doc(anon(), 'memorySubmissions/s11'), sub({ videoType: 'youtube' })));
  });
  it('guests cannot read, list, change or delete waiting uploads; admin can do all', async () => {
    await assertSucceeds(setDoc(doc(anon(), 'memorySubmissions/s1'), sub()));
    await assertFails(getDoc(doc(anon(), 'memorySubmissions/s1')));
    await assertFails(getDocs(collection(anon(), 'memorySubmissions')));
    await assertFails(setDoc(doc(anon(), 'memorySubmissions/s1'), sub({ caption: 'changed' })));
    await assertFails(deleteDoc(doc(anon(), 'memorySubmissions/s1')));
    await assertFails(getDoc(doc(stranger(), 'memorySubmissions/s1')));
    await assertSucceeds(getDoc(doc(admin(), 'memorySubmissions/s1')));
    await assertSucceeds(getDocs(collection(admin(), 'memorySubmissions')));
    await assertSucceeds(deleteDoc(doc(admin(), 'memorySubmissions/s1')));
  });
});

describe('default deny for collections with no rule yet', () => {
  it('guestbook, guestPhotos and anything else are denied', async () => {
    for (const p of ['guestbook/a', 'guestPhotos/a', 'random/a']) {
      await assertFails(getDoc(doc(anon(), p)));
      await assertFails(setDoc(doc(anon(), p), { a: 1 }));
      await assertFails(setDoc(doc(admin(), p), { a: 1 }));
    }
  });
});

describe('each family edits only its own darshanabhilashi list', () => {
  const L = (side: string) => ({ side, categories: [], prarthi: { lines: '', contact: '' } });
  it('anyone can read both lists (the guest page of a family shows its own)', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'invitation/darshan-groom')));
    await assertSucceeds(getDoc(doc(anon(), 'invitation/darshan-bride')));
  });
  it('public and strangers cannot write', async () => {
    await assertFails(setDoc(doc(anon(), 'invitation/darshan-groom'), L('groom')));
    await assertFails(setDoc(doc(stranger(), 'invitation/darshan-bride'), L('bride')));
  });
  it('groom admin writes the groom list only', async () => {
    await assertSucceeds(setDoc(doc(admin(), 'invitation/darshan-groom'), L('groom')));
    await assertFails(setDoc(doc(admin(), 'invitation/darshan-bride'), L('bride')));
    await assertFails(setDoc(doc(admin(), 'invitation/darshan-groom'), L('bride'))); // wrong side marker
  });
  it('bride admin writes the bride list only', async () => {
    await assertSucceeds(setDoc(doc(brideAdmin(), 'invitation/darshan-bride'), L('bride')));
    await assertFails(setDoc(doc(brideAdmin(), 'invitation/darshan-groom'), L('groom')));
  });
  it('both admins can still change shared wedding info (invitation/main)', async () => {
    await assertSucceeds(updateDoc(doc(admin(), 'invitation/main'), { a: 1 }));
    await assertSucceeds(updateDoc(doc(brideAdmin(), 'invitation/main'), { a: 2 }));
  });
  it('a full admin (admins/<uid>.full = true) may edit both', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'admins/fullUid'), { ok: true, side: 'groom', full: true }));
    const full = env.authenticatedContext('fullUid').firestore();
    await assertSucceeds(setDoc(doc(full, 'invitation/darshan-groom'), L('groom')));
    await assertSucceeds(setDoc(doc(full, 'invitation/darshan-bride'), L('bride')));
  });
});
