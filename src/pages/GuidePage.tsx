import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  HelpCircle,
  Scale,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import {
  COMPARISON_ROWS,
  FAQ_ITEMS,
  ORG_PROFILES,
  VENUE_SCENARIOS,
} from '../data/guide';
import { t } from '../i18n';
import type { Language } from '../types';

interface Props {
  lang: Language;
}

const ACCENT_STYLES = {
  amber: {
    border: 'border-amber-500/30',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    btn: 'bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 border-amber-500/30',
  },
  sky: {
    border: 'border-rose-500/30',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    btn: 'bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 border-rose-500/30',
  },
  emerald: {
    border: 'border-emerald-500/30',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    btn: 'bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 border-emerald-500/30',
  },
  purple: {
    border: 'border-purple-500/30',
    badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    btn: 'bg-purple-500/15 text-purple-200 hover:bg-purple-500/25 border-purple-500/30',
  },
};

function StatusChip({ state, lang }: { state: 'yes' | 'no' | 'check'; lang: Language }) {
  if (state === 'yes') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-300 ring-1 ring-rose-500/30">
        <CheckCircle2 className="h-3 w-3" />
        {t(lang, 'Required', 'Zaroori')}
      </span>
    );
  }
  if (state === 'no') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
        <XCircle className="h-3 w-3" />
        {t(lang, 'Skipped', 'Nahi chahiye')}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 ring-1 ring-amber-500/30">
      <AlertTriangle className="h-3 w-3" />
      {t(lang, 'Check Venue', 'Venue Confirm')}
    </span>
  );
}

