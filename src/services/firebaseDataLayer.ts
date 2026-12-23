import {getApp, getApps, initializeApp, type FirebaseApp} from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  enableIndexedDbPersistence,
  getDoc,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  setDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type {
  AppSettings,
  AppSnapshot,
  CalendarEvent,
  CareerMilestone,
  DayLog,
  ExpenseEntry,
  JobApplication,
  LibraryTask,
  PlannedTask,
  PortfolioItem,
  StudySession,
  TaskItem,
  UrgeLogEntry,
  WeightEntry,
  WorkoutEntry,
} from '../types';
import {createDefaultSettings, createEmptySnapshot} from '../data/dataLayer';

/**
 * SINGLE FIREBASE DATA & AUTH LAYER FOR YASINSYNC
 * -----------------------------------------------------------------
 * - All Firebase initialization, Google Sign-In, UID gating, and
 *   Firestore offline-first reads/writes live exclusively here.
 * - Uses Vite environment variables only — zero hardcoded secrets.
 * - Falls back seamlessly to localStorage (`src/data/dataLayer.ts`)
 *   when `VITE_USE_FIREBASE` is false or env values are placeholders.
 * - Audio recordings NEVER touch Firestore or Storage; they live
 *   strictly in IndexedDB via `src/services/localAudioStore.ts`.
 *
 * Firestore paths (Spark free plan friendly):
 *   users/{uid}/days/{yyyy-mm-dd}     -> compact daily bundle
 *   users/{uid}/taskLibrary/{taskId}  -> reusable morning-plan tasks
 *   users/{uid}/research/{sessionId}  -> research study sessions
 *   users/{uid}/english/{sessionId}   -> english text notes (no audio)
 *   users/{uid}/settings/app          -> preferences, targets, topics, events
 *   users/{uid}/settings/growth       -> milestones, portfolio, apps, weights, urges
 */

export const EXPECTED_PROJECT_ID = 'yasinsync-9d5e0';

const env = import.meta.env;

const firebaseConfig = {
  apiKey: String(env.VITE_FIREBASE_API_KEY ?? '').trim(),
  authDomain: String(env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim(),
  projectId: String(env.VITE_FIREBASE_PROJECT_ID ?? '').trim(),
  storageBucket: String(env.VITE_FIREBASE_STORAGE_BUCKET ?? '').trim(),
  messagingSenderId: String(env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '').trim(),
  appId: String(env.VITE_FIREBASE_APP_ID ?? '').trim(),
};

const PLACEHOLDER_RE = /^(YOUR_|MY_|PASTE_|\[)/i;

function isRealValue(val: string): boolean {
  return val.length > 0 && !PLACEHOLDER_RE.test(val);
}

export function isFirebaseConfigured(): boolean {
  return (
    isRealValue(firebaseConfig.apiKey) &&
    isRealValue(firebaseConfig.authDomain) &&
    isRealValue(firebaseConfig.projectId) &&
    isRealValue(firebaseConfig.appId)
  );
}

/**
 * Feature flag: Firebase mode turns on ONLY when explicitly enabled
 * (or left unset) AND real Vite env config values are present.
 */
export function isFirebaseEnabled(): boolean {
  const flag = String(env.VITE_USE_FIREBASE ?? '').trim().toLowerCase();
  if (flag === 'false' || flag === '0') return false;
  return isFirebaseConfigured();
}

const OWNER_ALLOWED_UID = 'MtpIWQVsPnNXDt3g8CdusvKsfhC2';

export function getAllowedUid(): string {
  const raw = String(env.VITE_ALLOWED_UID ?? '').trim();
  return isRealValue(raw) ? raw : OWNER_ALLOWED_UID;
}

export function isAuthorizedUser(user: User | null): boolean {
  if (!user) return false;
  return user.uid === getAllowedUid();
}

export type SyncOperationType = 'get' | 'list' | 'write' | 'delete' | 'auth';

export interface CloudSyncStatus {
  mode: 'local' | 'firebase';
  state: 'idle' | 'syncing' | 'synced' | 'offline' | 'error';
  lastSyncedAt?: string;
  message?: string;
}

function logFirebaseError(error: unknown, op: SyncOperationType, path: string): void {
  const msg = error instanceof Error ? error.message : String(error);
  console.error(
    JSON.stringify({
      source: 'YasinSync:firebaseDataLayer',
      op,
      path,
      error: msg,
    })
  );
}

// ------------------------------------------------------------------
// Lazy singleton initialization with offline persistence
// ------------------------------------------------------------------
let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let persistenceAttempted = false;

function getServices(): {app: FirebaseApp; auth: Auth; db: Firestore} | null {
  if (!isFirebaseEnabled()) return null;

  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }

  if (!authInstance) {
    authInstance = getAuth(appInstance);
    setPersistence(authInstance, browserLocalPersistence).catch(() => {
      // Safe fallback to default auth persistence
    });
  }

  if (!dbInstance) {
    try {
      dbInstance = initializeFirestore(appInstance, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
      persistenceAttempted = true;
    } catch {
      // Fallback for already-initialized Firestore instance or older WebViews
      dbInstance = getFirestore(appInstance);
      if (!persistenceAttempted) {
        persistenceAttempted = true;
        enableIndexedDbPersistence(dbInstance).catch(() => {
          // Ignore multi-tab or private-browsing persistence limitations
        });
      }
    }
  }

  return {app: appInstance, auth: authInstance, db: dbInstance};
}

// ------------------------------------------------------------------
// Authentication (Google Sign-In ONLY — popup with mobile redirect fallback)
// ------------------------------------------------------------------
export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  const services = getServices();
  if (!services) {
    callback(null);
    return () => {};
  }
  // Consume any mobile redirect sign-in result quietly on startup
  getRedirectResult(services.auth).catch((err) => {
    logFirebaseError(err, 'auth', 'redirectResult');
  });
  return onAuthStateChanged(services.auth, callback);
}

function isStandaloneMobilePWA(): boolean {
  if (typeof window === 'undefined') return false;
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as {standalone?: boolean}).standalone === true;
  const mobileUA = /Android|iPhone|iPad|iPod/i.test(window.navigator.userAgent);
  return standalone && mobileUA;
}

