# Phase 3: shared database design (approved decisions)
Decisions: NEW Firebase project (Spark) for everything; ONE admin account (email/password, public sign-up disabled); RSVP only through personal links.

## Collections
- guests/{guestId}: nameNe, nameEn, salutationNe ("श्रीमान् निशा गिरीज्यू"), householdId, category, phone (PRIVATE), tokenId, createdAt, createdFrom ('invite-admin' | 'tracker'), invitationStatus.
- households/{householdId}: nameNe, memberIds[], maxAttendees.
- invitations/{token}: guestId, salutationNe/En, memberNamesNe[], maxAttendees, openCount, firstOpenedAt, lastOpenedAt. No phone, no private notes. Token = 16+ random chars (crypto.getRandomValues), never derived from the name, never changes.
- rsvpResponses/{token}: guestId, status yes|no, attendees, message, updatedAt. One doc per token = no duplicate RSVPs possible.
- attendance/{guestId}: actualAttendees, recordedAt (kept separate from RSVP; expected vs actual both preserved).
- invitation/main (exists), settings, admins/{uid}, weddingEvents, expenses, vendors (Tracker, later).

## How the two apps share it
Both use the same Firebase project and the same guests collection, keyed by guestId. Spark plan has no Cloud Functions, so the app that creates or edits a guest writes guests + invitations (+ household) in ONE batched write. Rename = update salutation text only; guestId and token stay unchanged.
Tracker reads rsvpResponses (join by guestId field) for expected attendance and catering.

## Duplicate prevention
Before creating a guest, compare normalised name + phone against existing guests and warn. guestId is random and permanent. Deleting a guest: admin confirms, soft-delete flag first, then removes invitation token.

## Security notes and limits (be honest)
- Token is a secret link: anyone holding the link can view that guest's salutation and RSVP. Acceptable for invitations; links are 16+ random chars so cannot be guessed. Tokens cannot be listed.
- invitations/rsvpResponses can be fetched by token only; phone numbers are never in them.
- Rules in docs/draft are UNTESTED. Phase 9 tests them with the Firebase emulator (needs Java) before launch.
- Admin uid doc in /admins is created by hand once in the Firebase console (guide in Phase 9).

## Phase 4 status (built, demo-mode tested only)
- Done: guests + invitations written together; random guestId + 16-char token; bulk paste import (नाम | समूह | फोन | जना); duplicate warning (name or phone); edit keeps token; delete removes link + RSVP; search + group filter. Admin page: /admin/guests.
- Households collection NOT built yet: a family is one invitation with maxAttendees > 1. Will revisit if you need member names per family.
- Not tested against real Firebase or the emulator. /invite/<token> page comes in Phase 5.

## Phase 6 status (built, demo-mode tested only)
- RSVP form only on personal links (/invite/<token>); asks no name/phone. One doc per token = no duplicates; resending updates it. Count limited to the invitation's maxAttendees (client + draft Firestore rule).
- General page (/) shows a note to use the personal link.
- Admin: RSVP summary, status filter, per-guest status + message, CSV export (BOM for Excel, formula-safe cells). "Opened" counts only with Firebase.
- Not tested: Firestore rules with the emulator, real Firebase writes/reads, link-open counting.

## Phase 7 status: Main Tracker app (/home/claude/wedding-tracker), built; demo mode + logic tests only
- Separate PWA (React/TS/Vite/Tailwind/Dexie/Firebase). Reads the same Firestore collections: guests, rsvpResponses, attendance, invitations (open counts), settings.
- Offline-first: screens read the local Dexie database; edits go to an outbox and are sent when online. Conflict rule: if the cloud copy changed since the edit began, nothing is overwritten and the admin chooses (keep mine / use cloud). Cloud data never overwrites an unsent edit. Deleting needs internet.
- Modules done: dashboard, guests (add/edit/duplicate warning/delete), wedding-day attendance (actual kept apart from RSVP), catering calculator, sync/conflicts/settings.
- Modules NOT done (Phase 8): budget, expenses, vendors, events, shopping, reports.
- Tested: 12 automated logic tests (offline create, no duplicates, conflict, delete, numbers) with an in-memory fake cloud; mobile E2E in demo mode incl. offline reload of the app shell. NOT tested against real Firebase.

## Phase 8 status (Tracker: budget, expenses, vendors, events, shopping, reports)
- Done & tested locally (demo mode, mobile viewport): budget + categories, expenses with payment history, vendors (totals from linked expenses), events (schedule + prep tasks), shopping/gifts/sagun/tasks, 6 CSV reports, dashboard budget + progress, offline reload.
- Generic records (`expenses`, `vendors`, `weddingEvents`, `shopping`) sync via the same outbox/conflict logic as guests; delete = soft delete (restorable from "अरू").
- Money maths covered by unit tests (19 tests total passing).
- NOT yet verified against real Firebase or the rules emulator (Phase 9). `shopping` rule added to draft firestore.rules.
