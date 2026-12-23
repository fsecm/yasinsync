export type Language = 'en' | 'bn';
export type ThemePreference = 'light' | 'dark' | 'system';
export type TabId = 'today' | 'money' | 'learn' | 'growth' | 'calendar';

export type LearnArea = 'Cyber' | 'Research' | 'English';
export type PlanArea = 'Cyber' | 'Research' | 'English' | 'Gym' | 'Study' | 'Career' | 'Personal';
export type RepeatRule = 'none' | 'daily' | 'weekdays';

export type ExpenseCategory = 'Food' | 'Transport' | 'Data/Recharge' | 'Study' | 'Other';

export interface ExpenseEntry {
  id: string;
  date: string; // yyyy-mm-dd
  amount: number; // BDT
  category: ExpenseCategory;
  note?: string;
  createdAt: string;
}

export interface StudySession {
  id: string;
  date: string; // yyyy-mm-dd
  area: LearnArea;
  minutes: number;
  topic: string;
  platform?: string;
  note?: string;
  activityType?: string;
  fluency?: number; // 1-5 rating for English speaking
  confidence?: number; // 1-5 rating for English speaking
  clarity?: number; // 1-5 rating for English speaking
  hardNote?: string; // "what was hard today"
  createdAt: string;
}

export interface ScoreWeights {
  plannedTasks: number;
  cyber: number;
  research: number;
  english: number;
  gym: number;
  spending: number;
  sleep: number;
}

export type ResearchActivityType =
  | 'Reading paper'
  | 'Reading article'
  | 'Experiment/Lab'
  | 'Note-taking'
  | 'Writing';

export interface ResearchTopic {
  id: string;
  title: string;
  goal: string;
  archived: boolean;
  createdAt: string;
}

export interface ReadingListItem {
  id: string;
  title: string;
  url?: string;
  type: 'Paper' | 'Article' | 'Book' | 'Report';
  status: 'To read' | 'Reading' | 'Done';
  keyNotes?: string;
  createdAt: string;
}

export interface ResearchNote {
  id: string;
  title: string;
  content: string;
  tags: string[];
  createdAt: string;
}

export type EnglishActivityType =
  | 'Speaking aloud'
  | 'Shadowing'
  | 'Recording myself'
  | 'Conversation with a friend'
  | 'Listening practice'
  | 'Vocabulary'
  | 'Writing a short paragraph';

export interface EnglishWord {
  id: string;
  word: string;
  meaning: string;
  example: string;
  lastReviewed?: string;
  createdAt: string;
}

export interface LibraryTask {
  id: string;
  name: string;
  area: PlanArea;
  defaultTarget: number;
  unit: 'min' | 'done';
  repeat: RepeatRule;
  createdAt: string;
}

export interface PlannedTask {
  id: string;
  libraryTaskId?: string;
  date: string; // yyyy-mm-dd
  name: string;
  area: PlanArea;
  target: number;
  unit: 'min' | 'done';
  progress: number;
  completed: boolean;
}

export interface TaskItem {
  id: string;
  date: string; // yyyy-mm-dd
  title: string;
  completed: boolean;
  isTop: boolean;
  createdAt: string;
}

export interface DailyHabits {
  gym: boolean;
  sleep: boolean;
  water: boolean;
  reading: boolean;
}

export interface GroomingChecklist {
  shower: boolean;
  skincare: boolean;
  cleanClothes: boolean;
}

export interface DayLog {
  date: string; // yyyy-mm-dd
  habits: DailyHabits;
  mood?: number; // 1-5
  note?: string;
  planSaved?: boolean;
  budget?: number;
  spent?: number;
  remaining?: number;
  bedTime?: string; // HH:mm
  wakeTime?: string; // HH:mm
  waterGlasses?: number;
  grooming?: GroomingChecklist;
  workoutNote?: string;
  updatedAt: string;
}

