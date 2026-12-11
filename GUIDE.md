# Nishav Wedding Ecosystem — Guide

Two apps, ONE Firebase project, ONE guest database:

| App | Folder | URL when deployed | Who |
|---|---|---|---|
| Wedding Invitation site (public) | `wedding-invite/` | `https://<project>.web.app/` , guests open `/invite/<token>` | guests |
| Wedding Tracker (private PWA, 2 dashboards) | `wedding-tracker/` | `https://<project>.web.app/manage/` | you (admin) |

Inside the Tracker there are exactly two dashboards: **Wedding Invitation** and **Wedding Management** (entry screen with two cards; the top bar switches between them). EN / नेपाली switch is in the top bar (saved on the device; never translates guest names, phones, money or notes).

## 0. Phone demo in 1 command (Mac/PC + iPhone on the same Wi-Fi)
```bash
cd NISHAV-WEDDING-FINAL   # the unzipped folder
./start-demo.sh
```
It prints an address like `http://192.168.x.x:4173/manage/` — type it in iPhone Safari. (Needs Node.js from nodejs.org.) Demo data stays in that Safari only. Over plain http the offline cache (service worker) is off, but all screens work; Add to Home Screen works too.
Want an https link instead? Do section 2 steps 1 and 5 only (no .env needed): the app then runs in demo mode on `https://<project>.web.app/manage/`.

## 1. Try it now (demo mode, no Firebase)
```bash
cd wedding-invite  && npm install && cd ..
cd wedding-tracker && npm install && cd ..
./build-all.sh          # builds invite at /  and tracker at /manage/  into ./site
node serve.mjs          # open http://localhost:4173/manage/  (tracker)  and  http://localhost:4173/ (invitation)
```
Demo data lives only in that browser. Guests you add in the Tracker also work as `/invite/<token>` links on the same address (same browser only).
Demo does NOT have: real open-tracking, real WhatsApp/phone sync between devices, login.

## 2. Go live (Firebase Spark — free)
1. console.firebase.google.com → Add project (Spark plan). Add a **Web app**; copy the config.
2. Authentication → Sign-in method → enable **Email/Password**. Then Settings → **disable "Enable create (sign-up)"**. Add ONE user (you) in the Users tab.
3. Firestore Database → create (production mode). Create the document `admins/<your-uid>` (any field, e.g. `ok: true`). `<your-uid>` is the User UID shown in Authentication → Users.
4. Copy `wedding-invite/.env.example` → `wedding-invite/.env` and `wedding-tracker/.env.example` → `wedding-tracker/.env`; paste the SAME six VITE_FIREBASE_* values in both.
5. Deploy:
```bash
npm i -g firebase-tools && firebase login
firebase use --add            # pick your project
./build-all.sh
firebase deploy --only hosting,firestore:rules
```
6. iPhone: open `https://<project>.web.app/manage/` in Safari → Share → **Add to Home Screen**. Log in with the admin account.
7. In Tracker → More → Sync & settings: set the invitation site address (your `https://<project>.web.app`) and the default country code (977 for Nepal).
8. In Tracker → Wedding Invitation → **Info**: fill names, BS dates, venues, contact → Save. This is the one central record; every guest link updates automatically.

## 3. Daily use
- **Add guests**: Wedding Management → Guests (or Invitation → Send → "add by hand"). Each guest gets a permanent token link; it never changes, even if the name is edited.
- **Send**: Invitation → Send → choose guest → edit NE/EN message (link added automatically; mismatch warning) → **WhatsApp** (opens WhatsApp with the number + message; YOU press send) / copy message / copy link / preview / PNG card. Set status Not sent / Ready / Sent / Pending yourself. Opening WhatsApp never marks "Sent".
- **Preview**: Invitation → Preview (general or as a specific guest, mobile/full-screen). Previews never count as a visit, RSVP or attendance.
- **Important change** (date, time, venue, address, map, new/removed event): after Save in Info, an "important details changed" panel offers updated messages for guests already sent. Choose recipients; nothing is sent automatically. Old PNGs/messages can't update themselves, so use "new PNG" / resend.
- **RSVP and actual attendance are separate** (RSVP = expected; attendance = wedding day).
- **Team** (Wedding Management → Team): helpers with category, responsibility, tasks, deadlines, tap-to-call/WhatsApp/copy. Team members are not guests and have no logins.
- **Reports**: More → Reports → CSV (guests, RSVP, attendance, expenses, vendors, invitation status, team…).

