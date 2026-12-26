import { Download, Laptop, Share, Smartphone, Tablet } from 'lucide-react';
import { ANDROID_APK_URL } from '../lib/downloads';

interface Props {
  onOpenInstall: () => void;
}

export function DownloadSection({ onOpenInstall }: Props) {
  return (
    <section className="glass-card rounded-2xl p-5 md:p-6">
      <div className="mb-4">
        <h2 className="text-lg font-bold text-white">Download SurLicense</h2>
        <p className="mt-1 text-xs text-[#D4A5B0]">
          Get the app on your Android phone, Windows PC or Apple device. It works offline after the first load.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="flex flex-col rounded-xl border border-amber-500/25 bg-[#5C1A2E]/60 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold text-amber-300">
            <Smartphone className="h-4 w-4" />
            Android
          </div>
          <p className="flex-1 text-xs leading-relaxed text-[#E8C9D2]">
            Download the APK file and open it on your phone. If Android asks, allow installs from this source.
          </p>
          <a
            href={ANDROID_APK_URL}
            download
            className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-amber-500/25 transition hover:brightness-110"
          >
            <Download className="h-4 w-4" />
            Download Android APK
          </a>
        </div>

        <div className="flex flex-col rounded-xl border border-emerald-500/25 bg-[#5C1A2E]/60 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold text-emerald-300">
            <Laptop className="h-4 w-4" />
            Windows
          </div>
          <p className="flex-1 text-xs leading-relaxed text-[#E8C9D2]">
            Open this site in Edge or Chrome, click the Install icon in the address bar, then click Install. SurLicense opens like a normal desktop app.
          </p>
          <button
            onClick={onOpenInstall}
            className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
          >
            <Download className="h-4 w-4" />
            How to install
          </button>
        </div>

        <div className="flex flex-col rounded-xl border border-rose-500/25 bg-[#5C1A2E]/60 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold text-rose-300">
            <Tablet className="h-4 w-4" />
            Apple (iPhone / iPad)
          </div>
          <p className="flex-1 text-xs leading-relaxed text-[#E8C9D2]">
            Open this site in Safari, tap Share, then Add to Home Screen. On a Mac, open it in Safari and choose File → Add to Dock.
          </p>
          <button
            onClick={onOpenInstall}
            className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/20"
          >
            <Share className="h-4 w-4" />
            How to install
          </button>
        </div>
      </div>

      <p className="mt-3 text-[11px] text-[#B88A96]">
        Android APK is a direct test build. Play Store and Microsoft Store versions are coming later.
      </p>
    </section>
  );
}