export interface WorkoutEntry {
  id: string;
  date: string; // yyyy-mm-dd
  exercise: string;
  sets: number;
  reps: number;
  weightKg: number;
  createdAt: string;
}

export interface WeightEntry {
  id: string;
  date: string; // yyyy-mm-dd
  kg: number;
}

export interface UrgeLogEntry {
  id: string;
  date: string; // yyyy-mm-dd
  resisted: boolean;
  action: string;
  createdAt: string;
}

export type MilestoneStatus = 'not_started' | 'in_progress' | 'done';

export interface CareerMilestone {
  id: string;
  title: string;
  targetDate: string; // yyyy-mm-dd
  status: MilestoneStatus;
}

export interface PortfolioItem {
  id: string;
  title: string;
  type: 'GitHub' | 'Writeup' | 'Certificate';
  url: string;
}

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  date: string; // yyyy-mm-dd
  status: 'Applied' | 'Interview' | 'Offer' | 'Closed';
  followUp?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // yyyy-mm-dd
  type: 'holiday' | 'exam' | 'event';
  note?: string;
}

export interface SavingsGoal {
  enabled: boolean;
  name: string;
  target: number;
  saved: number;
}

export interface SectionToggles {
  money: boolean;
  learn: boolean;
  growth: boolean;
  calendar: boolean;
  savingsGoal: boolean;
}

export interface AppSettings {
  designApproved: boolean;
  onboarded: boolean;
  name: string;
  language: Language;
  banglaDigits: boolean;
  theme: ThemePreference;
  dailyLimitBDT: number;
  weeklyLimitBDT: number | null;
  monthlyLimitBDT: number | null;
  rolloverEnabled: boolean;
  cyberTargetMinutes: number;
  researchTargetMinutes: number;
  englishTargetMinutes: number;
  weeklyResearchGoalMinutes?: number;
  scoreWeights?: ScoreWeights;
  reminderMorning: string;
  reminderEvening: string;
  expenseReminderEnabled: boolean;
  expenseReminderTime: string;
  quietStart: string;
  quietEnd: string;
  lastHaircutDate?: string; // yyyy-mm-dd
  sections: SectionToggles;
  savingsGoal: SavingsGoal;
  updatedAt: string;
}

export interface AppSnapshot {
  version: number;
  exportedAt: string;
  settings: AppSettings;
  expenses: ExpenseEntry[];
  studySessions: StudySession[];
  tasks: TaskItem[];
  libraryTasks: LibraryTask[];
  plannedTasks: PlannedTask[];
  days: Record<string, DayLog>;
  topics: string[];
  workouts: WorkoutEntry[];
  weights: WeightEntry[];
  urges: UrgeLogEntry[];
  careerMilestones: CareerMilestone[];
  portfolio: PortfolioItem[];
  applications: JobApplication[];
  events: CalendarEvent[];
  jobSkillsText: string;
  researchTopics: ResearchTopic[];
  readingList: ReadingListItem[];
  researchNotes: ResearchNote[];
  englishWords: EnglishWord[];
}

export interface ScoreComponent {
  key: keyof ScoreWeights;
  labelEn: string;
  labelBn: string;
  active: boolean;
  weight: number; // redistributed % when active
  ratio: number; // 0..1
  actualText: string;
  targetText: string;
}

export interface DayScoreBreakdown {
  habitsDone: number;
  habitsTotal: number;
  habitsPts: number;
  studyMinutes: number;
  studyTarget: number;
  studyPts: number;
  spent: number;
  effectiveLimit: number;
  spendingPts: number;
  planDone: number;
  planTotal: number;
  total: number;
  labelEn: 'Excellent' | 'Good' | 'Okay' | 'Rough day';
  labelBn: string;
  feedbackEn: string;
  feedbackBn: string;
  wentWellEn: string;
  wentWellBn: string;
  improveEn: string;
  improveBn: string;
  components: ScoreComponent[];
}

export interface StreakResult {
  current: number;
  best: number;
  status: 'active' | 'grace' | 'reset';
}
