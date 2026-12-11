# Nepali Wedding Ecosystem: Phase 1 inspection and proposed plan

## A. Current state of the invitation website (inspected)
- Stack: Vite, React 19, TypeScript, Tailwind v4, Firebase SDK (modular, lazy loaded), react-router. About 3,600 lines.
- Routes: `/` public invitation, `/admin` lazy admin. No `/invite/:token` route yet.
- Data: ONE Firestore doc `invitation/main` (couple, events, blessings, photos, fonts). Only `invitation/main` is read or written.
- Works (tested in demo mode only): curtain intro, Hero, blessings, countdown, admin editor, photo resize, BS to AD.
- NOT done: RSVP saving (stub), guest records, personalised names, unique links, card PNG, analytics, security rules, firebase.json, real Firebase test.
- No Firebase project connected, so there is no live data to migrate or back up.

## B. Main Wedding Tracker
- No project exists yet. Starts from zero (React/TS/Vite/Tailwind/Dexie/Firebase PWA).

## C. Proposed shared database (one Firebase project)
| Collection | Doc ID | Purpose | Public access |
|---|---|---|---|
| invitation/main | fixed | Public wedding content (exists) | read |
| guests | guestId (random) | Single source of truth: name, salutation, household, category, phone (private) | none (admin) |
| households | householdId | Family grouping | none |
| invitations | token (random 12+ chars) | token -> guestId, salutation text, opened count | read ONE doc by token, no list |
| rsvpResponses | guestId | status, attendees, message | create/update only own via token |
| attendance | guestId | actual attendees (separate from RSVP) | none |
| settings | doc | admin allow-list, counters | none |
| weddingEvents, expenses, vendors | later (Tracker) | admin only | none |

Privacy design: the public `invitations/{token}` doc holds ONLY display data (salutation, member display names, guestId). Phone numbers live only in `guests`, which has no public read. RSVP writes are validated by rules (status, attendee limit <= household size). Admin = one allow-listed email/UID.

Duplicate rules: guestId never changes; renaming never changes the token; duplicate detection by normalised name + phone before create.

## D. Phases (one at a time, each tested and reported)
1. Inspect invitation and document (DONE: this file).
2. Tracker project inspection: none exists. Replaced by scaffolding decision.
3. Finalise data model and security rules on paper; get approval. (no code)
4. Shared guest management in invitation admin (guests, households, CSV paste import, tokens).
5. `/invite/:token` personalised page and name inside the card, editable salutations, PNG card generator (client side canvas, Nepali fonts).
6. RSVP: save, duplicate prevention, admin RSVP list/CSV, opened-tracking.
7. Tracker app: scaffold PWA + Dexie + Firebase auth; guest module on same collections; attendance and catering.
8. Tracker modules: budget, vendors, events, shopping, reports.
9. Security rules + privacy tests (Firebase emulator), offline/sync tests, mobile/desktop tests, deployment guide.

## E. Decisions needed before Phase 3 and 4
1. New Firebase project (Spark) for the whole ecosystem, or reuse an existing one? Recommended: new one. Storage needs Blaze in some regions; photos could be kept small and stored as compressed images in Firestore/Storage, to be decided with current limits.
2. Admin account: one email/password (recommended).
3. Is the public site's RSVP only via personal links, or also open link? (Recommended: personal links only.)
