import { CATEGORY_META } from '../i18n';
import type { Language, LicenseCategory } from '../types';

interface Props {
  category: LicenseCategory;
  lang: Language;
  full?: boolean;
  className?: string;
}

export function CategoryBadge({ category, lang, full = false, className = '' }: Props) {
  const meta = CATEGORY_META[category];
  const text = full
    ? lang === 'hi'
      ? meta.labelHi
      : meta.labelEn
    : lang === 'hi'
      ? meta.shortHi
      : meta.shortEn;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${meta.bgSoftClass} ${meta.borderClass} ${meta.colorClass} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {text}
    </span>
  );
}
