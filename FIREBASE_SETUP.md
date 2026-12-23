# YasinSync — Firebase Spark Plan Setup & Security Guide

YasinSync currently runs 100% locally via `src/data/dataLayer.ts` (mock + `localStorage`) so you can test Modules 1–5 immediately with zero billing setup. When you are ready to connect Firebase:

## 1. Firestore Structure (Spark-Plan Friendly)

```
users/{uid}/
  days/{yyyy-mm-dd}      # 1 compact doc per day (habitEntries + checkIn + score)
  habits/{habitId}       # ~5–15 small docs
  tasks/{taskId}         # queried by dueDate with limit()
  settings/app           # single doc: targets, theme, language, switches, events
  # Future Modules 6–12:
  roadmap/{stageId}
  learningLog/{logId}
  portfolio/{itemId}
  jobs/{skillId}
  applications/{appId}
  urges/{urgeId}
  workouts/{workoutId}
  body/{entryId}
  finance/{entryId}
```

**Why this stays well under Spark limits (50k reads / 20k writes daily):**
- Storing all of a day's habit entries and check-in inside a single `days/{yyyy-mm-dd}` doc means loading Today costs **1 read** for the day + ~10 habit docs + today's tasks (under 25 reads total).
- With Firestore offline persistence (`persistentLocalCache()`), repeat opens serve from IndexedDB on your Android phone for **0 network reads**.
- Your 2027 yearly heatmap only reads ~365 compact day docs once (and caches them locally).

## 2. How to Find Your UID & Lock Down Rules

1. Create a Firebase project on the **Spark (free)** plan — no credit card required.
2. Enable **Authentication → Google sign-in** only (leave Email/Password and Anonymous disabled).
3. Sign in once from your app (or Firebase Auth Emulator).
4. Open **Firebase Console → Authentication → Users**, copy your **User UID**.
5. Replace `YOUR_FIREBASE_UID_HERE` in `firestore.rules` with that UID.
6. Deploy rules with `firebase deploy --only firestore:rules`.

## 3. How to Test That Another Account Is Blocked

- In **Firebase Console → Firestore → Rules Playground**:
  - Test `get` on `/users/<YOUR_UID>/days/2026-12-22` with **Authenticated** and a **different UID** → must return **Denied**.
  - Test `get` with **Unauthenticated** → must return **Denied**.
  - Test `get` with **your exact UID** → must return **Allowed**.
  - Test `create` on `/users/<YOUR_UID>/days/bad-date` → must return **Denied** (date format validation).
- Also test in a private browser tab signed in with a secondary Gmail account to confirm Firestore returns `permission-denied`.

## 4. Rule-by-Rule Summary

- `isOwner(uid)`: Checks three things at once — signed in (`request.auth != null`), matches your hardcoded UID, and path `{uid}` matches the caller.
- `isValidDateId(dateId)`: Blocks malformed keys so junk docs cannot pollute your calendar.
- `isShortString(val, maxLen)`: Caps text lengths so even a buggy client cannot store huge blobs.
- `allow delete: if false` on `settings/app`: Prevents accidental deletion of your config and events list.
- Catch-all `match /{document=**}`: Explicitly denies every unmatched path by default.

## 5. Free Push Notifications (Later, No Blaze Plan)

Avoid Cloud Functions (requires Blaze billing). Instead:
1. Store your FCM Web Push device token inside `users/{uid}/settings/app`.
2. Add a Firebase Service Account JSON to **GitHub Secrets** (never in frontend code!).
3. Run a scheduled **GitHub Actions** cron workflow (e.g., morning & evening reminders in `Asia/Dhaka` timezone) that sends FCM notifications using the HTTP v1 API on the free tier.

## 6. Swapping the Data Layer

Every screen imports only `dataLayer` from `src/data/dataLayer.ts`. Once you add your Firebase web config (public client keys only — keep secrets out of frontend), implement the `YasinSyncRepository` interface with `getDoc`/`setDoc`/`updateDoc` and `enableIndexedDbPersistence` / `persistentLocalCache()`, then export that instance instead of `new LocalDataLayer()`.