export async function signInWithGoogle(): Promise<void> {
  const services = getServices();
  if (!services) {
    throw new Error('Firebase environment variables are not configured yet.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({prompt: 'select_account'});

  try {
    if (isStandaloneMobilePWA()) {
      await signInWithRedirect(services.auth, provider);
      return;
    }
    await signInWithPopup(services.auth, provider);
  } catch (err) {
    const code = (err as {code?: string})?.code ?? '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(services.auth, provider);
      return;
    }
    logFirebaseError(err, 'auth', 'signInWithGoogle');
    throw err;
  }
}

export async function signOutUser(): Promise<void> {
  const services = getServices();
  if (!services) return;
  try {
    await signOut(services.auth);
  } catch (err) {
    logFirebaseError(err, 'auth', 'signOut');
    throw err;
  }
}

// ------------------------------------------------------------------
// Firestore document shapes & sanitization
// ------------------------------------------------------------------
interface DayBundleDoc {
  date: string;
  dayLog: DayLog;
  expenses: ExpenseEntry[];
  plannedTasks: PlannedTask[];
  tasks: TaskItem[];
  cyberSessions: StudySession[];
  workouts: WorkoutEntry[];
  updatedAt: string;
}

interface SettingsAppDoc {
  settings: AppSettings;
  topics: string[];
  events: CalendarEvent[];
  updatedAt: string;
}

interface SettingsGrowthDoc {
  careerMilestones: CareerMilestone[];
  portfolio: PortfolioItem[];
  applications: JobApplication[];
  weights: WeightEntry[];
  urges: UrgeLogEntry[];
  jobSkillsText: string;
  updatedAt: string;
}

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function buildDayBundle(snap: AppSnapshot, dateISO: string): DayBundleDoc {
  const dayLog: DayLog = snap.days[dateISO] ?? {
    date: dateISO,
    habits: {gym: false, sleep: false, water: false, reading: false},
    updatedAt: new Date().toISOString(),
  };
  return stripUndefined({
    date: dateISO,
    dayLog,
    expenses: snap.expenses.filter((e) => e.date === dateISO).slice(0, 100),
    plannedTasks: snap.plannedTasks.filter((p) => p.date === dateISO).slice(0, 50),
    tasks: snap.tasks.filter((t) => t.date === dateISO).slice(0, 50),
    cyberSessions: snap.studySessions
      .filter((s) => s.date === dateISO && s.area === 'Cyber')
      .slice(0, 40),
    workouts: snap.workouts.filter((w) => w.date === dateISO).slice(0, 40),
    updatedAt: new Date().toISOString(),
  });
}

function collectDayKeys(snap: AppSnapshot): Set<string> {
  const keys = new Set<string>(Object.keys(snap.days));
  snap.expenses.forEach((e) => keys.add(e.date));
  snap.plannedTasks.forEach((p) => keys.add(p.date));
  snap.tasks.forEach((t) => keys.add(t.date));
  snap.studySessions.filter((s) => s.area === 'Cyber').forEach((s) => keys.add(s.date));
  snap.workouts.forEach((w) => keys.add(w.date));
  return keys;
}

// ------------------------------------------------------------------
// Hydrate local snapshot from Firestore (cache-first, low read count)
// ------------------------------------------------------------------
export async function hydrateSnapshotFromCloud(
  uid: string,
  fallbackLocal: AppSnapshot
): Promise<{snapshot: AppSnapshot; hydratedFromCloud: boolean}> {
  const services = getServices();
  if (!services) return {snapshot: fallbackLocal, hydratedFromCloud: false};
  const {db} = services;

  try {
    const [appDocSnap, growthDocSnap, libSnap, researchSnap, englishSnap, daysSnap] =
      await Promise.all([
        getDoc(doc(db, 'users', uid, 'settings', 'app')),
        getDoc(doc(db, 'users', uid, 'settings', 'growth')),
        getDocs(query(collection(db, 'users', uid, 'taskLibrary'), limit(100))),
        getDocs(query(collection(db, 'users', uid, 'research'), limit(150))),
        getDocs(query(collection(db, 'users', uid, 'english'), limit(150))),
        getDocs(query(collection(db, 'users', uid, 'days'), limit(120))),
      ]);

    const hasCloudData =
      appDocSnap.exists() ||
      growthDocSnap.exists() ||
      !libSnap.empty ||
      !researchSnap.empty ||
      !englishSnap.empty ||
      !daysSnap.empty;

    if (!hasCloudData) {
      // Cloud is empty — start empty and never seed sample data.
      return {snapshot: createEmptySnapshot(), hydratedFromCloud: false};
    }

    const appData = appDocSnap.exists() ? (appDocSnap.data() as Partial<SettingsAppDoc>) : undefined;
    const growthData = growthDocSnap.exists()
      ? (growthDocSnap.data() as Partial<SettingsGrowthDoc>)
      : undefined;

    const days: Record<string, DayLog> = {};
    const expenses: ExpenseEntry[] = [];
    const plannedTasks: PlannedTask[] = [];
    const tasks: TaskItem[] = [];
    const cyberSessions: StudySession[] = [];
    const workouts: WorkoutEntry[] = [];

    daysSnap.forEach((d) => {
      const b = d.data() as Partial<DayBundleDoc>;
      const dateISO = b.date ?? d.id;
      if (b.dayLog) days[dateISO] = b.dayLog;
      if (Array.isArray(b.expenses)) expenses.push(...b.expenses);
      if (Array.isArray(b.plannedTasks)) plannedTasks.push(...b.plannedTasks);
      if (Array.isArray(b.tasks)) tasks.push(...b.tasks);
      if (Array.isArray(b.cyberSessions)) cyberSessions.push(...b.cyberSessions);
      if (Array.isArray(b.workouts)) workouts.push(...b.workouts);
    });

    const libraryTasks: LibraryTask[] = libSnap.docs.map((d) => d.data() as LibraryTask);
    const researchSessions: StudySession[] = researchSnap.docs.map((d) => d.data() as StudySession);
    const englishSessions: StudySession[] = englishSnap.docs.map((d) => d.data() as StudySession);

    const studySessions = [...cyberSessions, ...researchSessions, ...englishSessions].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    expenses.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    tasks.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    workouts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const merged: AppSnapshot = {
      version: 4,
      exportedAt: new Date().toISOString(),
      settings: appData?.settings ?? createDefaultSettings(),
      topics: Array.isArray(appData?.topics) ? appData!.topics : [],
      events: Array.isArray(appData?.events) ? appData!.events : [],
      days,
      expenses,
      studySessions,
      tasks,
      libraryTasks,
      plannedTasks,
      workouts,
      weights: Array.isArray(growthData?.weights) ? growthData!.weights : [],
      urges: Array.isArray(growthData?.urges) ? growthData!.urges : [],
      careerMilestones: Array.isArray(growthData?.careerMilestones)
        ? growthData!.careerMilestones
        : [],
      portfolio: Array.isArray(growthData?.portfolio) ? growthData!.portfolio : [],
      applications: Array.isArray(growthData?.applications) ? growthData!.applications : [],
      jobSkillsText: typeof growthData?.jobSkillsText === 'string' ? growthData.jobSkillsText : '',
      researchTopics: Array.isArray(fallbackLocal.researchTopics) ? fallbackLocal.researchTopics : [],
      readingList: Array.isArray(fallbackLocal.readingList) ? fallbackLocal.readingList : [],
      researchNotes: Array.isArray(fallbackLocal.researchNotes) ? fallbackLocal.researchNotes : [],
      englishWords: Array.isArray(fallbackLocal.englishWords) ? fallbackLocal.englishWords : [],
    };

    return {snapshot: merged, hydratedFromCloud: true};
  } catch (err) {
    logFirebaseError(err, 'list', `users/${uid}`);
    throw err;
  }
}

// ------------------------------------------------------------------
// Delete ALL user data from Firestore (days, settings, taskLibrary,
// research, english). Login session and UID lock remain intact.
// ------------------------------------------------------------------
async function deleteCollectionDocs(db: Firestore, uid: string, colName: string): Promise<void> {
  let hasMore = true;
  while (hasMore) {
    const snap = await getDocs(query(collection(db, 'users', uid, colName), limit(400)));
    if (snap.empty) {
      hasMore = false;
      break;
    }
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    hasMore = snap.size === 400;
  }
}

export async function deleteAllUserDataFromCloud(uid: string): Promise<void> {
  const services = getServices();
  if (!services) return;
  const {db} = services;

  try {
    await deleteCollectionDocs(db, uid, 'days');
    await deleteCollectionDocs(db, uid, 'taskLibrary');
    await deleteCollectionDocs(db, uid, 'research');
    await deleteCollectionDocs(db, uid, 'english');
    await Promise.all([
      deleteDoc(doc(db, 'users', uid, 'settings', 'app')),
      deleteDoc(doc(db, 'users', uid, 'settings', 'growth')),
    ]);
  } catch (err) {
    logFirebaseError(err, 'delete', `users/${uid}`);
    throw err;
  }
}

/**
 * Deletes local app & Firestore cache IndexedDB databases best-effort,
 * preserving Firebase Auth's `firebaseLocalStorageDb` so login stays intact.
 */
export async function clearNonAuthIndexedDBs(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const factory = indexedDB as IDBFactory & {
      databases?: () => Promise<Array<{name?: string}>>;
    };
    if (typeof factory.databases !== 'function') return;
    const dbs = await factory.databases();
    await Promise.all(
      dbs
        .map((d) => d.name)
        .filter(
          (name): name is string =>
            typeof name === 'string' &&
            name.length > 0 &&
            name !== 'firebaseLocalStorageDb' &&
            (name.startsWith('yasinsync') || name.startsWith('firestore'))
        )
        .map(
          (name) =>
            new Promise<void>((resolve) => {
              try {
                const req = indexedDB.deleteDatabase(name);
                req.onsuccess = () => resolve();
                req.onerror = () => resolve();
                req.onblocked = () => resolve();
              } catch {
                resolve();
              }
            })
        )
    );
  } catch {
    // Ignore unsupported indexedDB.databases() environments
  }
}

