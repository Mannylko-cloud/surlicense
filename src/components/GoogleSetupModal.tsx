import { Cloud, Copy, Check, ExternalLink, X } from 'lucide-react';
import { useState } from 'react';
import type { Language } from '../types';
import { t } from '../i18n';

interface Props {
  open: boolean;
  onClose: () => void;
  lang: Language;
}

export function GoogleSetupModal({ open, onClose, lang }: Props) {
  const [copied, setCopied] = useState(false);
  if (!open) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-app-domain.com';

  const copyOrigin = () => {
    navigator.clipboard?.writeText(origin).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="glass-card relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6 scrollbar-thin">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/30">
            <Cloud className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">
              {t(lang, 'Google Drive OAuth Setup Guide', 'Google Drive Connect Setup (Free)')}
            </h2>
            <p className="text-xs text-slate-400">
              {t(
                lang,
                'One-time 2-minute setup in Google Cloud Console. Runs 100% directly in your browser.',
                'Sirf ek baar 2 minute ka free setup. Aapka data kisi server par nahi jaata — direct browser se Drive connect hota hai.'
              )}
            </p>
          </div>
        </div>

        <ol className="space-y-3 text-sm text-slate-300">
          <li className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3.5">
            <span className="font-semibold text-white">1. </span>
            {t(
              lang,
              'Open Google Cloud Console and create a new Project (e.g., "SurLicense").',
              'Google Cloud Console kholein aur ek naya Project banayein (jaise "SurLicense").'
            )}
            <a
              href="https://console.cloud.google.com/projectcreate"
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:underline"
            >
              console.cloud.google.com <ExternalLink className="h-3 w-3" />
            </a>
          </li>

          <li className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3.5">
            <span className="font-semibold text-white">2. </span>
            {t(
              lang,
              'Go to APIs & Services → Library → search "Google Drive API" → click Enable.',
              'APIs & Services → Library me jayein → "Google Drive API" search karke Enable karein.'
            )}
          </li>

          <li className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3.5">
            <span className="font-semibold text-white">3. </span>
            {t(
              lang,
              'Open OAuth consent screen → choose External → add your Gmail as a Test User (no verification needed for personal use!).',
              'OAuth consent screen me External chunein aur apna Gmail "Test Users" me add kar dein (personal use ke liye app verification ki zaroorat nahi!).'
            )}
          </li>

          <li className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3.5">
            <span className="font-semibold text-white">4. </span>
            {t(
              lang,
              'Go to Credentials → Create Credentials → OAuth Client ID → Application type: Web application.',
              'Credentials → Create Credentials → OAuth Client ID → Type: "Web application" chunein.'
            )}
          </li>

          <li className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3.5">
            <span className="font-semibold text-white">5. </span>
            {t(
              lang,
              'Under "Authorized JavaScript origins", paste this exact URL:',
              '"Authorized JavaScript origins" ke andar neeche wala exact URL paste karein:'
            )}
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-emerald-300">
              <span className="truncate">{origin}</span>
              <button
                onClick={copyOrigin}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-800 px-2 py-1 text-[11px] font-sans font-medium text-slate-200 hover:bg-slate-700"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </li>

          <li className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3.5">
            <span className="font-semibold text-white">6. </span>
            {t(
              lang,
              'Copy the generated Client ID (ends with .apps.googleusercontent.com) and paste it into SurLicense!',
              'Mile hue Client ID (jo .apps.googleusercontent.com par khatam hota hai) ko copy karke SurLicense me paste karein!'
            )}
          </li>
        </ol>

        <button
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-indigo-500 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
        >
          {t(lang, 'Close Guide', 'Guide Band Karein')}
        </button>
      </div>
    </div>
  );
}
