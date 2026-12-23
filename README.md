# YasinSync

Single-user personal daily-management PWA (React + TypeScript + Vite + Tailwind) designed for Android phones and the **Firebase Spark (free)** plan.

## Architecture Overview

- **Local/offline fallback:** `src/data/dataLayer.ts` keeps instant `localStorage` persistence so every screen works immediately even before Firebase env variables are set.
- **Firebase data & auth layer:** `src/services/firebaseDataLayer.ts` handles initialization, Google Sign-In (`signInWithPopup` with mobile PWA `signInWithRedirect` fallback), `VITE_ALLOWED_UID` gating, Firestore offline persistence (`persistentLocalCache` with `enableIndexedDbPersistence` fallback), and incremental diff sync.
- **Local-only English audio:** `src/services/localAudioStore.ts` stores English speaking practice recordings strictly in browser **IndexedDB** on the device. Audio is never uploaded to Firestore or Firebase Storage.
- **Firestore paths (low read/write on Spark):**
  - `users/{uid}/days/{yyyy-mm-dd}` — daily bundle (`dayLog`, `expenses`, `plannedTasks`, `tasks`, `cyberSessions`, `workouts`)
  - `users/{uid}/taskLibrary/{taskId}` — reusable morning-plan tasks
  - `users/{uid}/research/{sessionId}` — research session logs
  - `users/{uid}/english/{sessionId}` — English speaking text notes & clarity ratings (no audio)
  - `users/{uid}/settings/app` — preferences, limits, topics, calendar events
  - `users/{uid}/settings/growth` — career milestones, portfolio links, job applications, weight log, urge log, job skill text

## Setup Checklist (`yasinsync-9d5e0`)

1. Copy `.env.example` to `.env`, set `VITE_USE_FIREBASE="true"`, and paste your web app values from **Firebase Console → Project Settings → Your apps** (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`).
2. In **Firebase Console → Authentication → Sign-in method**, enable **Google** only (leave Email/Password and Anonymous disabled). Add your local/deployed domains under **Authorized domains**.
3. **(a) Sign in once to copy your UID:** Run the app, sign in with your Google account, and copy your User UID from **Firebase Console → Authentication → Users** (or from **Settings → Copy UID** inside the app). Paste it into `VITE_ALLOWED_UID` in `.env`.
4. **(b) Paste UID into Firestore Rules & Publish:** Open `firestore.rules`, replace `"YOUR_GOOGLE_UID"` with your exact UID, then paste and **Publish** it in **Firebase Console → Firestore Database → Rules** (or deploy with `firebase deploy --only firestore:rules`).
5. **(c) Test that another Google account is blocked:** Open an incognito window, sign in with a secondary Google account, and verify:
   - The app displays the **Unauthorized account** screen with a **Sign out** button.
   - In **Firestore → Rules Playground**, a `get` on `/users/<YOUR_GOOGLE_UID>/days/2026-12-22` with a different UID returns **Denied**, and an unauthenticated request returns **Denied**.

*Note: Please review and test `firestore.rules` carefully in the Rules Playground before publishing or sharing your app URL.*
