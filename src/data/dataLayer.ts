import type {
  AppSettings,
  AppSnapshot,
  CalendarEvent,
  DailyHabits,
  EnglishWord,
  ExpenseEntry,
  GroomingChecklist,
  JobApplication,
  LibraryTask,
  PlannedTask,
  PortfolioItem,
  ReadingListItem,
  ResearchNote,
  ResearchTopic,
  StudySession,
  WorkoutEntry,
} from '../types';

/**
 * SINGLE DATA-ACCESS LAYER FOR YASINSYNC
 * -----------------------------------------------------------------
 * All screens read and mutate data through `dataLayer` only.
 * Starts completely empty — no demo, sample, or seed data is ever created.
 */

const STORAGE_KEY = 'yasinsync_clean_v4';
const LEGACY_KEYS = ['yasinsync_clean_v3', 'yasinsync_clean_v2', 'yasinsync_clean_v1'];

export function createDefaultSettings(): AppSettings {
  return {
    designApproved: true,
    onboarded: false,
    name: '',
    language: 'en',
    banglaDigits: false,
    theme: 'light',
    dailyLimitBDT: 0,
    weeklyLimitBDT: null,
    monthlyLimitBDT: null,
    rolloverEnabled: false,
    cyberTargetMinutes: 0,
    researchTargetMinutes: 0,
    englishTargetMinutes: 0,
    reminderMorning: '08:00',
    reminderEvening: '21:30',
    expenseReminderEnabled: true,
    expenseReminderTime: '21:00',
    quietStart: '23:30',
    quietEnd: '06:30',
    lastHaircutDate: undefined,
    sections: {
      money: true,
      learn: true,
      growth: true,
      calendar: true,
      savingsGoal: false,
    },
    savingsGoal: {
      enabled: false,
      name: '',
      target: 0,
      saved: 0,
    },
    updatedAt: new Date().toISOString(),
  };
}

export function createEmptySnapshot(): AppSnapshot {
  return {
    version: 4,
    exportedAt: new Date().toISOString(),
    settings: createDefaultSettings(),
    expenses: [],
    studySessions: [],
    tasks: [],
    libraryTasks: [],
    plannedTasks: [],
    days: {},
    topics: [],
    workouts: [],
    weights: [],
    urges: [],
    careerMilestones: [],
    portfolio: [],
    applications: [],
    events: [],
    jobSkillsText: '',
    researchTopics: [],
    readingList: [],
    researchNotes: [],
    englishWords: [],
  };
}

