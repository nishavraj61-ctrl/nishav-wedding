/** Storage rules tests (run together with the Firestore emulator, see package.json). */
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { setDoc, doc } from 'firebase/firestore';
import { ref, uploadBytes, deleteObject, getBytes } from 'firebase/storage';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, it } from 'vitest';

let env: RulesTestEnvironment;
const TOKEN = 'AbCdEfGh23456789';
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'wedding-rules-test',
    firestore: { rules: readFileSync(new URL('../wedding-invite/docs/draft/firestore.rules', import.meta.url), 'utf8') },
    storage: { rules: readFileSync(new URL('../wedding-invite/docs/draft/storage.rules', import.meta.url), 'utf8') },
  });
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'admins/adminUid'), { ok: true });
    await setDoc(doc(ctx.firestore(), `invitations/${TOKEN}`), { guestId: 'g1', maxAttendees: 2, openCount: 0 });
  });
});
afterAll(async () => env.cleanup());

const anon = () => env.unauthenticatedContext().storage();
const admin = () => env.authenticatedContext('adminUid').storage();
const stranger = () => env.authenticatedContext('someoneElse').storage();
const bytes = (n: number) => new Uint8Array(n);
const png = { contentType: 'image/png' };
const mp3 = { contentType: 'audio/mpeg' };

describe('photos/', () => {
  it('anyone can read; only admin can upload images under 5 MB', async () => {
    await assertSucceeds(uploadBytes(ref(admin(), 'photos/a.png'), bytes(100), png));
    await assertSucceeds(getBytes(ref(anon(), 'photos/a.png')));
    await assertFails(uploadBytes(ref(anon(), 'photos/b.png'), bytes(100), png));
    await assertFails(uploadBytes(ref(stranger(), 'photos/b.png'), bytes(100), png));
  });
  it('rejects non-images and files of 5 MB or more', async () => {
    await assertFails(uploadBytes(ref(admin(), 'photos/c.mp3'), bytes(100), mp3));
    await assertFails(uploadBytes(ref(admin(), 'photos/big.png'), bytes(5 * 1024 * 1024 + 1), png));
  });
});

describe('media/', () => {
  it('admin can upload images and audio under 13 MB', async () => {
    await assertSucceeds(uploadBytes(ref(admin(), 'media/photo-1.jpg'), bytes(100), { contentType: 'image/jpeg' }));
    await assertSucceeds(uploadBytes(ref(admin(), 'media/music-1.mp3'), bytes(1000), mp3));
  });
  it('rejects public and non-admin uploads, other types and oversize files', async () => {
    await assertFails(uploadBytes(ref(anon(), 'media/x.jpg'), bytes(100), { contentType: 'image/jpeg' }));
    await assertFails(uploadBytes(ref(stranger(), 'media/x.jpg'), bytes(100), { contentType: 'image/jpeg' }));
    await assertFails(uploadBytes(ref(admin(), 'media/x.pdf'), bytes(100), { contentType: 'application/pdf' }));
    await assertFails(uploadBytes(ref(admin(), 'media/big.mp3'), bytes(13 * 1024 * 1024 + 1), mp3));
  });
  it('public can read; only admin can delete', async () => {
    await assertSucceeds(uploadBytes(ref(admin(), 'media/d.jpg'), bytes(100), { contentType: 'image/jpeg' }));
    await assertSucceeds(getBytes(ref(anon(), 'media/d.jpg')));
    await assertFails(deleteObject(ref(anon(), 'media/d.jpg')));
    await assertFails(deleteObject(ref(stranger(), 'media/d.jpg')));
    await assertSucceeds(deleteObject(ref(admin(), 'media/d.jpg')));
  });
});

