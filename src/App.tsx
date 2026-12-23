import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Plus, Settings} from 'lucide-react';
import type {User} from 'firebase/auth';
import {AuthGate} from './components/AuthGate';
import {BottomTabBar} from './components/BottomTabBar';
import {CalendarView} from './components/CalendarView';
import {DayResultSheet} from './components/DayResultSheet';
import {DesignSystemPreview} from './components/DesignSystemPreview';
import {GrowthView} from './components/GrowthView';
import {LearnView} from './components/LearnView';
import {MoneyView} from './components/MoneyView';
import {MorningPlanSheet} from './components/MorningPlanSheet';
import {OnboardingView} from './components/OnboardingView';
import {QuickAddSheet} from './components/QuickAddSheet';
import {SettingsSheet} from './components/SettingsSheet';
import {TodayView} from './components/TodayView';
import {dataLayer, createEmptySnapshot} from './data/dataLayer';
import {firebaseDataLayer} from './services/firebaseDataLayer';
import {clearAllLocalRecordings} from './services/localAudioStore';
import type {
  AppSettings,
  AppSnapshot,
  CalendarEvent,
  DailyHabits,
  EnglishWord,
  ExpenseCategory,
  ExpenseEntry,
  GroomingChecklist,
  JobApplication,
  LearnArea,
  LibraryTask,
  PlannedTask,
  PortfolioItem,
  ReadingListItem,
  ResearchNote,
  ResearchTopic,
  StudySession,
  TabId,
  WorkoutEntry,
} from './types';
import {addDays, T, toDateISO} from './utils/i18n';