## 4. What is tested and what is NOT
Tested (automated): 36 unit tests (sync/conflicts, money, reminders, update-detection, messages/WhatsApp URLs, EN/NE coverage) + browser E2E at 390px width in Nepali and English: 3 guests (A sent, B not sent, C opened-simulated) → change reception venue in Wedding Information → all 3 personal links show the new venue, tokens and names unchanged (`e2e/three_guests.py ne|en`, 19/19). English UI sweep: no stray Nepali text outside the language switch and BS month names.

NOT tested — please test after deploy:
- Real Firebase (login, sync between phone and laptop, real "opened" counter, RSVP from a guest phone).
- **Firestore rules are a DRAFT and were never run in the emulator.** Test with a guest account/not logged in before sharing links: a logged-out visitor must NOT read `guests`, `settings`, etc.
- Tracker admin writing `invitation/main` on real Firestore.
- WhatsApp deep-link on your iPhone, WhatsApp link preview (OG image) and PNG sharing on iOS.
- Analytics beyond opens (no per-device or location tracking exists).
- Demo mode has no open counter, so "opened" was simulated in the test.

## 5. Editing the code later
Keep the same folder structure. `wedding-tracker` imports shared code from `../wedding-invite/src` (alias `@invite`), so keep both folders side by side.

## 6. Premium invitation: music + gallery (new)
- **Guest card order:** शुभ विवाह → guest name (from the personal link) → हार्दिक निमन्त्रणा → invitation letter → animated couple. The letter text is the existing "पूरा निमन्त्रणा सन्देश" in /admin; families appear under it if filled.
- **Music + photos:** open `/admin` → "संगीत र फोटो ग्यालरी" (`/admin/media`). Upload MP3/M4A (max 12 MB), choose/rename/preview/remove, set start volume, ON/OFF for guests. Upload photos (bride / groom / together / memories / pre-wedding), captions NE+EN, reorder with the up/down buttons, delete. Press **सेभ गर्नुहोस्**: every existing invitation link updates at once (live listener).
- **Stored separately:** in Firestore doc `invitation/media` (not `invitation/main`), so saving Wedding Information (here or in the Tracker) never erases music or photos.
- **Storage:** files go to Firebase Storage `media/…`. Deploy `wedding-invite/docs/draft/storage.rules` (updated for `media/`, images and audio up to 13 MB; DRAFT, untested in the emulator). Note: Google now requires the Blaze (pay-as-you-go) plan to create a Storage bucket in a new project; a wedding's traffic normally stays inside the free quota, but check the Firebase pricing page.
- **Guest side:** music starts on the guest's first tap (the "open invitation" button counts) because phones block sound before a tap; ON/OFF + play/pause + volume (iPhone ignores web volume: guests use the phone's buttons); choice is remembered during the visit; music keeps playing while scrolling and opening the gallery. Gallery: slideshow and grid, category tabs, tap to enlarge, swipe, captions.
- **Photos are shrunk in the browser** (large 1600px + small 480px JPEG). Audio is stored as uploaded (no re-encoding in the browser), so prefer a 128 kbps MP3 under ~4 MB for fast mobile loading.
- **Not tested on real Firebase/iPhone Safari:** Storage upload + rules, iOS audio start, large galleries on slow data. Tested in Chromium at 390px: `e2e/premium.py` (25 checks).
