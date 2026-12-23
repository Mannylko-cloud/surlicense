import { Activity, Mic, Power, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../i18n';
import {
  LIVE_MAX_BPM,
  LIVE_MIN_BPM,
  LiveBpmDetector,
  ONSET_WORKLET_NAME,
  ONSET_WORKLET_SOURCE,
  type LiveTempoEstimate,
} from '../lib/liveBpm';
import type { Language } from '../types';

interface Props {
  lang: Language;
}

interface CurvePoint {
  t: number;
  bpm: number;
}

const ZOOM_OPTIONS = [2, 3, 5, 7, 10, 15, 20, 30];
const MAX_CURVE_MS = 30 * 60 * 1000;

export function LiveBpmPage({ lang }: Props) {
  const [listening, setListening] = useState(false);
  const [starting, setStarting] = useState(false);
  const [bpm, setBpm] = useState<number | null>(null);
  const [confidence, setConfidence] = useState(0);
  const [stable, setStable] = useState(false);
  const [level, setLevel] = useState(0);
  const [curve, setCurve] = useState<CurvePoint[]>([]);
  const [zoomMinutes, setZoomMinutes] = useState(5);
  const [targetBpm, setTargetBpm] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('surlicense_live_target_bpm'));
      if (Number.isFinite(saved) && saved >= LIVE_MIN_BPM && saved <= LIVE_MAX_BPM) return saved;
    } catch {
      // Ignore storage errors.
    }
    return 120;
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [beatOn, setBeatOn] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nodeRef = useRef<AudioWorkletNode | null>(null);
  const detectorRef = useRef<LiveBpmDetector | null>(null);
  const flushTimerRef = useRef<number | null>(null);
  const curveRef = useRef<CurvePoint[]>([]);
  const lastCurvePushRef = useRef(0);
  const latestRef = useRef<{ bpm: number | null; confidence: number; stable: boolean; level: number }>({
    bpm: null,
    confidence: 0,
    stable: false,
    level: 0,
  });
  const targetBpmRef = useRef(targetBpm);
  targetBpmRef.current = targetBpm;

  const stopListening = () => {
    if (flushTimerRef.current != null) {
      window.clearInterval(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    const node = nodeRef.current;
    if (node) {
      node.port.onmessage = null;
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors.
      }
      nodeRef.current = null;
    }
    try {
      sourceRef.current?.disconnect();
    } catch {
      // Ignore disconnect errors.
    }
    sourceRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      void ctx.close().catch(() => undefined);
    }
    detectorRef.current = null;
    setListening(false);
    setStarting(false);
    setLevel(0);
    setBeatOn(false);
  };

  useEffect(() => {
    return () => {
      if (flushTimerRef.current != null) window.clearInterval(flushTimerRef.current);
      const node = nodeRef.current;
      if (node) {
        node.port.onmessage = null;
        try {
          node.disconnect();
        } catch {
          // Ignore disconnect errors.
        }
      }
      try {
        sourceRef.current?.disconnect();
      } catch {
        // Ignore disconnect errors.
      }
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      const ctx = audioCtxRef.current;
      if (ctx) void ctx.close().catch(() => undefined);
    };
  }, []);

  // Beat pulse dot, in sync with the detected tempo.
  useEffect(() => {
    if (!listening || bpm == null || bpm <= 0) {
      setBeatOn(false);
      return;
    }
    const ms = 60000 / bpm;
    let offTimer: number | null = null;
    const beat = () => {
      setBeatOn(true);
      offTimer = window.setTimeout(() => setBeatOn(false), Math.min(130, ms * 0.35));
    };
    beat();
    const timer = window.setInterval(beat, ms);
    return () => {
      window.clearInterval(timer);
      if (offTimer != null) window.clearTimeout(offTimer);
    };
  }, [listening, bpm]);

  const startListening = async () => {
    setErrorMsg('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(
        t(
          lang,
          'This browser cannot use the microphone. Use Chrome or Edge on a phone or computer.',
          'Ye browser microphone use nahi kar sakta. Phone ya computer par Chrome ya Edge use karein.'
        )
      );
      return;
    }
    setStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      streamRef.current = stream;
      const AudioCtor: typeof AudioContext | undefined =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) throw new Error('Audio is not supported in this browser.');
      const ctx = new AudioCtor();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          // Ignore resume errors.
        }
      }
      if (!ctx.audioWorklet) {
        throw new Error(
          t(
            lang,
            'Live BPM needs a newer browser (Chrome, Edge or Safari).',
            'Live BPM ke liye naya browser chahiye (Chrome, Edge ya Safari).'
          )
        );
      }
      const blob = new Blob([ONSET_WORKLET_SOURCE], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      try {
        await ctx.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }
      const source = ctx.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(ctx, ONSET_WORKLET_NAME);
      sourceRef.current = source;
      nodeRef.current = node;
      const detector = new LiveBpmDetector(ctx.sampleRate / 512, 8);
      detector.setTargetBpm(targetBpmRef.current);
      detectorRef.current = detector;
      latestRef.current = { bpm: null, confidence: 0, stable: false, level: 0 };
      source.connect(node);
      // The worklet writes no audio, so this stays silent. It keeps the node processing.
      node.connect(ctx.destination);
      node.port.onmessage = (ev: MessageEvent) => {
        const data: unknown = ev.data;
        let rms = 0;
        let est: LiveTempoEstimate;
        if (typeof data === 'number' && Number.isFinite(data)) {
          rms = Math.max(0, data);
          est = detector.pushRms(rms);
        } else if (data && typeof data === 'object') {
          const frame = data as { full?: unknown; low?: unknown; high?: unknown };
          const full = Number(frame.full);
          const low = Number(frame.low);
          const high = Number(frame.high);
          rms = Number.isFinite(full) ? Math.max(0, full) : 0;
          est = detector.pushFrame({
            full: rms,
            low: Number.isFinite(low) ? Math.max(0, low) : rms,
            high: Number.isFinite(high) ? Math.max(0, high) : rms,
          });
        } else {
          est = detector.pushRms(0);
        }
        latestRef.current = {
          bpm: est.bpm,
          confidence: est.confidence,
          stable: est.stable,
          level: Math.min(1, Math.sqrt(rms) * 4),
        };
      };
      setBpm(null);
      setConfidence(0);
      setStable(false);
      setListening(true);
      setStarting(false);
      flushTimerRef.current = window.setInterval(() => {
        const latest = latestRef.current;
        setBpm(latest.bpm);
        setConfidence(latest.confidence);
        setStable(latest.stable);
        setLevel(latest.level);
        const now = Date.now();
        if (latest.bpm != null && now - lastCurvePushRef.current >= 500) {
          lastCurvePushRef.current = now;
          const points = curveRef.current;
          points.push({ t: now, bpm: latest.bpm });
          const cutoff = now - MAX_CURVE_MS;
          while (points.length > 0 && points[0].t < cutoff) points.shift();
          setCurve(points.slice());
        }
      }, 150);
    } catch (err) {
      stopListening();
      const msg =
        err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'SecurityError')
          ? t(
              lang,
              'Microphone permission is blocked. Allow the microphone in the browser and try again.',
              'Microphone ki permission band hai. Browser me microphone Allow karein aur dobara try karein.'
            )
          : err instanceof DOMException && err.name === 'NotFoundError'
            ? t(lang, 'No microphone found on this device.', 'Is device me koi microphone nahi mila.')
            : err instanceof Error
              ? err.message
              : 'Could not start the microphone.';
      setErrorMsg(msg);
    }
  };

  const clearCurve = () => {
    curveRef.current = [];
    setCurve([]);
    lastCurvePushRef.current = 0;
  };

  const handleTargetChange = (value: number) => {
    setTargetBpm(value);
    detectorRef.current?.setTargetBpm(value);
    try {
      localStorage.setItem('surlicense_live_target_bpm', String(value));
    } catch {
      // Ignore storage errors.
    }
  };

  const graph = useMemo(() => {
    const now = Date.now();
    const span = zoomMinutes * 60000;
    const start = now - span;
    const visible = curve.filter((p) => p.t >= start && p.t <= now);
    if (visible.length === 0) {
      return { visible, points: '', minBpm: 0, maxBpm: 0 };
    }
    let minBpm = Infinity;
    let maxBpm = -Infinity;
    for (const p of visible) {
      if (p.bpm < minBpm) minBpm = p.bpm;
      if (p.bpm > maxBpm) maxBpm = p.bpm;
    }
    const yLo = minBpm - 1;
    const yHi = maxBpm + 1;
    const ySpan = Math.max(2, yHi - yLo);
    const points = visible
      .map((p) => {
        const x = ((p.t - start) / span) * 640;
        const y = 170 - ((p.bpm - yLo) / ySpan) * 150;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    return { visible, points, minBpm, maxBpm };
  }, [curve, zoomMinutes]);

  const statusText = !listening
    ? bpm != null
      ? t(lang, 'Stopped', 'Ruk gaya')
      : t(lang, 'Not listening', 'Sun nahi raha')
    : bpm == null
      ? t(lang, 'Listening... waiting for a clear beat', 'Sun raha hoon... saaf beat ka intezaar')
      : stable
        ? t(lang, 'Stable', 'Stable')
        : t(lang, 'Detecting...', 'Detect ho raha hai...');

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Mic className="h-6 w-6 text-indigo-300" />
        <h1 className="text-xl font-extrabold text-white md:text-2xl">
          {t(lang, 'Live BPM (Microphone)', 'Live BPM (Microphone)')}
        </h1>
      </div>
      <p className="text-sm text-slate-400">
        {t(
          lang,
          'Play the song near your phone or speaker. The app listens through the microphone and shows the BPM live, like the liveBPM app. No file upload needed.',
          'Gaana phone ya speaker ke paas bajayein. App microphone se sun kar BPM live dikhata hai, jaise liveBPM app me hota hai. Koi file upload karne ki zaroorat nahi.'
        )}
      </p>

      {/* Live readout */}
      <div
        className={`rounded-2xl border p-5 text-center transition ${
          listening ? 'border-indigo-500/40 bg-indigo-500/10' : 'border-slate-800 bg-slate-900/50'
        }`}
      >
        <div className="flex items-center justify-center gap-3">
          <span
            className={`inline-block h-3.5 w-3.5 rounded-full transition-transform duration-100 ${
              beatOn && listening ? 'scale-150 bg-rose-400' : listening ? 'bg-rose-500/40' : 'bg-slate-600'
            }`}
          />
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            {t(lang, 'Live tempo', 'Live tempo')}
          </span>
        </div>
        <div className="mt-2 flex items-end justify-center gap-2">
          <span className="text-6xl font-extrabold leading-none text-white md:text-7xl">
            {bpm != null ? bpm.toFixed(1) : '—'}
          </span>
          <span className="pb-1 text-sm font-bold text-slate-400">BPM</span>
        </div>
        <div className="mt-2 text-xs text-slate-300">{statusText}</div>

        {/* Microphone level */}
        <div className="mx-auto mt-4 flex max-w-sm items-center gap-2">
          <span className="text-[11px] text-slate-500">{t(lang, 'Mic level', 'Mic level')}</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400 transition-[width] duration-150"
              style={{ width: `${Math.round(level * 100)}%` }}
            />
          </div>
        </div>
        {listening && bpm != null && (
          <div className="mx-auto mt-3 h-1.5 max-w-sm overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-indigo-400"
              style={{ width: `${Math.round(Math.max(0, Math.min(1, confidence)) * 100)}%` }}
            />
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <button
            onClick={() => (listening || starting ? stopListening() : void startListening())}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition disabled:opacity-50 ${
              listening || starting
                ? 'bg-rose-500 shadow-rose-500/20 hover:brightness-110'
                : 'bg-gradient-to-r from-indigo-500 to-sky-500 shadow-indigo-500/20 hover:brightness-110'
            }`}
          >
            <Power className="h-4 w-4" />
            {listening || starting
              ? t(lang, 'Stop Listening', 'Sunna band karo')
              : t(lang, 'Start Listening', 'Sunna shuru karo')}
          </button>
          <button
            onClick={clearCurve}
            disabled={curve.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            {t(lang, 'Clear Curve', 'Curve saaf karo')}
          </button>
        </div>

        <div className="mx-auto mt-5 max-w-md text-left">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="font-semibold">
              {t(lang, 'Target tempo', 'Target tempo')}:{' '}
              <span className="text-indigo-300">{targetBpm} BPM</span>
            </span>
            <span className="text-[11px] text-slate-500">60–200 BPM</span>
          </div>
          <input
            type="range"
            min={LIVE_MIN_BPM}
            max={LIVE_MAX_BPM}
            step={1}
            value={targetBpm}
            onChange={(e) => handleTargetChange(Number(e.target.value))}
            className="mt-2 w-full accent-indigo-400"
          />
          <div className="mt-1 text-[11px] text-slate-500">
            {t(
              lang,
              'If the app shows half or double speed (e.g. 70 instead of 140), move this slider near the real tempo.',
              'Agar app aadha ya dugna tempo dikhaye (jaise 140 ki jagah 70), to is slider ko asli tempo ke paas le jayein.'
            )}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {errorMsg}
        </div>
      )}

      {/* Tempo curve */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
            <Activity className="h-4 w-4 text-indigo-300" />
            {t(lang, 'Tempo curve', 'Tempo curve')}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{t(lang, 'Zoom', 'Zoom')}</span>
            <select
              value={zoomMinutes}
              onChange={(e) => setZoomMinutes(Number(e.target.value))}
              className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-slate-200"
            >
              {ZOOM_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m} {t(lang, 'min', 'min')}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3">
          {graph.visible.length >= 2 ? (
            <>
              <svg
                viewBox="0 0 640 180"
                preserveAspectRatio="none"
                className="h-40 w-full overflow-visible rounded-lg bg-slate-950/60"
              >
                <line x1="0" y1="45" x2="640" y2="45" stroke="#1e293b" strokeWidth="1" />
                <line x1="0" y1="95" x2="640" y2="95" stroke="#1e293b" strokeWidth="1" />
                <line x1="0" y1="145" x2="640" y2="145" stroke="#1e293b" strokeWidth="1" />
                <polyline
                  points={graph.points}
                  fill="none"
                  stroke="#818cf8"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                <span>
                  {t(lang, 'Low', 'Kam')}: {graph.minBpm.toFixed(1)} BPM
                </span>
                <span>
                  {t(lang, 'High', 'Zyada')}: {graph.maxBpm.toFixed(1)} BPM
                </span>
              </div>
            </>
          ) : (
            <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-slate-800 text-xs text-slate-500">
              {t(
                lang,
                'Start listening. The tempo curve appears after a few seconds of beat.',
                'Sunna shuru karein. Kuch seconds ke baad tempo curve yahan dikhega.'
              )}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-3 text-xs text-slate-400">
        {t(
          lang,
          'Tips: strong beats (drums, bass) give the best results. Soft music may need a clap on the beat or a closer microphone. You need internet only on the first load; after that the app works offline (microphone still needs browser permission).',
          'Tips: strong beats (dhol, bass) se sabse achha result aata hai. Halke music me beat par taali bajayein ya microphone paas rakhein. Pehli baar internet chahiye; uske baad app offline chalta hai (microphone ki browser permission phir bhi chahiye).'
        )}
      </div>
    </div>
  );
}

export default LiveBpmPage;
