import type { Language, LicenseCategory } from './types';

export const CATEGORY_META: Record<
  LicenseCategory,
  {
    labelEn: string;
    labelHi: string;
    shortEn: string;
    shortHi: string;
    colorClass: string;
    bgSoftClass: string;
    borderClass: string;
    dotClass: string;
    defaultFolder: string;
  }
> = {
  novex: {
    labelEn: 'Novex Communications',
    labelHi: 'Novex लाइसेंस',
    shortEn: 'Novex',
    shortHi: 'Novex',
    colorClass: 'text-amber-300',
    bgSoftClass: 'bg-amber-500/15',
    borderClass: 'border-amber-500/35',
    dotClass: 'bg-amber-400',
    defaultFolder: 'Novex_Music',
  },
  ppl: {
    labelEn: 'PPL India',
    labelHi: 'PPL लाइसेंस',
    shortEn: 'PPL',
    shortHi: 'PPL',
    colorClass: 'text-rose-300',
    bgSoftClass: 'bg-rose-500/15',
    borderClass: 'border-rose-500/35',
    dotClass: 'bg-sky-400',
    defaultFolder: 'PPL_Music',
  },
  verify: {
    labelEn: 'Both / Verify Portal',
    labelHi: 'Dono / Verify Karein',
    shortEn: 'Verify',
    shortHi: 'Verify',
    colorClass: 'text-purple-300',
    bgSoftClass: 'bg-purple-500/15',
    borderClass: 'border-purple-500/35',
    dotClass: 'bg-purple-400',
    defaultFolder: 'Both_Verify',
  },
  royalty_free: {
    labelEn: 'Royalty-Free / Safe',
    labelHi: 'Royalty-Free / Safe',
    shortEn: 'Royalty-Free',
    shortHi: 'Free / Safe',
    colorClass: 'text-emerald-300',
    bgSoftClass: 'bg-emerald-500/15',
    borderClass: 'border-emerald-500/35',
    dotClass: 'bg-emerald-400',
    defaultFolder: 'Royalty_Free',
  },
  unknown: {
    labelEn: 'Unknown / Manual Review',
    labelHi: 'Unknown / Check Karein',
    shortEn: 'Unknown',
    shortHi: 'Unknown',
    colorClass: 'text-[#E8C9D2]',
    bgSoftClass: 'bg-slate-500/15',
    borderClass: 'border-slate-500/35',
    dotClass: 'bg-slate-400',
    defaultFolder: 'Unknown_Review',
  },
};

export function t<T>(lang: Language, en: T, hi: T): T {
  return lang === 'hi' ? hi : en;
}
