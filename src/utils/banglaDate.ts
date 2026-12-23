import type {Language} from '../types';
import {fmtNum} from './i18n';

export const BANGLA_MONTHS_BN = [
  'বৈশাখ', 'জ্যৈষ্ঠ', 'আষাঢ়', 'শ্রাবণ', 'ভাদ্র', 'আশ্বিন',
  'কার্তিক', 'অগ্রহায়ণ', 'পৌষ', 'মাঘ', 'ফাল্গুন', 'চৈত্র',
];

export const BANGLA_MONTHS_EN = [
  'Boishakh', 'Jyoishtho', 'Asharh', 'Shrabon', 'Bhadro', 'Ashwin',
  'Kartik', 'Ogrohayon', 'Poush', 'Magh', 'Falgun', 'Chaitra',
];

export const GREGORIAN_MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const GREGORIAN_MONTHS_BN = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
];

export const WEEKDAYS_SUN_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAYS_SUN_BN = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];

function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

/**
 * Revised Bangla Calendar (Bangladesh standard: Boishakh 1 = April 14).
 */
export function getBanglaDate(date: Date): {
  day: number;
  monthIndex: number;
  year: number;
  monthBn: string;
  monthEn: string;
} {
  const gYear = date.getFullYear();
  const startThisYear = new Date(gYear, 3, 14);
  const d = new Date(gYear, date.getMonth(), date.getDate());

  const refDate = d >= startThisYear ? startThisYear : new Date(gYear - 1, 3, 14);
  const bnYear = d >= startThisYear ? gYear - 593 : gYear - 594;
  const diffDays = Math.floor((d.getTime() - refDate.getTime()) / 86400000);
  const lengths = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, isLeap(refDate.getFullYear() + 1) ? 30 : 29, 30];

  let rem = diffDays;
  let m = 0;
  while (m < 11 && rem >= lengths[m]) {
    rem -= lengths[m];
    m++;
  }
  return {
    day: rem + 1,
    monthIndex: m,
    year: bnYear,
    monthBn: BANGLA_MONTHS_BN[m],
    monthEn: BANGLA_MONTHS_EN[m],
  };
}

export function formatBanglaRange(year: number, month: number, lang: Language, bnDigits: boolean): string {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const a = getBanglaDate(new Date(year, month, 1));
  const b = getBanglaDate(new Date(year, month, daysInMonth));
  const mA = lang === 'bn' ? a.monthBn : a.monthEn;
  const mB = lang === 'bn' ? b.monthBn : b.monthEn;
  const yr = fmtNum(b.year, bnDigits || lang === 'bn');
  return mA === mB ? `${mA} ${yr}` : `${mA} – ${mB} ${yr}`;
}
