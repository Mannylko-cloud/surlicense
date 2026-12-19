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
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-500/30">
            <Download className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">
              {t(lang, 'Install SurLicense App', 'SurLicense App Install Karein')}
            </h2>
            <p className="text-xs text-slate-400">
              {t(
                lang,
                'Works offline on both Laptop & Mobile as a PWA',
                'Laptop aur Mobile dono par bina Play Store ke install karein — offline bhi chalega'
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
            className="mb-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-sky-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110"
          >
            <Download className="h-4 w-4" />
            {t(lang, 'Install Now (1-Click)', 'Abhi Install Karein (1-Click)')}
          </button>
        )}

        <div className="space-y-3 text-sm text-slate-300">
          <div className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3.5">
            <div className="mb-1.5 flex items-center gap-2 font-semibold text-amber-300">
              <Smartphone className="h-4 w-4" />
              {t(lang, 'Android (Chrome / Edge)', 'Android Mobile (Chrome / Edge)')}
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {t(
                lang,
                'Tap the 3-dot menu (⋮) in the top-right corner → tap "Install app" or "Add to Home screen" → Confirm.',
                'Browser ke upar right side 3 dots (⋮) dabayein → "Install app" ya "Add to Home screen" chunein → Install par click karein.'
              )}
            </p>
          </div>

          <div className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3.5">
            <div className="mb-1.5 flex items-center gap-2 font-semibold text-sky-300">
              <Share className="h-4 w-4" />
              {t(lang, 'iPhone / iPad (Safari)', 'iPhone / iPad (Safari)')}
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {t(
                lang,
                'Open in Safari → tap the Share icon (↑) → scroll down and tap "Add to Home Screen" → tap "Add".',
                'Safari me kholein → neeche Share icon (↑) dabayein → "Add to Home Screen" chunein → "Add" dabayein.'
              )}
            </p>
          </div>

          <div className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3.5">
            <div className="mb-1.5 flex items-center gap-2 font-semibold text-emerald-300">
              <Laptop className="h-4 w-4" />
              {t(lang, 'Laptop / Desktop (Windows / Mac)', 'Laptop / Computer (Chrome / Edge)')}
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {t(
                lang,
                'In Chrome or Edge address bar (right side), click the small Install App icon (⊕) → click "Install". SurLicense opens as its own desktop window!',
                'Chrome ya Edge ke URL bar ke right side chhota Install icon (⊕) dikhega → uspar click karke "Install" dabayein. Laptop me alag app ki tarah khulega!'
              )}
            </p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-5 w-full rounded-xl border border-slate-700 bg-slate-800/80 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
        >
          {t(lang, 'Got it', 'Theek hai')}
        </button>
      </div>
    </div>
  );
}