export function GuidePage({ lang }: Props) {
  const [selectedScenario, setSelectedScenario] = useState(VENUE_SCENARIOS[0].id);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const activeScenario =
    VENUE_SCENARIOS.find((s) => s.id === selectedScenario) || VENUE_SCENARIOS[0];

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-2xl font-extrabold text-white md:text-3xl">
          {t(
            lang,
            'Complete Novex, PPL & IPRS Guide',
            'Novex, PPL aur IPRS ki Poori Jaankari'
          )}
        </h1>
        <p className="mt-1.5 text-sm text-[#D4A5B0]">
          {t(
            lang,
            'Everything DJs, wedding planners, event organizers, hotels & cafes need to know about Indian music licensing.',
            'DJs, wedding planners, event organizers, hotels aur cafes ke liye aasaan Hinglish & English guide.'
          )}
        </p>
      </div>

      {/* Organization Cards */}
      <section className="grid gap-4 md:grid-cols-2">
        {ORG_PROFILES.map((org) => {
          const st = ACCENT_STYLES[org.accent];
          return (
            <div key={org.id} className={`glass-card flex flex-col justify-between rounded-2xl p-5 ${st.border}`}>
              <div>
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${st.badge}`}>
                      {org.name}
                    </span>
                    <h2 className="mt-2 text-lg font-bold text-white">{org.fullName}</h2>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-[#E8C9D2]">
                  {t(lang, org.taglineEn, org.taglineHi)}
                </p>

                <dl className="mt-4 space-y-2.5 text-xs">
                  <div className="rounded-xl bg-[#5C1A2E]/60 p-2.5">
                    <dt className="font-semibold text-[#D4A5B0]">
                      {t(lang, 'Organization Type', 'Organization Type')}
                    </dt>
                    <dd className="mt-0.5 text-[#FDF2F8]">{t(lang, org.typeEn, org.typeHi)}</dd>
                  </div>
                  <div className="rounded-xl bg-[#5C1A2E]/60 p-2.5">
                    <dt className="font-semibold text-[#D4A5B0]">
                      {t(lang, 'Rights Covered', 'Kaunse Rights Cover Hote Hain')}
                    </dt>
                    <dd className="mt-0.5 text-[#FDF2F8]">{t(lang, org.rightsEn, org.rightsHi)}</dd>
                  </div>
                  <div className="rounded-xl bg-[#5C1A2E]/60 p-2.5">
                    <dt className="font-semibold text-[#D4A5B0]">
                      {t(lang, 'Catalog Size', 'Catalog Size')}
                    </dt>
                    <dd className="mt-0.5 text-[#FDF2F8]">
                      {t(lang, org.catalogSizeEn, org.catalogSizeHi)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4">
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#D4A5B0]">
                    {t(lang, 'Key Labels / Members', 'Main Labels / Members')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {org.majorLabels.map((lbl) => (
                      <span
                        key={lbl}
                        className="rounded-md border border-[#8B3A4A]/70 bg-[#6B1F2A]/70 px-2 py-0.5 text-[11px] text-[#F5E6EA]"
                      >
                        {lbl}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <a
                  href={org.searchUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${st.btn}`}
                >
                  {t(lang, org.searchLabelEn, org.searchLabelHi)}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          );
        })}
      </section>

      {/* Side-by-side comparison table */}
      <section className="glass-card overflow-hidden rounded-2xl">
        <div className="border-b border-[#7B2D3B] px-5 py-4">
          <h2 className="text-base font-bold text-white">
            {t(lang, 'Quick Comparison: Novex vs PPL vs IPRS', 'Tulna: Novex vs PPL vs IPRS')}
          </h2>
        </div>
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-[#5C1A2E]/70 text-[#E8C9D2]">
              <tr>
                <th className="px-4 py-3 font-semibold">{t(lang, 'Feature', 'Point')}</th>
                <th className="px-4 py-3 font-semibold text-amber-300">Novex</th>
                <th className="px-4 py-3 font-semibold text-rose-300">PPL India</th>
                <th className="px-4 py-3 font-semibold text-emerald-300">IPRS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-[#E8C9D2]">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.featureEn} className="hover:bg-[#6B1F2A]/30">
                  <td className="px-4 py-3 font-semibold text-white">
                    {t(lang, row.featureEn, row.featureHi)}
                  </td>
                  <td className="px-4 py-3">{t(lang, row.novexEn, row.novexHi)}</td>
                  <td className="px-4 py-3">{t(lang, row.pplEn, row.pplHi)}</td>
                  <td className="px-4 py-3">{t(lang, row.iprsEn, row.iprsHi)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive Event License Checker */}
      <section className="glass-card rounded-2xl p-5">
        <h2 className="text-base font-bold text-white">
          {t(lang, 'Interactive Event Checker', 'Apne Event ke Hisaab se Check Karein')}
        </h2>
        <p className="mt-1 text-xs text-[#D4A5B0]">
          {t(
            lang,
            'Select your event or venue type to see which licenses typically apply.',
            'Apna event ya venue chunein aur dekhein kaunse licences lag sakte hain.'
          )}
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {VENUE_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              onClick={() => setSelectedScenario(sc.id)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                selectedScenario === sc.id
                  ? 'border-amber-500/60 bg-amber-500/20 text-white'
                  : 'border-[#8B3A4A]/70 bg-[#5C1A2E]/60 text-[#E8C9D2] hover:bg-[#6B1F2A]'
              }`}
            >
              {t(lang, sc.titleEn, sc.titleHi)}
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-2xl border border-[#8B3A4A]/70 bg-[#5C1A2E]/70 p-4">
          <h3 className="text-sm font-bold text-white">
            {t(lang, activeScenario.titleEn, activeScenario.titleHi)}
          </h3>
          <div className="mt-3 flex flex-wrap gap-3 text-xs">
            <div className="flex items-center gap-2 rounded-xl bg-[#3D1020]/60 px-3 py-2">
              <span className="font-semibold text-amber-300">Novex:</span>
              <StatusChip state={activeScenario.needsNovex} lang={lang} />
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-[#3D1020]/60 px-3 py-2">
              <span className="font-semibold text-rose-300">PPL:</span>
              <StatusChip state={activeScenario.needsPpl} lang={lang} />
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-[#3D1020]/60 px-3 py-2">
              <span className="font-semibold text-emerald-300">IPRS:</span>
              <StatusChip state={activeScenario.needsIprs} lang={lang} />
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#E8C9D2]">
            {t(lang, activeScenario.summaryEn, activeScenario.summaryHi)}
          </p>
        </div>
      </section>

      {/* Section 52(1)(za) Legal Box */}
      <section className="glass-card rounded-2xl border-amber-500/30 p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
            <Scale className="h-5 w-5" />
          </div>
          <div className="space-y-2">
            <h2 className="text-base font-bold text-white">
              {t(
                lang,
                'Copyright Act, 1957 — Section 52(1)(za) (Wedding Exemption)',
                'Copyright Act 1957 — Section 52(1)(za) (Shaadi aur Baraat ka Niyam)'
              )}
            </h2>
            <p className="text-xs leading-relaxed text-[#E8C9D2]">
              {t(
                lang,
                'Section 52(1)(za) explicitly states that playing music during any bona fide religious ceremony — including a marriage procession (baraat) and other social festivities associated with a marriage (haldi, mehendi, sangeet, reception) — does not constitute copyright infringement.',
                'Section 52(1)(za) saaf kehta hai ki kisi bhi genuine dharmik karyakram — jisme shaadi, baraat, haldi, mehendi, sangeet aur marriage ke social functions shaamil hain — me gaana bajana copyright violation NAHI mana jaata.'
              )}
            </p>
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-100">
              <strong>{t(lang, 'Practical Reality:', 'Asli Ground Reality:')}</strong>{' '}
              {t(
                lang,
                'Some High Court rulings draw nuances around large-scale commercial DJ-led parties, and many luxury hotels/resorts contractually ask hosts for PPL/Novex/IPRS clearance to avoid legal notices. Confirm venue rules early and consult a qualified IP lawyer for high-budget commercial events.',
                'Kuch High Court orders ne bade commercial DJ parties par alag rules dekhe hain, aur bahut se 5-star hotels/resorts apne risk se bachne ke liye NOC/licence maangte hain. Event se pehle venue policy confirm karein. Ye jaankari sirf educational hai, legal advice nahi.'
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Recent Catalog Shift Note */}
      <section className="rounded-2xl border border-rose-500/25 bg-rose-500/10 p-4 text-xs leading-relaxed text-[#F5E6EA]">
        <strong className="text-rose-300">
          {t(lang, 'Major Catalog Shift Alert:', 'Bada Catalog Badlav (Update):')}
        </strong>{' '}
        {t(
          lang,
          'Saregama India Ltd. exited PPL and moved its public performance rights to Novex Communications. Because record labels periodically change mandates, always verify key tracks on novex.in and pplindia.org/songs.',
          'Saregama India ne PPL chhod kar apne public performance rights Novex Communications ko de diye hain. Kyunki music labels ke agreements badalte rehte hain, event se pehle official portals par zaroor check karein.'
        )}
      </section>

      {/* FAQs */}
      <section className="glass-card rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-amber-300" />
          <h2 className="text-base font-bold text-white">
            {t(lang, 'Frequently Asked Questions', 'Aksar Pooche Jaane Wale Sawaal (FAQ)')}
          </h2>
        </div>
        <div className="space-y-2.5">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.qEn}
                className="overflow-hidden rounded-xl border border-[#7B2D3B] bg-[#5C1A2E]/50"
              >
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-semibold text-white hover:bg-[#6B1F2A]/50 md:text-sm"
                >
                  <span>{t(lang, item.qEn, item.qHi)}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#D4A5B0] transition ${
                      isOpen ? 'rotate-180 text-amber-300' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[#7B2D3B]/80 px-4 py-3 text-xs leading-relaxed text-[#E8C9D2]">
                    {t(lang, item.aEn, item.aHi)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
