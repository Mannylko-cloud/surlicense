import { Download, Laptop, Share, Smartphone, Tablet } from 'lucide-react';
import { ANDROID_APK_URL } from '../lib/downloads';

interface Props {
  onOpenInstall: () => void;
}

export function DownloadSection({ onOpenInstall }: Props) {
  return (
    <section>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-white">Download App</h2>
          <p className="mt-1 text-sm text-[#D4A5B0]">Works offline after the first load.</p>
        </div>
      </div>

      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
        <div className="flex w-[250px] shrink-0 snap-start flex-col rounded-2xl border border-amber-500/30 bg-gradient-to-b from-amber-500/20 to-[#3D1020] p-4 md:w-auto">
          <div className="mb-2 flex items-center gap-2 text-base font-bold text-white">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-500/20 text-amber-300">
              <Smartphone className="h-5 w-5" />
            </span>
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
            Download APK
          </a>
        </div>

        <div className="flex w-[250px] shrink-0 snap-start flex-col rounded-2xl border border-emerald-500/30 bg-gradient-to-b from-emerald-500/15 to-[#3D1020] p-4 md:w-auto">
          <div className="mb-2 flex items-center gap-2 text-base font-bold text-white">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/20 text-emerald-300">
              <Laptop className="h-5 w-5" />
            </span>
            Windows
          </div>
          <p className="flex-1 text-xs leading-relaxed text-[#E8C9D2]">
            Open this site in Edge or Chrome, click the Install icon in the address bar, then click Install.
          </p>
          <button
            onClick={onOpenInstall}
            className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
          >
            <Download className="h-4 w-4" />
            How to install
          </button>
        </div>

        <div className="flex w-[250px] shrink-0 snap-start flex-col rounded-2xl border border-rose-500/30 bg-gradient-to-b from-rose-500/15 to-[#3D1020] p-4 md:w-auto">
          <div className="mb-2 flex items-center gap-2 text-base font-bold text-white">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-rose-500/20 text-rose-300">
              <Tablet className="h-5 w-5" />
            </span>
            Apple
          </div>
          <p className="flex-1 text-xs leading-relaxed text-[#E8C9D2]">
            Open this site in Safari, tap Share, then Add to Home Screen. On a Mac: File → Add to Dock.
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

      <p className="mt-2 text-xs text-[#B88A96]">
        Android APK is a direct test build. Play Store and Microsoft Store versions are coming later.
      </p>
    </section>
  );
}
