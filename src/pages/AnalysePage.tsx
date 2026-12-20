import { Camera, Download, Loader2, ScanLine } from 'lucide-react';
import { useRef, useState } from 'react';
import { classifyTrack } from '../lib/matcher';
import type { LabelEntry, Language, LicenseCategory } from '../types';
import { t } from '../i18n';

interface AnalyseResult {
  text: string;
  category: LicenseCategory;
  confidence: string;
  matchedBy: string;
  matchedTerm?: string;
}

interface Props {
  lang: Language;
  allLabels: LabelEntry[];
}

const CATEGORY_COLOR: Record<LicenseCategory, string> = {
  novex: 'text-sky-300',
  ppl: 'text-emerald-300',
  verify: 'text-amber-300',
  royalty_free: 'text-violet-300',
  unknown: 'text-slate-400',
};

export function AnalysePage({ lang, allLabels }: Props) {
  const [inputText, setInputText] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [ocrProgress, setOcrProgress] = useState<string>('');
  const [ocrBusy, setOcrBusy] = useState(false);
  const [results, setResults] = useState<AnalyseResult[]>([]);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const runOcr = async (file: File) => {
    setOcrBusy(true);
    setOcrProgress(t(lang, 'Loading OCR engine...', 'OCR engine load ho raha hai...'));
    try {
      if (!(window as unknown as { Tesseract?: unknown }).Tesseract) {
        await new Promise<void>((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('OCR load failed'));
          document.head.appendChild(s);
        });
      }
      const Tesseract = (window as unknown as { Tesseract: {
        recognize: (img: File, langs: string, opts: { logger?: (m: { status: string; progress: number }) => void }) => Promise<{ data: { text: string } }>;
      } }).Tesseract;
      const { data } = await Tesseract.recognize(file, 'eng', {
        logger: (m) => {
          if (m.status) setOcrProgress(`${m.status} ${Math.round((m.progress || 0) * 100)}%`);
        },
      });
      setOcrText(data.text || '');
      setOcrProgress(t(lang, 'OCR done.', 'OCR ho gaya.'));
    } catch (e) {
      setOcrProgress(t(lang, 'OCR failed. Try a clearer photo.', 'OCR fail hua. Clear photo try karo.'));
    } finally {
      setOcrBusy(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) void runOcr(f);
  };

  const handleTextFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setInputText(String(reader.result || ''));
    reader.readAsText(f);
  };

  const analyse = () => {
    const source = ocrText.trim() ? ocrText : inputText;
    const lines = source
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => (l.includes(',') ? l.split(',')[0].trim() : l));
    if (lines.length === 0) return;
    setBusy(true);
    const out: AnalyseResult[] = lines.map((line) => {
      const m = classifyTrack(line, '', { title: line }, allLabels);
      return {
        text: line,
        category: m.category,
        confidence: m.confidence,
        matchedBy: m.matchedBy,
        matchedTerm: m.matchedTerm,
      };
    });
    setResults(out);
    setBusy(false);
  };

  const exportCsv = () => {
    const header = 'Track,Licence,Confidence,Matched By';
    const rows = results.map((r) =>
      `"${r.text.replace(/"/g, '""')}","${r.category}","${r.confidence}","${r.matchedBy.replace(/"/g, '""')}"`
    );
    const blob = new Blob([header + '\n' + rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'surlicense-analysis.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <ScanLine className="h-6 w-6 text-indigo-300" />
        <h1 className="text-xl font-extrabold text-white">
          {t(lang, 'Analyse Track List / Photo', 'Track List / Photo Analyse')}
        </h1>
      </div>
      <p className="text-sm text-slate-400">
        {t(
          lang,
          'Paste or upload a track list, or upload a photo of a track list. We will identify the licence (Novex / PPL / Verify).',
          'Track list paste karo ya upload karo, ya photo upload karo. Hum licence (Novex / PPL / Verify) identify karenge.'
        )}
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-300">
            {t(lang, 'Paste track list (one per line)', 'Track list paste karo (ek line mein ek)')}
          </label>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            rows={8}
            className="w-full rounded-xl border border-slate-700 bg-slate-900/70 p-3 text-sm text-slate-100 outline-none focus:border-indigo-500"
            placeholder="Tauba Tauba&#10;Kesariya&#10;..."
          />
          <div className="flex gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              {t(lang, 'Upload .txt/.csv', 'Text file upload')}
            </button>
            <input ref={fileInputRef} type="file" accept=".txt,.csv,text/*" className="hidden" onChange={handleTextFile} />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-300">
            {t(lang, 'Upload photo of track list', 'Track list ka photo upload karo')}
          </label>
          <div className="flex items-center gap-2">
            <button
              onClick={() => imageInputRef.current?.click()}
              disabled={ocrBusy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 disabled:opacity-50"
            >
              {ocrBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
              {t(lang, 'Choose photo', 'Photo chuno')}
            </button>
            <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
          </div>
          {ocrProgress && <div className="text-xs text-slate-400">{ocrProgress}</div>}
          <textarea
            value={ocrText}
            onChange={(e) => setOcrText(e.target.value)}
            rows={8}
            className="w-full rounded-xl border border-slate-700 bg-slate-900/70 p-3 text-sm text-slate-100 outline-none focus:border-indigo-500"
            placeholder={t(lang, 'OCR text appears here (editable)', 'OCR text yahan aayega (edit kar sakte ho)')}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={analyse}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-sky-500 px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
        >
          <ScanLine className="h-4 w-4" />
          {t(lang, 'Identify Licences', 'Licence identify karo')}
        </button>
        {results.length > 0 && (
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
          >
            <Download className="h-4 w-4" />
            {t(lang, 'Export CSV', 'CSV export')}
          </button>
        )}
      </div>

      {results.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-sm">
            <thead className="bg-slate-900/80 text-slate-300">
              <tr>
                <th className="px-3 py-2 text-left">#</th>
                <th className="px-3 py-2 text-left">{t(lang, 'Track', 'Track')}</th>
                <th className="px-3 py-2 text-left">{t(lang, 'Licence', 'Licence')}</th>
                <th className="px-3 py-2 text-left">{t(lang, 'Confidence', 'Confidence')}</th>
                <th className="px-3 py-2 text-left">{t(lang, 'Matched By', 'Matched By')}</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r, i) => (
                <tr key={i} className="border-t border-slate-800/60">
                  <td className="px-3 py-2 text-slate-500">{i + 1}</td>
                  <td className="px-3 py-2 text-slate-100">{r.text}</td>
                  <td className={`px-3 py-2 font-semibold ${CATEGORY_COLOR[r.category]}`}>{r.category}</td>
                  <td className="px-3 py-2 text-slate-300">{r.confidence}</td>
                  <td className="px-3 py-2 text-slate-400">{r.matchedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default AnalysePage;
