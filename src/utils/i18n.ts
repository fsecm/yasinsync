import type {ExpenseCategory, Language, PlanArea} from '../types';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function fmtNum(value: number | string, bnDigits: boolean): string {
  const s = String(value);
  return bnDigits ? s.replace(/\d/g, (d) => BN_DIGITS[Number(d)]) : s;
}

export function fmtBDT(amount: number, lang: Language, bnDigits: boolean): string {
  const rounded = Math.round(amount);
  const num = fmtNum(rounded, bnDigits);
  return lang === 'bn' ? `${num} টাকা` : `${num} BDT`;
}

export function toDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, delta: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + delta);
  return toDateISO(d);
}

export function greeting(lang: Language, name: string): string {
  const h = new Date().getHours();
  if (lang === 'bn') {
    if (h < 12) return `শুভ সকাল, ${name}`;
    if (h < 17) return `শুভ দুপুর, ${name}`;
    return `শুভ সন্ধ্যা, ${name}`;
  }
  if (h < 12) return `Good morning, ${name}`;
  if (h < 17) return `Good afternoon, ${name}`;
  return `Good evening, ${name}`;
}

const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_BN = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_BN = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];

export function fmtShortDate(iso: string, lang: Language, bnDigits: boolean): string {
  const d = parseISO(iso);
  const wd = lang === 'bn' ? WEEKDAYS_BN[d.getDay()] : WEEKDAYS_EN[d.getDay()];
  const mo = lang === 'bn' ? MONTHS_BN[d.getMonth()] : MONTHS_EN[d.getMonth()];
  return `${wd}, ${fmtNum(d.getDate(), bnDigits)} ${mo}`;
}

export function weekdayLabel(iso: string, lang: Language): string {
  const d = parseISO(iso);
  return lang === 'bn' ? WEEKDAYS_BN[d.getDay()] : WEEKDAYS_EN[d.getDay()];
}

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Food',
  'Transport',
  'Data/Recharge',
  'Study',
  'Other',
];

export const CATEGORY_LABELS_BN: Record<ExpenseCategory, string> = {
  Food: 'খাবার',
  Transport: 'যাতায়াত',
  'Data/Recharge': 'ডেটা/রিচার্জ',
  Study: 'পড়াশোনা',
  Other: 'অন্যান্য',
};

export const PLAN_AREAS: PlanArea[] = [
  'Cyber',
  'Research',
  'English',
  'Gym',
  'Study',
  'Career',
  'Personal',
];

export const AREA_LABELS_BN: Record<PlanArea, string> = {
  Cyber: 'সাইবার',
  Research: 'রিসার্চ',
  English: 'ইংরেজি',
  Gym: 'জিম',
  Study: 'পড়াশোনা',
  Career: 'ক্যারিয়ার',
  Personal: 'ব্যক্তিগত',
};

export const T = {
  en: {
    tabs: {
      today: 'Today',
      money: 'Money',
      learn: 'Learn',
      growth: 'Growth',
      calendar: 'Calendar',
    },
    planMyDay: 'Plan my day',
    editPlan: 'Edit plan',
    todaysPlan: "Today's plan",
    leftToday: 'Left today',
    overLimit: 'Over today’s limit by',
    cyberStudy: 'Cyber study',
    learnToday: 'Learn today',
    habits: 'Daily habits',
    mood: 'Mood today',
    topTasks: 'Top 3 tasks',
    streak: 'Streak',
    days: 'days',
    dayScore: 'Day result',
    quickAdd: 'Quick add',
    expense: 'Expense',
    study: 'Study',
    task: 'Task',
    settings: 'Settings',
    save: 'Save',
    undo: 'Undo',
    deleted: 'Expense removed',
    delete: 'Delete',
    week: 'Week',
    month: 'Month',
    totalSpent: 'Total spent',
    avgPerDay: 'Avg / day',
    daysUnder: 'Days under limit',
    categories: 'By category',
    savingsGoal: 'Savings goal',
    noteOptional: 'Note (optional)',
    noExpenses: 'No expenses logged today.',
    noTasks: 'No tasks for today yet.',
    gentle80: 'Getting close to today’s limit. Keep the rest light.',
    gentleOver: 'A little over today — no stress, tomorrow is a fresh reset.',
    gentleGood: 'Right on track with your daily budget.',
    graceMsg: 'Missed yesterday — one small step today keeps your streak alive.',
    habitNames: {
      gym: 'Gym / Walk',
      sleep: 'Good sleep',
      water: 'Water',
      reading: 'Reading',
    },
    moodLabels: ['Heavy', 'Low', 'Okay', 'Good', 'Clear'],
  },
  bn: {
    tabs: {
      today: 'আজ',
      money: 'টাকা',
      learn: 'শিখুন',
      growth: 'গ্রোথ',
      calendar: 'ক্যালেন্ডার',
    },
    planMyDay: 'দিনের পরিকল্পনা',
    editPlan: 'পরিকল্পনা বদল',
    todaysPlan: 'আজকের পরিকল্পনা',
    leftToday: 'আজ বাকি',
    overLimit: 'সীমার চেয়ে বেশি',
    cyberStudy: 'সাইবার স্টাডি',
    learnToday: 'আজকের শেখা',
    habits: 'দৈনিক অভ্যাস',
    mood: 'আজকের মন',
    topTasks: 'শীর্ষ ৩ কাজ',
    streak: 'স্ট্রিক',
    days: 'দিন',
    dayScore: 'দিনের ফলাফল',
    quickAdd: 'দ্রুত যোগ',
    expense: 'খরচ',
    study: 'স্টাডি',
    task: 'কাজ',
    settings: 'সেটিংস',
    save: 'সংরক্ষণ',
    undo: 'ফিরিয়ে আনুন',
    deleted: 'খরচ মুছে ফেলা হয়েছে',
    delete: 'মুছুন',
    week: 'সপ্তাহ',
    month: 'মাস',
    totalSpent: 'মোট খরচ',
    avgPerDay: 'গড় / দিন',
    daysUnder: 'সীমার মধ্যে দিন',
    categories: 'খাত অনুযায়ী',
    savingsGoal: 'সঞ্চয়ের লক্ষ্য',
    noteOptional: 'নোট (ঐচ্ছিক)',
    noExpenses: 'আজ কোনো খরচ লেখা হয়নি।',
    noTasks: 'আজ কোনো কাজ নেই।',
    gentle80: 'আজকের সীমার কাছাকাছি পৌঁছে গেছেন। বাকিটা হালকা রাখুন।',
    gentleOver: 'আজ সামান্য বেশি হয়েছে — চাপ নেবেন না, কাল নতুন করে শুরু।',
    gentleGood: 'আজকের বাজেটের মধ্যে সুন্দরভাবে আছেন।',
    graceMsg: 'গতকাল বাদ গেছে — আজ ছোট্ট এক ধাপ নিলেই স্ট্রিক অক্ষত থাকবে।',
    habitNames: {
      gym: 'জিম / হাঁটা',
      sleep: 'ভালো ঘুম',
      water: 'পানি',
      reading: 'বই পড়া',
    },
    moodLabels: ['কঠিন', 'কম', 'ঠিক আছে', 'ভালো', 'দারুণ'],
  },
};