describe('memories/ (couple uploads)', () => {
  const mp4 = { contentType: 'video/mp4' };
  it('anyone reads; only admin uploads images (<8 MB) and videos (<30 MB)', async () => {
    await assertSucceeds(uploadBytes(ref(admin(), 'memories/a.jpg'), bytes(100), { contentType: 'image/jpeg' }));
    await assertSucceeds(uploadBytes(ref(admin(), 'memories/v.mp4'), bytes(100), mp4));
    await assertSucceeds(getBytes(ref(anon(), 'memories/a.jpg')));
    await assertFails(uploadBytes(ref(anon(), 'memories/x.jpg'), bytes(100), { contentType: 'image/jpeg' }));
    await assertFails(uploadBytes(ref(stranger(), 'memories/x.jpg'), bytes(100), { contentType: 'image/jpeg' }));
    await assertFails(uploadBytes(ref(admin(), 'memories/big.jpg'), bytes(8 * 1024 * 1024 + 1), { contentType: 'image/jpeg' }));
    await assertFails(uploadBytes(ref(admin(), 'memories/bigv.mp4'), bytes(30 * 1024 * 1024 + 1), mp4));
    await assertFails(uploadBytes(ref(admin(), 'memories/x.pdf'), bytes(10), { contentType: 'application/pdf' }));
  });
  it('only admin deletes', async () => {
    await assertSucceeds(uploadBytes(ref(admin(), 'memories/d.jpg'), bytes(100), { contentType: 'image/jpeg' }));
    await assertFails(deleteObject(ref(anon(), 'memories/d.jpg')));
    await assertSucceeds(deleteObject(ref(admin(), 'memories/d.jpg')));
  });
});

describe('guest-uploads/<token>/ (guests without a login)', () => {
  const jpg = { contentType: 'image/jpeg' };
  it('a guest with a real invitation token can upload a photo or video', async () => {
    await assertSucceeds(uploadBytes(ref(anon(), `guest-uploads/${TOKEN}/a.jpg`), bytes(100), jpg));
    await assertSucceeds(uploadBytes(ref(anon(), `guest-uploads/${TOKEN}/v.mp4`), bytes(100), { contentType: 'video/mp4' }));
  });
  it('a made-up token cannot upload', async () => {
    await assertFails(uploadBytes(ref(anon(), 'guest-uploads/NoSuchToken12345/a.jpg'), bytes(100), jpg));
  });
  it('wrong type or too big is refused even with a real token', async () => {
    await assertFails(uploadBytes(ref(anon(), `guest-uploads/${TOKEN}/a.pdf`), bytes(10), { contentType: 'application/pdf' }));
    await assertFails(uploadBytes(ref(anon(), `guest-uploads/${TOKEN}/a.html`), bytes(10), { contentType: 'text/html' }));
    await assertFails(uploadBytes(ref(anon(), `guest-uploads/${TOKEN}/big.jpg`), bytes(8 * 1024 * 1024 + 1), jpg));
    await assertFails(uploadBytes(ref(anon(), `guest-uploads/${TOKEN}/bigv.mp4`), bytes(30 * 1024 * 1024 + 1), { contentType: 'video/mp4' }));
  });
  it('the guest can read back their own folder (needed for the download link) but cannot delete', async () => {
    await assertSucceeds(uploadBytes(ref(anon(), `guest-uploads/${TOKEN}/r.jpg`), bytes(100), jpg));
    await assertSucceeds(getBytes(ref(anon(), `guest-uploads/${TOKEN}/r.jpg`)));
    await assertFails(getBytes(ref(anon(), 'guest-uploads/NoSuchToken12345/r.jpg')));
    await assertFails(deleteObject(ref(anon(), `guest-uploads/${TOKEN}/r.jpg`)));
    await assertSucceeds(deleteObject(ref(admin(), `guest-uploads/${TOKEN}/r.jpg`)));
  });
});

describe('everything else', () => {
  it('unknown paths are denied for everyone', async () => {
    await assertFails(uploadBytes(ref(admin(), 'other/a.png'), bytes(10), png));
    await assertFails(getBytes(ref(anon(), 'other/a.png')));
  });
});