// ------------------------------------------------------------------
// Incremental diff sync (only writes docs that actually changed)
// ------------------------------------------------------------------
export async function syncSnapshotDiff(
  uid: string,
  prev: AppSnapshot,
  next: AppSnapshot
): Promise<void> {
  const services = getServices();
  if (!services) return;
  const {db} = services;
  const now = new Date().toISOString();

  try {
    const writes: Array<Promise<void>> = [];

    // 1. Settings / topics / events
    const appChanged =
      JSON.stringify(prev.settings) !== JSON.stringify(next.settings) ||
      JSON.stringify(prev.topics) !== JSON.stringify(next.topics) ||
      JSON.stringify(prev.events) !== JSON.stringify(next.events);
    if (appChanged) {
      const appDoc: SettingsAppDoc = stripUndefined({
        settings: next.settings,
        topics: next.topics.slice(0, 60),
        events: next.events.slice(0, 120),
        updatedAt: now,
      });
      writes.push(setDoc(doc(db, 'users', uid, 'settings', 'app'), appDoc));
    }

    // 2. Growth metadata (milestones, portfolio, apps, weights, urges, skills)
    const growthChanged =
      JSON.stringify(prev.careerMilestones) !== JSON.stringify(next.careerMilestones) ||
      JSON.stringify(prev.portfolio) !== JSON.stringify(next.portfolio) ||
      JSON.stringify(prev.applications) !== JSON.stringify(next.applications) ||
      JSON.stringify(prev.weights) !== JSON.stringify(next.weights) ||
      JSON.stringify(prev.urges) !== JSON.stringify(next.urges) ||
      prev.jobSkillsText !== next.jobSkillsText;
    if (growthChanged) {
      const growthDoc: SettingsGrowthDoc = stripUndefined({
        careerMilestones: next.careerMilestones.slice(0, 60),
        portfolio: next.portfolio.slice(0, 60),
        applications: next.applications.slice(0, 100),
        weights: next.weights.slice(-180),
        urges: next.urges.slice(0, 120),
        jobSkillsText: next.jobSkillsText.slice(0, 4000),
        updatedAt: now,
      });
      writes.push(setDoc(doc(db, 'users', uid, 'settings', 'growth'), growthDoc));
    }

    // 3. Only changed daily bundles
    const allDays = new Set<string>([...collectDayKeys(prev), ...collectDayKeys(next)]);
    allDays.forEach((dateISO) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return;
      const pBundle = buildDayBundle(prev, dateISO);
      const nBundle = buildDayBundle(next, dateISO);
      const pCompare = {...pBundle, updatedAt: ''};
      const nCompare = {...nBundle, updatedAt: ''};
      if (JSON.stringify(pCompare) !== JSON.stringify(nCompare)) {
        writes.push(setDoc(doc(db, 'users', uid, 'days', dateISO), nBundle));
      }
    });

    // 4. taskLibrary diff
    const prevLibMap = new Map(prev.libraryTasks.map((t) => [t.id, t]));
    const nextLibMap = new Map(next.libraryTasks.map((t) => [t.id, t]));
    nextLibMap.forEach((item, id) => {
      const old = prevLibMap.get(id);
      if (!old || JSON.stringify(old) !== JSON.stringify(item)) {
        writes.push(setDoc(doc(db, 'users', uid, 'taskLibrary', id), stripUndefined(item)));
      }
    });
    prevLibMap.forEach((_item, id) => {
      if (!nextLibMap.has(id)) {
        writes.push(deleteDoc(doc(db, 'users', uid, 'taskLibrary', id)));
      }
    });

    // 5. research & english study session diffs (text notes only — never audio)
    (['Research', 'English'] as const).forEach((area) => {
      const colName = area === 'Research' ? 'research' : 'english';
      const pList = prev.studySessions.filter((s) => s.area === area);
      const nList = next.studySessions.filter((s) => s.area === area);
      const pMap = new Map(pList.map((s) => [s.id, s]));
      const nMap = new Map(nList.map((s) => [s.id, s]));
      nMap.forEach((item, id) => {
        const old = pMap.get(id);
        if (!old || JSON.stringify(old) !== JSON.stringify(item)) {
          writes.push(setDoc(doc(db, 'users', uid, colName, id), stripUndefined(item)));
        }
      });
      pMap.forEach((_item, id) => {
        if (!nMap.has(id)) {
          writes.push(deleteDoc(doc(db, 'users', uid, colName, id)));
        }
      });
    });

    if (writes.length > 0) {
      await Promise.all(writes);
    }
  } catch (err) {
    logFirebaseError(err, 'write', `users/${uid}/diffSync`);
    throw err;
  }
}

export const firebaseDataLayer = {
  isConfigured: isFirebaseConfigured,
  isEnabled: isFirebaseEnabled,
  getAllowedUid,
  isAuthorizedUser,
  subscribeAuthState,
  signInWithGoogle,
  signOutUser,
  hydrateSnapshotFromCloud,
  deleteAllUserDataFromCloud,
  clearNonAuthIndexedDBs,
  syncSnapshotDiff,
};