export default function App() {
  const [snapshot, setSnapshot] = useState<AppSnapshot>(() => dataLayer.read());
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [showDesignPreview, setShowDesignPreview] = useState(false);
  const [openQuickAdd, setOpenQuickAdd] = useState(false);
  const [openSettings, setOpenSettings] = useState(false);
  const [openMorningPlan, setOpenMorningPlan] = useState(false);
  const [planTargetDateISO, setPlanTargetDateISO] = useState<string | null>(null);
  const [openDayResult, setOpenDayResult] = useState(false);
  const [dayResultDateISO, setDayResultDateISO] = useState<string | null>(null);
  const [autoPromptedMorning, setAutoPromptedMorning] = useState(false);
  const [undoItem, setUndoItem] = useState<ExpenseEntry | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  // Firebase Auth & offline-first cloud sync (no-op when VITE_FIREBASE_* not configured)
  const firebaseEnabled = firebaseDataLayer.isEnabled();
  const [authLoading, setAuthLoading] = useState<boolean>(firebaseEnabled);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [accessDenied, setAccessDenied] = useState<boolean>(false);
  const [deniedEmail, setDeniedEmail] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'synced' | 'offline' | 'error'>('idle');
  const lastSyncedSnapRef = useRef<AppSnapshot>(snapshot);
  const cloudHydratedRef = useRef<boolean>(false);
  const syncTimerRef = useRef<number | null>(null);

  const authorizedUser =
    firebaseEnabled && authUser && firebaseDataLayer.isAuthorizedUser(authUser) ? authUser : null;

  useEffect(() => {
    if (!firebaseEnabled) {
      setAuthLoading(false);
      return;
    }
    const unsubscribe = firebaseDataLayer.subscribeAuthState((user) => {
      if (user && !firebaseDataLayer.isAuthorizedUser(user)) {
        setDeniedEmail(user.email ?? user.uid);
        setAccessDenied(true);
        setAuthUser(null);
        setAuthLoading(false);
        cloudHydratedRef.current = false;
        setSyncState('idle');
        firebaseDataLayer.signOutUser().catch(() => {});
        return;
      }
      if (user) {
        setAccessDenied(false);
        setDeniedEmail(null);
      }
      setAuthUser(user);
      setAuthLoading(false);
      if (!user) {
        cloudHydratedRef.current = false;
        setSyncState('idle');
      }
    });
    return () => unsubscribe();
  }, [firebaseEnabled]);

  useEffect(() => {
    if (!firebaseEnabled || !authorizedUser || cloudHydratedRef.current) return;
    let active = true;
    setSyncState('syncing');
    const localSnapshot = dataLayer.read();

    firebaseDataLayer
      .hydrateSnapshotFromCloud(authorizedUser.uid, localSnapshot)
      .then(async ({snapshot: cloudSnap, hydratedFromCloud}) => {
        if (!active) return;
        cloudHydratedRef.current = true;
        if (hydratedFromCloud) {
          const updated = dataLayer.replaceSnapshot(cloudSnap);
          lastSyncedSnapRef.current = updated;
          setSnapshot({...updated});
          setSyncState(navigator.onLine ? 'synced' : 'offline');
        } else {
          // Cloud is empty — keep empty, never seed sample data.
          const empty = createEmptySnapshot();
          lastSyncedSnapRef.current = empty;
          setSnapshot({...empty});
          setSyncState(navigator.onLine ? 'synced' : 'offline');
        }
      })
      .catch(() => {
        if (!active) return;
        cloudHydratedRef.current = true;
        lastSyncedSnapRef.current = localSnapshot;
        setSyncState(navigator.onLine ? 'error' : 'offline');
      });

    return () => {
      active = false;
    };
  }, [firebaseEnabled, authorizedUser]);

  // Debounced incremental diff sync (only changed docs write to Firestore)
  useEffect(() => {
    if (!firebaseEnabled || !authorizedUser || !cloudHydratedRef.current) return;
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      const prev = lastSyncedSnapRef.current;
      if (prev === snapshot) return;
      setSyncState(navigator.onLine ? 'syncing' : 'offline');
      firebaseDataLayer
        .syncSnapshotDiff(authorizedUser.uid, prev, snapshot)
        .then(() => {
          lastSyncedSnapRef.current = snapshot;
          setSyncState(navigator.onLine ? 'synced' : 'offline');
        })
        .catch(() => {
          setSyncState(navigator.onLine ? 'error' : 'offline');
        });
    }, 1000);
    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [firebaseEnabled, authorizedUser, snapshot]);

  const handleSyncNow = () => {
    if (!firebaseEnabled || !authorizedUser) return;
    setSyncState(navigator.onLine ? 'syncing' : 'offline');
    firebaseDataLayer
      .syncSnapshotDiff(authorizedUser.uid, lastSyncedSnapRef.current, snapshot)
      .then(() => {
        lastSyncedSnapRef.current = snapshot;
        setSyncState(navigator.onLine ? 'synced' : 'offline');
      })
      .catch(() => {
        setSyncState(navigator.onLine ? 'error' : 'offline');
      });
  };

  // Android hardware/gesture Back button support
  const subSheetCloseRef = useRef<(() => void) | null>(null);
  const registerSubSheetClose = useCallback((closer: (() => void) | null) => {
    subSheetCloseRef.current = closer;
  }, []);

  const pushNavState = useCallback(() => {
    try {
      window.history.pushState({ys: true}, '');
    } catch {
      // Ignore history restrictions if any
    }
  }, []);

  const navStateRef = useRef({
    designApproved: snapshot.settings.designApproved,
    showDesignPreview,
    openQuickAdd,
    openSettings,
    openMorningPlan,
    openDayResult,
    activeTab,
  });

  useEffect(() => {
    navStateRef.current = {
      designApproved: snapshot.settings.designApproved,
      showDesignPreview,
      openQuickAdd,
      openSettings,
      openMorningPlan,
      openDayResult,
      activeTab,
    };
  }, [
    snapshot.settings.designApproved,
    showDesignPreview,
    openQuickAdd,
    openSettings,
    openMorningPlan,
    openDayResult,
    activeTab,
  ]);

  useEffect(() => {
    const onPopState = () => {
      if (subSheetCloseRef.current) {
        const close = subSheetCloseRef.current;
        subSheetCloseRef.current = null;
        close();
        return;
      }
      const st = navStateRef.current;
      if (st.showDesignPreview && st.designApproved) {
        setShowDesignPreview(false);
        return;
      }
      if (st.openDayResult) {
        setOpenDayResult(false);
        return;
      }
      if (st.openQuickAdd) {
        setOpenQuickAdd(false);
        return;
      }
      if (st.openSettings) {
        setOpenSettings(false);
        return;
      }
      if (st.openMorningPlan) {
        setOpenMorningPlan(false);
        return;
      }
      if (st.activeTab !== 'today') {
        setActiveTab('today');
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSelectTab = useCallback(
    (tab: TabId) => {
      if (tab !== activeTab) {
        if (tab !== 'today') pushNavState();
        setActiveTab(tab);
      }
    },
    [activeTab, pushNavState]
  );

  const openQuickAddSheet = () => {
    pushNavState();
    setOpenQuickAdd(true);
  };

  const openSettingsSheet = () => {
    pushNavState();
    setOpenSettings(true);
  };

  const openMorningPlanSheet = useCallback(
    (targetDate?: string) => {
      pushNavState();
      setPlanTargetDateISO(targetDate ?? null);
      setOpenMorningPlan(true);
    },
    [pushNavState]
  );

  const openDayResultSheet = useCallback(
    (targetDate?: string) => {
      pushNavState();
      setDayResultDateISO(targetDate ?? null);
      setOpenDayResult(true);
    },
    [pushNavState]
  );

  const openDesignPreviewSheet = () => {
    pushNavState();
    setShowDesignPreview(true);
  };

  const todayISO = toDateISO(new Date());
  const {settings} = snapshot;

  // Apply light/dark/system theme and html lang
  useEffect(() => {
    const root = document.documentElement;
    root.lang = settings.language;

    const applyTheme = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark =
        settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);
      root.classList.toggle('dark', isDark);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', isDark ? '#0B1220' : '#F8FAFC');
    };

    applyTheme();
    if (settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
  }, [settings.theme, settings.language]);

  // Optional local expense reminder check (9:00 PM default) when no expenses logged today
  const [showExpenseReminder, setShowExpenseReminder] = useState(false);
  const [showEveningResultBanner, setShowEveningResultBanner] = useState(false);
  const notifiedDateRef = useRef<string | null>(null);

  useEffect(() => {
    const checkReminder = () => {
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();

      if (settings.reminderEvening) {
        const [eh, em] = settings.reminderEvening.split(':').map(Number);
        const eveMins = (eh || 21) * 60 + (em || 30);
        setShowEveningResultBanner(nowMins >= eveMins);
      } else {
        setShowEveningResultBanner(false);
      }

      if (!settings.expenseReminderEnabled) {
        setShowExpenseReminder(false);
        return;
      }
      const [rh, rm] = (settings.expenseReminderTime || '21:00').split(':').map(Number);
      const remMins = (rh || 21) * 60 + (rm || 0);
      const hasTodayExpenses = snapshot.expenses.some((e) => e.date === todayISO);
      const due = nowMins >= remMins && !hasTodayExpenses;
      setShowExpenseReminder(due);

      if (
        due &&
        notifiedDateRef.current !== todayISO &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        notifiedDateRef.current = todayISO;
        try {
          new Notification('YasinSync — Daily Expense Check', {
            body: 'No expenses logged today yet. Add a quick entry to keep your balance accurate.',
          });
        } catch {
          // Safe fallback to in-app banner only
        }
      }
    };

    checkReminder();
    const id = window.setInterval(checkReminder, 60000);
    return () => window.clearInterval(id);
  }, [settings.expenseReminderEnabled, settings.expenseReminderTime, settings.reminderEvening, snapshot.expenses, todayISO]);

  // Gently prompt Morning Plan once in the morning if today isn't planned yet
  useEffect(() => {
    if (autoPromptedMorning) return;
    if (!settings.designApproved || !settings.onboarded) return;
    const hour = new Date().getHours();
    const plannedToday = Boolean(snapshot.days[todayISO]?.planSaved);
    if (!plannedToday && hour >= 5 && hour < 12) {
      openMorningPlanSheet();
      setAutoPromptedMorning(true);
    }
  }, [
    autoPromptedMorning,
    settings.designApproved,
    settings.onboarded,
    snapshot.days,
    todayISO,
    openMorningPlanSheet,
  ]);

  const visibleTabs = useMemo<TabId[]>(() => {
    const tabs: TabId[] = ['today'];
    if (settings.sections.money) tabs.push('money');
    if (settings.sections.learn) tabs.push('learn');
    if (settings.sections.growth) tabs.push('growth');
    if (settings.sections.calendar) tabs.push('calendar');
    return tabs;
  }, [settings.sections]);

  useEffect(() => {
    if (!visibleTabs.includes(activeTab)) {
      setActiveTab('today');
    }
  }, [visibleTabs, activeTab]);

  const saveSettings = (next: AppSettings) => {
    setSnapshot({...dataLayer.saveSettings(next)});
  };

  const handleAddExpense = (amount: number, category: ExpenseCategory, note?: string) => {
    const {snapshot: next} = dataLayer.addExpense({
      date: todayISO,
      amount,
      category,
      note,
    });
    setSnapshot({...next});
  };

  const handleDeleteExpense = (expenseId: string) => {
    const {snapshot: next, removed} = dataLayer.deleteExpense(expenseId);
    setSnapshot({...next});
    if (removed) {
      setUndoItem(removed);
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = window.setTimeout(() => setUndoItem(null), 5000);
    }
  };

  const handleUndoDelete = () => {
    if (!undoItem) return;
    const next = dataLayer.restoreExpense(undoItem);
    setSnapshot({...next});
    setUndoItem(null);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
  };

  const handleAddStudyQuick = (area: LearnArea, minutes: number, topic: string, platform?: string) => {
    setSnapshot({...dataLayer.addStudySession({date: todayISO, area, minutes, topic, platform})});
  };

  const handleAddSession = (session: Omit<StudySession, 'id' | 'createdAt'>) => {
    setSnapshot({...dataLayer.addStudySession(session)});
  };

  const handleAddTask = (title: string) => {
    setSnapshot({...dataLayer.addTask(todayISO, title, true)});
  };

  const handleToggleTask = (taskId: string) => {
    setSnapshot({...dataLayer.toggleTask(taskId)});
  };

  const handleToggleHabit = (key: keyof DailyHabits) => {
    setSnapshot({...dataLayer.toggleHabit(todayISO, key)});
  };

  const handleSetMood = (mood: number, note?: string) => {
    setSnapshot({...dataLayer.setMood(todayISO, mood, note)});
  };

  const handleAddSavings = (delta: number) => {
    setSnapshot({...dataLayer.updateSavingsSaved(settings.savingsGoal.saved + delta)});
  };

  const handleSetDayBudget = (amount: number) => {
    setSnapshot({...dataLayer.setDayBudget(todayISO, amount)});
  };

  const handleSaveMorningPlan = (items: PlannedTask[], budgetBDT: number, targetDateISO: string) => {
    dataLayer.setDayBudget(targetDateISO, budgetBDT);
    setSnapshot({...dataLayer.saveMorningPlan(targetDateISO, items)});
  };

  const handleCopyYesterdayPlan = () => {
    const yesterdayISO = addDays(todayISO, -1);
    setSnapshot({...dataLayer.copyYesterdayPlan(todayISO, yesterdayISO)});
  };

  const handleTogglePlanned = (plannedId: string) => {
    setSnapshot({...dataLayer.togglePlannedTask(plannedId)});
  };

  const handleBumpPlanned = (plannedId: string, deltaMin: number) => {
    setSnapshot({...dataLayer.bumpPlannedProgress(plannedId, deltaMin)});
  };

  const handleAddLibraryTask = (task: Omit<LibraryTask, 'id' | 'createdAt'>) => {
    setSnapshot({...dataLayer.addLibraryTask(task)});
  };

  const handleDeleteLibraryTask = (id: string) => {
    setSnapshot({...dataLayer.deleteLibraryTask(id)});
  };

  const handleAddTopic = (name: string) => {
    setSnapshot({...dataLayer.addTopic(name)});
  };

  // Research & English extended CRUD handlers
  const handleAddResearchTopic = (title: string, goal: string) => {
    setSnapshot({...dataLayer.addResearchTopic(title, goal)});
  };

  const handleUpdateResearchTopic = (
    id: string,
    patch: Partial<Pick<ResearchTopic, 'title' | 'goal' | 'archived'>>
  ) => {
    setSnapshot({...dataLayer.updateResearchTopic(id, patch)});
  };

  const handleAddReadingItem = (item: Omit<ReadingListItem, 'id' | 'createdAt'>) => {
    setSnapshot({...dataLayer.addReadingItem(item)});
  };

  const handleCycleReadingStatus = (id: string) => {
    setSnapshot({...dataLayer.cycleReadingStatus(id)});
  };

  const handleDeleteReadingItem = (id: string) => {
    setSnapshot({...dataLayer.deleteReadingItem(id)});
  };

  const handleAddResearchNote = (note: Omit<ResearchNote, 'id' | 'createdAt'>) => {
    setSnapshot({...dataLayer.addResearchNote(note)});
  };

  const handleDeleteResearchNote = (id: string) => {
    setSnapshot({...dataLayer.deleteResearchNote(id)});
  };

  const handleAddEnglishWord = (word: Omit<EnglishWord, 'id' | 'createdAt'>) => {
    setSnapshot({...dataLayer.addEnglishWord(word)});
  };

  const handleMarkWordReviewed = (id: string) => {
    setSnapshot({...dataLayer.markWordReviewed(id, todayISO)});
  };

  const handleDeleteEnglishWord = (id: string) => {
    setSnapshot({...dataLayer.deleteEnglishWord(id)});
  };

  const handleSaveReflection = (dateISO: string, mood: number, note: string) => {
    setSnapshot({...dataLayer.setMood(dateISO, mood, note)});
  };

  // Growth handlers
  const handleUpdateSleep = (bedTime: string, wakeTime: string) => {
    setSnapshot({...dataLayer.updateSleep(todayISO, bedTime, wakeTime)});
  };

  const handleSetWaterGlasses = (glasses: number) => {
    setSnapshot({...dataLayer.setWaterGlasses(todayISO, glasses)});
  };

  const handleToggleGrooming = (key: keyof GroomingChecklist) => {
    setSnapshot({...dataLayer.toggleGrooming(todayISO, key)});
  };

  const handleMarkHaircutToday = () => {
    setSnapshot({...dataLayer.markHaircutToday(todayISO)});
  };

  const handleSetWorkoutNote = (note: string) => {
    setSnapshot({...dataLayer.setWorkoutNote(todayISO, note)});
  };

  const handleAddWorkout = (entry: Omit<WorkoutEntry, 'id' | 'createdAt'>) => {
    setSnapshot({...dataLayer.addWorkout(entry)});
  };

  const handleDeleteWorkout = (id: string) => {
    setSnapshot({...dataLayer.deleteWorkout(id)});
  };

  const handleAddWeight = (date: string, kg: number) => {
    setSnapshot({...dataLayer.addWeight(date, kg)});
  };

  const handleLogUrge = (resisted: boolean, action: string) => {
    setSnapshot({...dataLayer.logUrge(todayISO, resisted, action)});
  };

  const handleAddCareerMilestone = (title: string, targetDate: string) => {
    setSnapshot({...dataLayer.addCareerMilestone(title, targetDate)});
  };

  const handleCycleMilestoneStatus = (id: string) => {
    setSnapshot({...dataLayer.cycleMilestoneStatus(id)});
  };

  const handleAddPortfolioItem = (item: Omit<PortfolioItem, 'id'>) => {
    setSnapshot({...dataLayer.addPortfolioItem(item)});
  };

  const handleAddApplication = (app: Omit<JobApplication, 'id'>) => {
    setSnapshot({...dataLayer.addApplication(app)});
  };

  const handleSaveJobSkillsText = (text: string) => {
    setSnapshot({...dataLayer.saveJobSkillsText(text)});
  };

  // Calendar handlers
  const handleAddEvent = (event: Omit<CalendarEvent, 'id'>) => {
    setSnapshot({...dataLayer.addEvent(event)});
  };

  const handleDeleteEvent = (id: string) => {
    setSnapshot({...dataLayer.deleteEvent(id)});
  };

  const handleExportJSON = () => {
    const json = dataLayer.exportJSON();
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yasinsync-backup-${todayISO}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Gate the app behind Google Sign-In ONLY when Firebase mode is enabled
  if (
    firebaseEnabled &&
    (authLoading || accessDenied || !authUser || !firebaseDataLayer.isAuthorizedUser(authUser))
  ) {
    return (
      <AuthGate
        loading={authLoading}
        user={authUser}
        unauthorized={accessDenied || Boolean(authUser && !firebaseDataLayer.isAuthorizedUser(authUser))}
        deniedEmail={deniedEmail}
        onClearDenied={() => {
          setAccessDenied(false);
          setDeniedEmail(null);
        }}
      />
    );
  }

  if (showDesignPreview) {
    return (
      <DesignSystemPreview
        showBackLabel
        onApprove={() => {
          setShowDesignPreview(false);
        }}
      />
    );
  }

  if (!settings.onboarded) {
    return (
      <OnboardingView
        defaultName={settings.name}
        defaultDailyLimit={settings.dailyLimitBDT}
        defaultCyberTarget={settings.cyberTargetMinutes}
        defaultLanguage={settings.language}
        onComplete={(vals) => {
          saveSettings({
            ...settings,
            ...vals,
            onboarded: true,
          });
        }}
      />
    );
  }

  const t = T[settings.language];
  const yesterdayISO = addDays(todayISO, -1);
  const tomorrowISO = addDays(todayISO, 1);
  const activePlanDate = planTargetDateISO ?? todayISO;
  const existingPlanForSheet = snapshot.plannedTasks.filter((p) => p.date === activePlanDate);
  const yesterdayPlanCount = snapshot.plannedTasks.filter((p) => p.date === yesterdayISO).length;

  return (
    <div className="min-h-screen flex flex-col" style={{backgroundColor: 'var(--bg)'}}>
      <header
        className="sticky top-0 z-30 border-b"
        style={{backgroundColor: 'var(--surface)', borderColor: 'var(--border)'}}
      >
        <div className="max-w-2xl mx-auto h-14 px-4 flex items-center justify-between">
          <span className="text-base font-semibold tracking-tight whitespace-nowrap" style={{color: 'var(--text)'}}>
            YasinSync
          </span>
          <button
            type="button"
            onClick={openSettingsSheet}
            aria-label={t.settings}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl transition-colors"
            style={{color: 'var(--text-muted)'}}
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 pt-4 pb-28">
        {showEveningResultBanner && activeTab === 'today' && (
          <button
            type="button"
            onClick={() => openDayResultSheet(todayISO)}
            className="w-full mb-3 rounded-xl border px-4 py-3 text-left flex items-center justify-between gap-2 transition-colors"
            style={{
              backgroundColor: 'var(--primary-soft)',
              borderColor: 'var(--primary)',
              color: 'var(--primary)',
            }}
          >
            <span className="text-xs font-semibold">
              {settings.language === 'bn'
                ? 'সন্ধ্যা হয়ে গেছে — আজকের ফলাফল দেখুন'
                : 'Evening check-in — see your day result'}
            </span>
            <span className="text-xs font-medium underline shrink-0">
              {settings.language === 'bn' ? 'খুলুন' : 'Open'}
            </span>
          </button>
        )}

        {activeTab === 'today' && (
          <TodayView
            todayISO={todayISO}
            settings={settings}
            day={snapshot.days[todayISO]}
            days={snapshot.days}
            expenses={snapshot.expenses}
            studySessions={snapshot.studySessions}
            plannedTasks={snapshot.plannedTasks}
            tasks={snapshot.tasks}
            onOpenMoney={() => handleSelectTab('money')}
            onOpenLearn={() => handleSelectTab('learn')}
            onOpenMorningPlan={() => openMorningPlanSheet(todayISO)}
            onOpenDayResult={() => openDayResultSheet(todayISO)}
            onTogglePlanned={handleTogglePlanned}
            onBumpPlanned={handleBumpPlanned}
            onToggleHabit={handleToggleHabit}
            onSetMood={handleSetMood}
            onToggleTask={handleToggleTask}
          />
        )}
        {activeTab === 'money' && (
          <MoneyView
            todayISO={todayISO}
            settings={settings}
            days={snapshot.days}
            expenses={snapshot.expenses}
            showExpenseReminder={showExpenseReminder}
            onSetDayBudget={handleSetDayBudget}
            onAddExpense={handleAddExpense}
            onDeleteExpense={handleDeleteExpense}
            onAddSavings={handleAddSavings}
          />
        )}
        {activeTab === 'learn' && (
          <LearnView
            todayISO={todayISO}
            settings={settings}
            studySessions={snapshot.studySessions}
            topics={snapshot.topics}
            researchTopics={snapshot.researchTopics}
            readingList={snapshot.readingList}
            researchNotes={snapshot.researchNotes}
            englishWords={snapshot.englishWords}
            onAddSession={handleAddSession}
            onAddTopic={handleAddTopic}
            onAddResearchTopic={handleAddResearchTopic}
            onUpdateResearchTopic={handleUpdateResearchTopic}
            onAddReadingItem={handleAddReadingItem}
            onCycleReadingStatus={handleCycleReadingStatus}
            onDeleteReadingItem={handleDeleteReadingItem}
            onAddResearchNote={handleAddResearchNote}
            onDeleteResearchNote={handleDeleteResearchNote}
            onAddEnglishWord={handleAddEnglishWord}
            onMarkWordReviewed={handleMarkWordReviewed}
            onDeleteEnglishWord={handleDeleteEnglishWord}
          />
        )}
        {activeTab === 'growth' && (
          <GrowthView
            todayISO={todayISO}
            settings={settings}
            day={snapshot.days[todayISO]}
            workouts={snapshot.workouts}
            weights={snapshot.weights}
            urges={snapshot.urges}
            careerMilestones={snapshot.careerMilestones}
            portfolio={snapshot.portfolio}
            applications={snapshot.applications}
            jobSkillsText={snapshot.jobSkillsText}
            onToggleHabit={handleToggleHabit}
            onSetMood={handleSetMood}
            onUpdateSleep={handleUpdateSleep}
            onSetWaterGlasses={handleSetWaterGlasses}
            onToggleGrooming={handleToggleGrooming}
            onMarkHaircutToday={handleMarkHaircutToday}
            onSetWorkoutNote={handleSetWorkoutNote}
            onAddWorkout={handleAddWorkout}
            onDeleteWorkout={handleDeleteWorkout}
            onAddWeight={handleAddWeight}
            onLogUrge={handleLogUrge}
            onAddCareerMilestone={handleAddCareerMilestone}
            onCycleMilestoneStatus={handleCycleMilestoneStatus}
            onAddPortfolioItem={handleAddPortfolioItem}
            onAddApplication={handleAddApplication}
            onSaveJobSkillsText={handleSaveJobSkillsText}
            registerSubSheetClose={registerSubSheetClose}
            onPushHistory={pushNavState}
          />
        )}
        {activeTab === 'calendar' && (
          <CalendarView
            todayISO={todayISO}
            settings={settings}
            days={snapshot.days}
            expenses={snapshot.expenses}
            studySessions={snapshot.studySessions}
            plannedTasks={snapshot.plannedTasks}
            events={snapshot.events}
            onAddEvent={handleAddEvent}
            onDeleteEvent={handleDeleteEvent}
            onOpenDayResult={(iso) => openDayResultSheet(iso)}
            registerSubSheetClose={registerSubSheetClose}
            onPushHistory={pushNavState}
          />
        )}
      </main>

      {undoItem && (
        <div
          className="fixed left-4 right-4 max-w-sm mx-auto bottom-20 z-50 rounded-xl px-4 py-3 flex items-center justify-between gap-3 border"
          style={{
            backgroundColor: 'var(--text)',
            color: 'var(--bg)',
            borderColor: 'var(--border)',
          }}
        >
          <span className="text-sm">{t.deleted}</span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="text-sm font-semibold underline min-h-[36px] px-1"
            style={{color: 'var(--primary-soft)'}}
          >
            {t.undo}
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={openQuickAddSheet}
        aria-label={t.quickAdd}
        className="ys-fab fixed right-4 bottom-20 z-40 w-14 h-14 rounded-2xl flex items-center justify-center"
      >
        <Plus className="w-6 h-6" strokeWidth={2.25} />
      </button>

      <BottomTabBar
        active={activeTab}
        onSelect={handleSelectTab}
        language={settings.language}
        visibleTabs={visibleTabs}
      />

      <MorningPlanSheet
        open={openMorningPlan}
        onClose={() => {
          setOpenMorningPlan(false);
          setPlanTargetDateISO(null);
        }}
        todayISO={todayISO}
        planDateISO={activePlanDate}
        language={settings.language}
        bnDigits={settings.banglaDigits}
        defaultDailyLimit={settings.dailyLimitBDT}
        todayBudget={snapshot.days[activePlanDate]?.budget ?? settings.dailyLimitBDT}
        libraryTasks={snapshot.libraryTasks}
        existingPlan={existingPlanForSheet}
        yesterdayPlanCount={yesterdayPlanCount}
        onCopyYesterdayPlan={handleCopyYesterdayPlan}
        onSavePlan={handleSaveMorningPlan}
        onAddLibraryTask={handleAddLibraryTask}
        onDeleteLibraryTask={handleDeleteLibraryTask}
      />

      <DayResultSheet
        open={openDayResult}
        onClose={() => {
          setOpenDayResult(false);
          setDayResultDateISO(null);
        }}
        dateISO={dayResultDateISO ?? todayISO}
        todayISO={todayISO}
        settings={settings}
        days={snapshot.days}
        expenses={snapshot.expenses}
        studySessions={snapshot.studySessions}
        plannedTasks={snapshot.plannedTasks}
        onSaveReflection={handleSaveReflection}
        onPlanTomorrow={() => openMorningPlanSheet(tomorrowISO)}
      />

      <QuickAddSheet
        open={openQuickAdd}
        onClose={() => setOpenQuickAdd(false)}
        language={settings.language}
        bnDigits={settings.banglaDigits}
        topics={snapshot.topics}
        onAddExpense={handleAddExpense}
        onAddStudy={handleAddStudyQuick}
        onAddTask={handleAddTask}
        onAddEnglishWord={handleAddEnglishWord}
      />

      <SettingsSheet
        open={openSettings}
        onClose={() => setOpenSettings(false)}
        settings={settings}
        onSaveSettings={saveSettings}
        onOpenDesignSystem={openDesignPreviewSheet}
        onExportJSON={handleExportJSON}
        onImportJSON={(raw) => setSnapshot({...dataLayer.importJSON(raw)})}
        onResetAllData={async () => {
          if (syncTimerRef.current) {
            window.clearTimeout(syncTimerRef.current);
            syncTimerRef.current = null;
          }
          if (firebaseEnabled && authorizedUser) {
            await firebaseDataLayer.deleteAllUserDataFromCloud(authorizedUser.uid);
          }
          dataLayer.clearAllLocalStorage();
          await clearAllLocalRecordings();
          await firebaseDataLayer.clearNonAuthIndexedDBs();
          window.location.reload();
        }}
        cloudMode={firebaseEnabled ? 'firebase' : 'local'}
        userEmail={authorizedUser?.email ?? null}
        userUid={authorizedUser?.uid ?? null}
        allowedUidConfigured={Boolean(firebaseDataLayer.getAllowedUid())}
        syncState={syncState}
        onSyncNow={handleSyncNow}
        onSignOut={() => {
          firebaseDataLayer.signOutUser().catch(() => {});
        }}
      />
    </div>
  );
}