class LocalDataLayer {
  read(): AppSnapshot {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppSnapshot;
        if (parsed && parsed.settings && Array.isArray(parsed.expenses)) {
          return {
            ...createEmptySnapshot(),
            ...parsed,
            settings: {...createDefaultSettings(), ...parsed.settings},
            days: parsed.days ?? {},
            topics: Array.isArray(parsed.topics) ? parsed.topics : [],
            workouts: Array.isArray(parsed.workouts) ? parsed.workouts : [],
            weights: Array.isArray(parsed.weights) ? parsed.weights : [],
            urges: Array.isArray(parsed.urges) ? parsed.urges : [],
            careerMilestones: Array.isArray(parsed.careerMilestones) ? parsed.careerMilestones : [],
            portfolio: Array.isArray(parsed.portfolio) ? parsed.portfolio : [],
            applications: Array.isArray(parsed.applications) ? parsed.applications : [],
            events: Array.isArray(parsed.events) ? parsed.events : [],
            jobSkillsText: typeof parsed.jobSkillsText === 'string' ? parsed.jobSkillsText : '',
            researchTopics: Array.isArray(parsed.researchTopics) ? parsed.researchTopics : [],
            readingList: Array.isArray(parsed.readingList) ? parsed.readingList : [],
            researchNotes: Array.isArray(parsed.researchNotes) ? parsed.researchNotes : [],
            englishWords: Array.isArray(parsed.englishWords) ? parsed.englishWords : [],
          };
        }
      }
    } catch {
      // Ignore parse errors and return an empty snapshot
    }
    return createEmptySnapshot();
  }

  clearAllLocalStorage(): void {
    try {
      const toRemove: string[] = [STORAGE_KEY, ...LEGACY_KEYS];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('yasinsync')) {
          toRemove.push(key);
        }
      }
      new Set(toRemove).forEach((k) => localStorage.removeItem(k));
    } catch {
      // Ignore storage errors
    }
  }

  private write(snap: AppSnapshot): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
    } catch {
      // Ignore quota errors
    }
  }

  private ensureDay(snap: AppSnapshot, dateISO: string) {
    if (!snap.days[dateISO]) {
      snap.days[dateISO] = {
        date: dateISO,
        habits: {gym: false, sleep: false, water: false, reading: false},
        updatedAt: new Date().toISOString(),
      };
    }
    return snap.days[dateISO];
  }

  private syncDayMoney(snap: AppSnapshot, dateISO: string): void {
    const day = this.ensureDay(snap, dateISO);
    const budget = typeof day.budget === 'number' && day.budget > 0 ? day.budget : snap.settings.dailyLimitBDT;
    const spent = snap.expenses.filter((e) => e.date === dateISO).reduce((sum, e) => sum + e.amount, 0);
    day.budget = budget;
    day.spent = spent;
    day.remaining = budget - spent;
    day.updatedAt = new Date().toISOString();
  }

  saveSettings(settings: AppSettings): AppSnapshot {
    const snap = this.read();
    snap.settings = {...settings, updatedAt: new Date().toISOString()};
    this.write(snap);
    return snap;
  }

  setDayBudget(dateISO: string, amount: number): AppSnapshot {
    const snap = this.read();
    const day = this.ensureDay(snap, dateISO);
    day.budget = Math.max(0, Math.round(amount));
    this.syncDayMoney(snap, dateISO);
    this.write(snap);
    return snap;
  }

  addExpense(entry: Omit<ExpenseEntry, 'id' | 'createdAt'>): {snapshot: AppSnapshot; created: ExpenseEntry} {
    const snap = this.read();
    const created: ExpenseEntry = {...entry, id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, createdAt: new Date().toISOString()};
    snap.expenses.unshift(created);
    this.syncDayMoney(snap, entry.date);
    this.write(snap);
    return {snapshot: snap, created};
  }

  restoreExpense(entry: ExpenseEntry): AppSnapshot {
    const snap = this.read();
    if (!snap.expenses.some((e) => e.id === entry.id)) {
      snap.expenses.unshift(entry);
      this.syncDayMoney(snap, entry.date);
      this.write(snap);
    }
    return snap;
  }

  deleteExpense(expenseId: string): {snapshot: AppSnapshot; removed?: ExpenseEntry} {
    const snap = this.read();
    const removed = snap.expenses.find((e) => e.id === expenseId);
    snap.expenses = snap.expenses.filter((e) => e.id !== expenseId);
    if (removed) this.syncDayMoney(snap, removed.date);
    this.write(snap);
    return {snapshot: snap, removed};
  }

  addStudySession(entry: Omit<StudySession, 'id' | 'createdAt'>): AppSnapshot {
    const snap = this.read();
    snap.studySessions.unshift({...entry, id: `std-${Date.now()}`, createdAt: new Date().toISOString()});
    const match = snap.plannedTasks.find((p) => p.date === entry.date && p.area === entry.area && p.unit === 'min' && !p.completed);
    if (match) {
      match.progress += entry.minutes;
      if (match.progress >= match.target) match.completed = true;
    }
    this.write(snap);
    return snap;
  }

  addTask(date: string, title: string, isTop = true): AppSnapshot {
    const snap = this.read();
    snap.tasks.unshift({id: `task-${Date.now()}`, date, title, completed: false, isTop, createdAt: new Date().toISOString()});
    this.write(snap);
    return snap;
  }

  toggleTask(taskId: string): AppSnapshot {
    const snap = this.read();
    const task = snap.tasks.find((t) => t.id === taskId);
    if (task) task.completed = !task.completed;
    this.write(snap);
    return snap;
  }

  toggleHabit(dateISO: string, key: keyof DailyHabits): AppSnapshot {
    const snap = this.read();
    const day = this.ensureDay(snap, dateISO);
    day.habits = {...day.habits, [key]: !day.habits[key]};
    day.updatedAt = new Date().toISOString();
    this.write(snap);
    return snap;
  }

  setMood(dateISO: string, mood: number, note?: string): AppSnapshot {
    const snap = this.read();
    const day = this.ensureDay(snap, dateISO);
    day.mood = mood;
    if (note !== undefined) day.note = note;
    day.updatedAt = new Date().toISOString();
    this.write(snap);
    return snap;
  }

  updateSleep(dateISO: string, bedTime: string, wakeTime: string): AppSnapshot {
    const snap = this.read();
    const day = this.ensureDay(snap, dateISO);
    day.bedTime = bedTime;
    day.wakeTime = wakeTime;
    day.habits = {...day.habits, sleep: true};
    day.updatedAt = new Date().toISOString();
    this.write(snap);
    return snap;
  }

  setWaterGlasses(dateISO: string, glasses: number): AppSnapshot {
    const snap = this.read();
    const day = this.ensureDay(snap, dateISO);
    day.waterGlasses = Math.max(0, Math.min(20, glasses));
    day.habits = {...day.habits, water: day.waterGlasses >= 8};
    day.updatedAt = new Date().toISOString();
    this.write(snap);
    return snap;
  }

  toggleGrooming(dateISO: string, key: keyof GroomingChecklist): AppSnapshot {
    const snap = this.read();
    const day = this.ensureDay(snap, dateISO);
    const cur = day.grooming ?? {shower: false, skincare: false, cleanClothes: false};
    day.grooming = {...cur, [key]: !cur[key]};
    day.updatedAt = new Date().toISOString();
    this.write(snap);
    return snap;
  }

  markHaircutToday(dateISO: string): AppSnapshot {
    const snap = this.read();
    snap.settings.lastHaircutDate = dateISO;
    this.write(snap);
    return snap;
  }

  setWorkoutNote(dateISO: string, note: string): AppSnapshot {
    const snap = this.read();
    const day = this.ensureDay(snap, dateISO);
    day.workoutNote = note;
    day.updatedAt = new Date().toISOString();
    this.write(snap);
    return snap;
  }

  addWorkout(entry: Omit<WorkoutEntry, 'id' | 'createdAt'>): AppSnapshot {
    const snap = this.read();
    snap.workouts.unshift({...entry, id: `wk-${Date.now()}`, createdAt: new Date().toISOString()});
    const day = this.ensureDay(snap, entry.date);
    day.habits = {...day.habits, gym: true};
    this.write(snap);
    return snap;
  }

  deleteWorkout(id: string): AppSnapshot {
    const snap = this.read();
    snap.workouts = snap.workouts.filter((w) => w.id !== id);
    this.write(snap);
    return snap;
  }

  addWeight(date: string, kg: number): AppSnapshot {
    const snap = this.read();
    snap.weights = snap.weights.filter((w) => w.date !== date);
    snap.weights.push({id: `wt-${Date.now()}`, date, kg: Number(kg.toFixed(1))});
    snap.weights.sort((a, b) => a.date.localeCompare(b.date));
    this.write(snap);
    return snap;
  }

  logUrge(date: string, resisted: boolean, action: string): AppSnapshot {
    const snap = this.read();
    snap.urges.unshift({id: `urg-${Date.now()}`, date, resisted, action, createdAt: new Date().toISOString()});
    this.write(snap);
    return snap;
  }

  addCareerMilestone(title: string, targetDate: string): AppSnapshot {
    const snap = this.read();
    snap.careerMilestones.push({id: `cm-${Date.now()}`, title, targetDate, status: 'not_started'});
    this.write(snap);
    return snap;
  }

  cycleMilestoneStatus(id: string): AppSnapshot {
    const snap = this.read();
    const m = snap.careerMilestones.find((x) => x.id === id);
    if (m) {
      m.status = m.status === 'not_started' ? 'in_progress' : m.status === 'in_progress' ? 'done' : 'not_started';
    }
    this.write(snap);
    return snap;
  }

  addPortfolioItem(item: Omit<PortfolioItem, 'id'>): AppSnapshot {
    const snap = this.read();
    snap.portfolio.unshift({...item, id: `pf-${Date.now()}`});
    this.write(snap);
    return snap;
  }

  addApplication(app: Omit<JobApplication, 'id'>): AppSnapshot {
    const snap = this.read();
    snap.applications.unshift({...app, id: `app-${Date.now()}`});
    this.write(snap);
    return snap;
  }

  saveJobSkillsText(text: string): AppSnapshot {
    const snap = this.read();
    snap.jobSkillsText = text;
    this.write(snap);
    return snap;
  }

  addEvent(event: Omit<CalendarEvent, 'id'>): AppSnapshot {
    const snap = this.read();
    snap.events.push({...event, id: `ev-${Date.now()}`});
    snap.events.sort((a, b) => a.date.localeCompare(b.date));
    this.write(snap);
    return snap;
  }

  deleteEvent(id: string): AppSnapshot {
    const snap = this.read();
    snap.events = snap.events.filter((e) => e.id !== id);
    this.write(snap);
    return snap;
  }

  updateSavingsSaved(amount: number): AppSnapshot {
    const snap = this.read();
    snap.settings.savingsGoal = {...snap.settings.savingsGoal, saved: Math.max(0, amount)};
    this.write(snap);
    return snap;
  }

  addLibraryTask(task: Omit<LibraryTask, 'id' | 'createdAt'>): AppSnapshot {
    const snap = this.read();
    snap.libraryTasks.push({...task, id: `lib-${Date.now()}`, createdAt: new Date().toISOString()});
    this.write(snap);
    return snap;
  }

  deleteLibraryTask(id: string): AppSnapshot {
    const snap = this.read();
    snap.libraryTasks = snap.libraryTasks.filter((l) => l.id !== id);
    this.write(snap);
    return snap;
  }

  saveMorningPlan(dateISO: string, items: PlannedTask[]): AppSnapshot {
    const snap = this.read();
    snap.plannedTasks = [...snap.plannedTasks.filter((p) => p.date !== dateISO), ...items];
    const day = this.ensureDay(snap, dateISO);
    day.planSaved = true;
    day.updatedAt = new Date().toISOString();
    this.write(snap);
    return snap;
  }

  togglePlannedTask(plannedId: string): AppSnapshot {
    const snap = this.read();
    const p = snap.plannedTasks.find((x) => x.id === plannedId);
    if (p) {
      p.completed = !p.completed;
      if (p.completed && p.progress < p.target) p.progress = p.target;
      if (!p.completed && p.unit === 'done') p.progress = 0;
    }
    this.write(snap);
    return snap;
  }

  bumpPlannedProgress(plannedId: string, deltaMin: number): AppSnapshot {
    const snap = this.read();
    const p = snap.plannedTasks.find((x) => x.id === plannedId);
    if (p && p.unit === 'min') {
      p.progress = Math.max(0, p.progress + deltaMin);
      p.completed = p.progress >= p.target;
    }
    this.write(snap);
    return snap;
  }

  addTopic(name: string): AppSnapshot {
    const snap = this.read();
    const clean = name.trim();
    if (clean && !snap.topics.includes(clean)) {
      snap.topics.push(clean);
      this.write(snap);
    }
    return snap;
  }

  // Research CRUD (topics, reading list, notes)
  addResearchTopic(title: string, goal: string): AppSnapshot {
    const snap = this.read();
    snap.researchTopics.unshift({
      id: `rt-${Date.now()}`,
      title: title.trim(),
      goal: goal.trim(),
      archived: false,
      createdAt: new Date().toISOString(),
    });
    this.write(snap);
    return snap;
  }

  updateResearchTopic(id: string, patch: Partial<Pick<ResearchTopic, 'title' | 'goal' | 'archived'>>): AppSnapshot {
    const snap = this.read();
    const t = snap.researchTopics.find((x) => x.id === id);
    if (t) Object.assign(t, patch);
    this.write(snap);
    return snap;
  }

  addReadingItem(item: Omit<ReadingListItem, 'id' | 'createdAt'>): AppSnapshot {
    const snap = this.read();
    snap.readingList.unshift({...item, id: `rl-${Date.now()}`, createdAt: new Date().toISOString()});
    this.write(snap);
    return snap;
  }

  cycleReadingStatus(id: string): AppSnapshot {
    const snap = this.read();
    const r = snap.readingList.find((x) => x.id === id);
    if (r) {
      r.status = r.status === 'To read' ? 'Reading' : r.status === 'Reading' ? 'Done' : 'To read';
    }
    this.write(snap);
    return snap;
  }

  deleteReadingItem(id: string): AppSnapshot {
    const snap = this.read();
    snap.readingList = snap.readingList.filter((x) => x.id !== id);
    this.write(snap);
    return snap;
  }

  addResearchNote(note: Omit<ResearchNote, 'id' | 'createdAt'>): AppSnapshot {
    const snap = this.read();
    snap.researchNotes.unshift({...note, id: `rn-${Date.now()}`, createdAt: new Date().toISOString()});
    this.write(snap);
    return snap;
  }

  deleteResearchNote(id: string): AppSnapshot {
    const snap = this.read();
    snap.researchNotes = snap.researchNotes.filter((x) => x.id !== id);
    this.write(snap);
    return snap;
  }

  // English vocabulary CRUD
  addEnglishWord(word: Omit<EnglishWord, 'id' | 'createdAt'>): AppSnapshot {
    const snap = this.read();
    snap.englishWords.unshift({...word, id: `ew-${Date.now()}`, createdAt: new Date().toISOString()});
    this.write(snap);
    return snap;
  }

  markWordReviewed(id: string, dateISO: string): AppSnapshot {
    const snap = this.read();
    const w = snap.englishWords.find((x) => x.id === id);
    if (w) w.lastReviewed = dateISO;
    this.write(snap);
    return snap;
  }

  deleteEnglishWord(id: string): AppSnapshot {
    const snap = this.read();
    snap.englishWords = snap.englishWords.filter((x) => x.id !== id);
    this.write(snap);
    return snap;
  }

  copyYesterdayPlan(todayISO: string, yesterdayISO: string): AppSnapshot {
    const snap = this.read();
    const yPlans = snap.plannedTasks.filter((p) => p.date === yesterdayISO);
    if (yPlans.length === 0) return snap;
    const copied: PlannedTask[] = yPlans.map((p) => ({
      ...p,
      id: `pl-${p.libraryTaskId ?? p.id}-${todayISO}-${Math.random().toString(36).slice(2, 5)}`,
      date: todayISO,
      progress: 0,
      completed: false,
    }));
    snap.plannedTasks = [...snap.plannedTasks.filter((p) => p.date !== todayISO), ...copied];
    const day = this.ensureDay(snap, todayISO);
    day.planSaved = true;
    day.updatedAt = new Date().toISOString();
    this.write(snap);
    return snap;
  }

  exportJSON(): string {
    const snap = this.read();
    snap.exportedAt = new Date().toISOString();
    return JSON.stringify(snap, null, 2);
  }

  importJSON(raw: string): AppSnapshot {
    const parsed = JSON.parse(raw) as AppSnapshot;
    if (!parsed || !parsed.settings || !Array.isArray(parsed.expenses)) {
      throw new Error('Invalid backup JSON');
    }
    this.write(parsed);
    return parsed;
  }

  replaceSnapshot(next: AppSnapshot): AppSnapshot {
    this.write(next);
    return next;
  }

  resetToEmpty(): AppSnapshot {
    this.clearAllLocalStorage();
    return createEmptySnapshot();
  }
}

export const dataLayer = new LocalDataLayer();
