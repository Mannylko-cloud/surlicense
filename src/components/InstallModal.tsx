import { Download, Laptop, Share, Smartphone, X } from 'lucide-react';
import type { Language } from '../types';
import { t } from '../i18n';

interface Props {
  open: boolean;
  onClose: () => void;
  lang: Language;
  canPromptInstall: boolean;
  onPromptInstall: () => void;
}

export function InstallModal({
  open,
  onClose,
  lang,
  canPromptInstall,
  onPromptInstall,
}: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="glass-card relative w-full max-w-lg overflow-hidden rounded-2xl p-6">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#D4A5B0] transition hover:bg-[#6B1F2A] hover:text-white"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/30">
            <Download className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">
              {t(lang, 'Install SurLicense App', 'SurLicense App Install Karein')}
            </h2>
            <p className="text-xs text-[#D4A5B0]">
              {t(
                lang,
                'Works offline on both Laptop & Mobile as a PWA',
                'Laptop aur Mobile dono par bina Play Store ke install karein â€” offline bhi chalega'
              )}
            </p>
          </div>
        </div>

        {canPromptInstall && (
          <button
            onClick={() => {
              onPromptInstall();
              onClose();
            }}
            className="mb-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-amber-500/25 transition hover:brightness-110"
          >
            <Download className="h-4 w-4" />
            {t(lang, 'Install Now (1-Click)', 'Abhi Install Karein (1-Click)')}
          </button>
        )}

        <div className="space-y-3 text-sm text-[#E8C9D2]">
          <div className="rounded-xl border border-[#8B3A4A]/60 bg-[#5C1A2E]/60 p-3.5">
            <div className="mb-1.5 flex items-center gap-2 font-semibold text-amber-300">
              <Smartphone className="h-4 w-4" />
              {t(lang, 'Android (Chrome / Edge)', 'Android Mobile (Chrome / Edge)')}
            </div>
            <p className="text-xs leading-relaxed text-[#E8C9D2]">
              {t(
                lang,
                'Tap the 3-dot menu (â‹®) in the top-right corner â†’ tap "Install app" or "Add to Home screen" â†’ Confirm.',
                'Browser ke upar right side 3 dots (â‹®) dabayein â†’ ’[œİ[\ˆXHYÈÛYHØÜ™Y[ˆˆÚ[™Z[ˆ8¡¤ˆ[œİ[\ˆÛXÚÈØ\™Z[‹‰Âˆ
_BˆÜ‚ˆÙ]‚‚ˆ]ˆÛ\ÜÓ˜[YOHœ›İ[™Y^›Ü™\ˆ›Ü™\‹VÈÎŒĞMWKÍŒ™ËVÈÍPÌPL‘WKÍŒLËH‚ˆ]ˆÛ\ÜÓ˜[YOH›X‹LKH›^][\ËXÙ[\ˆØ\Lˆ›Û\Ù[ZX›Û^\›ÜÙKLÌ‚ˆÚ\™HÛ\ÜÓ˜[YOHšMËMˆÏ‚ˆİ
[™Ë	ÚTÛ™HÈTY
ØY˜\šJIË	ÚTÛ™HÈTY
ØY˜\šZIÊ_BˆÙ]‚ˆÛ\ÜÓ˜[YOH^^ÈXY[™Ë\™[^Y^VÈÑNÎQ—H‚ˆİ
ˆ[™Ëˆ	ÓÜ[ˆ[ˆØY˜\šH8¡¤ˆ\HÚ\™HXÛÛˆ
8¡¤JH8¡¤ˆØÜ›ÛİÛˆ[™\YÈÛYHØÜ™Y[ˆˆ8¡¤ˆ\Y‹‰Ëˆ	ÔØY˜\šHYHÚÛZ[ˆ8¡¤ˆ™YXÚHÚ\™HXÛÛˆ
8¡¤JHX˜^YZ[ˆ8¡¤ˆYÈÛYHØÜ™Y[ˆˆÚ[™Z[ˆ8¡¤ˆYˆX˜^YZ[‹‰Âˆ
_BˆÜ‚ˆÙ]‚‚ˆ]ˆÛ\ÜÓ˜[YOHœ›İ[™Y^›Ü™\ˆ›Ü™\‹VÈÎŒĞMWKÍŒ™ËVÈÍPÌPL‘WKÍŒLËH‚ˆ]ˆÛ\ÜÓ˜[YOH›X‹LKH›^][\ËXÙ[\ˆØ\Lˆ›Û\Ù[ZX›Û^Y[Y\˜[LÌ‚ˆ\ÜÛ\ÜÓ˜[YOHšMËMˆÏ‚ˆİ
[™Ë	Ó\ÜÈ\ÚİÜ
Ú[™İÜÈÈXXÊIË	Ó\ÜÈÛÛ\]\ˆ
Ú›ÛYHÈYÙJIÊ_BˆÙ]‚ˆÛ\ÜÓ˜[YOH^^ÈXY[™Ë\™[^Y^VÈÑNÎQ—H‚ˆİ
ˆ[™Ëˆ	Ò[ˆÚ›ÛYHÜˆYÙHY™\ÜÈ˜\ˆ
šYÚÚYJKÛXÚÈHÛX[[œİ[\XÛÛˆ
8¢¥JH8¡¤ˆÛXÚÈ’[œİ[‹ˆİ\“XÙ[œÙHÜ[œÈ\È]ÈİÛˆ\ÚİÜÚ[™İÈIËˆ	ĞÚ›ÛYHXHYÙHÙHT“˜\ˆÙHšYÚÚYHÚİH[œİ[XÛÛˆ
8¢¥JHZÚYØH8¡¤ˆ\Ü\ˆÛXÚÈØ\šÙH’[œİ[ˆX˜^YZ[‹ˆ\ÜYH[YÈ\ÚH\˜ZÚ[YØHIÂˆ
_BˆÜ‚ˆÙ]‚ˆÙ]‚‚ˆ]Û‚ˆÛÛXÚÏ^ÛÛÛÜÙ_BˆÛ\ÜÓ˜[YOH›]MHËY[›İ[™Y^›Ü™\ˆ›Ü™\‹VÈÎŒĞMWH™ËVÈÍŒQŒWKÎKL‹H^\ÛH›Û[YY][H^VÈÑQM‘PWH˜[œÚ][Ûˆİ™\˜™ËVÈÍĞŒ‘Ğ—H‚ˆ‚ˆİ
[™Ë	ÑÛİ]	Ë	ÕYZÈZIÊ_BˆØ]Û‚ˆÙ]‚ˆÙ]‚ˆ
NÂŸB