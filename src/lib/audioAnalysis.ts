// Client-side BPM & musical key analysis for audio files.
// Works fully offline using the Web Audio API + spectral analysis.

export type AnalysisConfidence = 'high' | 'medium' | 'low';

export interface AudioAnalysisResult {
  bpm: number;
  bpmConfidence: AnalysisConfidence;
  key: string;
  keyShort: string;
  camelot: string;
  keyConfidence: AnalysisConfidence;
  durationSeconds: number;
  style: MusicStyleId;
  styleConfidence: AnalysisConfidence;
}

const TARGET_SAMPLE_RATE = 11025;
const FFT_SIZE = 1024;
const HOP_SIZE = 128;

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

// Camelot wheel code for each pitch class (major = B side, minor = A side).
const CAMELOT_MAJOR = ['8B', '3B', '10B', '5B', '12B', '7B', '2B', '9B', '4B', '11B', '6B', '1B'];
const CAMELOT_MINOR = ['5A', '12A', '7A', '2A', '9A', '4A', '11A', '6A', '1A', '8A', '3A', '10A'];

export type MusicStyleId = 'edm' | 'pop' | 'hiphop' | 'rock' | 'slow';

export interface MusicStyleOption {
  id: MusicStyleId;
  label: string;
  folder: string;
}

/** Styles the analyser can detect, with the folder name used when sorting files by style. */
export const MUSIC_STYLES: MusicStyleOption[] = [
  { id: 'edm', label: 'EDM / Dance', folder: 'EDM-Dance' },
  { id: 'pop', label: 'Pop', folder: 'Pop' },
  { id: 'hiphop', label: 'Hip-Hop / Trap', folder: 'Hip-Hop-Trap' },
  { id: 'rock', label: 'Rock', folder: 'Rock' },
  { id: 'slow', label: 'Slow / Ballad', folder: 'Slow-Ballad' },
];

export function musicStyleFolder(id: MusicStyleId): string {
  return MUSIC_STYLES.find((s) => s.id === id)?.folder ?? 'Other';
}

export function musicStyleLabel(id: MusicStyleId): string {
  return MUSIC_STYLES.find((s) => s.id === id)?.label ?? 'Other';
}

// Shaath key profiles (more accurate on modern produced music than Krumhansl).
const MAJOR_PROFILE = [6.6, 2.0, 3.5, 2.3, 4.6, 4.0, 2.5, 5.2, 2.4, 3.7, 2.3, 3.4];
const MINOR_PROFILE = [6.5, 2.7, 3.5, 5.4, 2.6, 3.5, 2.5, 5.2, 4.0, 2.7, 4.3, 3.2];

class FFT {
  private readonly n: number;
  private readonly rev: Uint32Array;
  private readonly cosTable: Float32Array;
  private readonly sinTable: Float32Array;

  constructor(n: number) {
    this.n = n;
    const levels = Math.round(Math.log2(n));
    this.rev = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      let x = i;
      let r = 0;
      for (let j = 0; j < levels; j++) {
        r = (r << 1) | (x & 1);
        x >>= 1;
      }
      this.rev[i] = r;
    }
    this.cosTable = new Float32Array(n / 2);
    this.sinTable = new Float32Array(n / 2);
    for (let i = 0; i < n / 2; i++) {
      const angle = (-2 * Math.PI * i) / n;
      this.cosTable[i] = Math.cos(angle);
      this.sinTable[i] = Math.sin(angle);
    }
  }

  transform(re: Float32Array, im: Float32Array): void {
    const n = this.n;
    for (let i = 0; i < n; i++) {
      const j = this.rev[i];
      if (j > i) {
        const tr = re[i];
        re[i] = re[j];
        re[j] = tr;
        const ti = im[i];
        im[i] = im[j];
        im[j] = ti;
      }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1;
      const step = n / size;
      for (let i = 0; i < n; i += size) {
        for (let j = 0; j < half; j++) {
          const k = j * step;
          const wr = this.cosTable[k];
          const wi = this.sinTable[k];
          const a = i + j;
          const b = a + half;
          const xr = re[b] * wr - im[b] * wi;
          const xi = re[b] * wi + im[b] * wr;
          re[b] = re[a] - xr;
          im[b] = im[a] - xi;
          re[a] += xr;
          im[a] += xi;
        }
      }
    }
  }
}

function resampleLinear(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return input;
  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = input[idx] ?? 0;
    const b = input[idx + 1] ?? a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

function pearson(a: number[], b: number[]): number {
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < 12; i++) {
    ma += a[i];
    mb += b[i];
  }
  ma /= 12;
  mb /= 12;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < 12; i++) {
    const x = a[i] - ma;
    const y = b[i] - mb;
    num += x * y;
    da += x * x;
    db += y * y;
  }
  const den = Math.sqrt(da * db);
  return den > 1e-12 ? num / den : 0;
}

interface CoreAnalysis {
  bpm: number;
  bpmConfidence: AnalysisConfidence;
  key: string;
  keyShort: string;
  camelot: string;
  keyConfidence: AnalysisConfidence;
  durationSeconds: number;
  style: MusicStyleId;
  styleConfidence: AnalysisConfidence;
}

interface StyleFeatures {
  bpm: number;
  beatStrength: number;
  bassRatio: number;
  midRatio: number;
  highRatio: number;
  onsetRate: number;
  dynamics: number;
}

/** Guess the song style from tempo, beat strength, frequency balance and drum density. */
function detectStyle(f: StyleFeatures): { style: MusicStyleId; confidence: AnalysisConfidence } {
  const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
  const gauss = (x: number, center: number, spread: number) =>
    Math.exp(-0.5 * Math.pow((x - center) / spread, 2));
  const bpm = f.bpm;
  const bs = clamp01(f.beatStrength / 0.9);
  const bass = clamp01(f.bassRatio);
  const mid = clamp01(f.midRatio);
  const high = clamp01(f.highRatio / 0.15);
  const onset = clamp01(f.onsetRate / 8);
  const dyn = clamp01(f.dynamics / 0.8);

  // Trap is often counted at half-time or with triplet hats, so 140-150 BPM and
  // 4/3 of the base tempo also fit hip-hop. Slow songs are often counted double-time.
  const hipTempo = Math.max(gauss(bpm, 92, 18), 0.9 * gauss(bpm, 145, 12), gauss(bpm * 0.75, 92, 16));
  const slowTempo = Math.max(gauss(bpm, 74, 15), 0.95 * gauss(bpm / 2, 74, 14));
  const scores: Record<MusicStyleId, number> = {
    edm: gauss(bpm, 128, 15) * (0.55 + 0.45 * bs + 0.75 * bass + 0.3 * high),
    pop: gauss(bpm, 106, 24) * (0.8 + 0.25 * bs + 0.3 * high + 0.2 * mid),
    hiphop: hipTempo * (0.6 + 1.15 * bass + 0.3 * onset + 0.1 * high),
    rock: gauss(bpm, 138, 30) * Math.max(0.1, 0.45 + 0.45 * bs + 0.5 * mid + 0.15 * dyn - 0.35 * bass),
    slow: slowTempo * (0.7 + 0.5 * (1 - bs) + 0.45 * (1 - onset) + 0.2 * (1 - dyn)),
  };

  const order = (Object.keys(scores) as MusicStyleId[]).sort((a, b) => scores[b] - scores[a]);
  const best = order[0];
  const bestScore = scores[best];
  const secondScore = scores[order[1]];
  const gap = bestScore > 1e-9 ? (bestScore - secondScore) / bestScore : 0;
  const confidence: AnalysisConfidence = gap >= 0.18 ? 'high' : gap >= 0.07 ? 'medium' : 'low';
  return { style: best, confidence };
}

/**
 * Analyse mono PCM samples. Exported separately so the algorithm can be tested
 * without a browser audio decoder.
 */
export function analyzeSamples(monoInput: Float32Array, inputRate: number): CoreAnalysis {
  if (monoInput.length < Math.floor(inputRate * 0.8)) {
    throw new Error('Audio is too short to analyse (needs at least 1 second).');
  }
  // Work at a fixed 11 kHz analysis rate and cap the length at 4 minutes.
  const monoFull = resampleLinear(monoInput, inputRate, TARGET_SAMPLE_RATE);
  const maxSamples = TARGET_SAMPLE_RATE * 240;
  const mono = monoFull.length > maxSamples ? monoFull.subarray(0, maxSamples) : monoFull;
  const sr = TARGET_SAMPLE_RATE;

  const frameCount = Math.floor((mono.length - FFT_SIZE) / HOP_SIZE) + 1;
  if (frameCount < 4) {
    throw new Error('Audio is too short to analyse (needs at least 1 second).');
  }

  const fft = new FFT(FFT_SIZE);
  const hann = new Float32Array(FFT_SIZE);
  for (let i = 0; i < FFT_SIZE; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1)));
  }

  const re = new Float32Array(FFT_SIZE);
  const im = new Float32Array(FFT_SIZE);
  const half = FFT_SIZE / 2;
  const prevMag = new Float32Array(half);
  const onset = new Float32Array(frameCount);
  const chroma = new Array<number>(12).fill(0);
  const bassChroma = new Array<number>(12).fill(0);
  let lowBandEnergy = 0;
  let midBandEnergy = 0;
  let highBandEnergy = 0;
  let rmsSum = 0;
  let rmsSqSum = 0;

  const binHz = sr / FFT_SIZE;
  const lowBinLimit = Math.max(1, Math.round(220 / binHz));
  const kLo = Math.max(1, Math.floor(55 / binHz));
  const kHi = Math.min(half - 1, Math.ceil(2200 / binHz));

  for (let f = 0; f < frameCount; f++) {
    const offset = f * HOP_SIZE;
    let energy = 0;
    for (let j = 0; j < FFT_SIZE; j++) {
      const s = mono[offset + j];
      energy += s * s;
      re[j] = s * hann[j];
      im[j] = 0;
    }
    fft.transform(re, im);
    const rms = Math.sqrt(energy / FFT_SIZE);
    rmsSum += rms;
    rmsSqSum += rms * rms;

    // Spectral flux onset strength (log-compressed, low bins weighted for kick/percussion).
    // Also collect band energies for style detection.
    let flux = 0;
    for (let k = 1; k < half; k++) {
      const magSq = re[k] * re[k] + im[k] * im[k];
      const mag = Math.sqrt(magSq);
      const freqK = k * binHz;
      if (freqK < 150) lowBandEnergy += magSq;
      else if (freqK < 2000) midBandEnergy += magSq;
      else highBandEnergy += magSq;
      const logMag = Math.log1p(mag * 20);
      const diff = logMag - prevMag[k];
      if (diff > 0) flux += diff * (k < lowBinLimit ? 1.8 : 1);
      prevMag[k] = logMag;
    }
    onset[f] = flux;

    // Chromagram from prominent spectral peaks.
    if (rms > 0.002) {
      let maxMag = 0;
      for (let k = kLo; k <= kHi; k++) {
        const mag = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
        if (mag > maxMag) maxMag = mag;
      }
      const threshold = maxMag * 0.08;
      if (maxMag > 1e-4) {
        for (let k = kLo; k <= kHi; k++) {
          const mag = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
          if (mag < threshold) continue;
          const prevK = Math.sqrt(re[k - 1] * re[k - 1] + im[k - 1] * im[k - 1]);
          const nextK = Math.sqrt(re[k + 1] * re[k + 1] + im[k + 1] * im[k + 1]);
          if (!(mag >= prevK && mag >= nextK)) continue;
          // Parabolic interpolation for a more accurate peak frequency.
          const denom = prevK - 2 * mag + nextK;
          const delta = Math.abs(denom) > 1e-12 ? (0.5 * (prevK - nextK)) / denom : 0;
          const freq = (k + delta) * binHz;
          if (freq < 55 || freq > 2200) continue;
          const midi = 69 + 12 * Math.log2(freq / 440);
          const nearest = Math.round(midi);
          const dev = midi - nearest;
          const pc = ((nearest % 12) + 12) % 12;
          const weight = mag * Math.exp(-0.5 * Math.pow(dev / 0.3, 2));
          chroma[pc] += weight;
          // Low bass notes are a strong clue for the tonic, so track them separately.
          if (freq <= 165) bassChroma[pc] += weight;
        }
      }
    }
  }

  // ---------- Tempo (BPM) ----------
  const fps = sr / HOP_SIZE;

  // Remove local mean from onset envelope.
  const prefix = new Float64Array(frameCount + 1);
  for (let i = 0; i < frameCount; i++) prefix[i + 1] = prefix[i] + onset[i];
  const meanWin = Math.max(2, Math.round(fps * 0.6));
  const env = new Float32Array(frameCount);
  for (let i = 0; i < frameCount; i++) {
    const lo = Math.max(0, i - meanWin);
    const hi = Math.min(frameCount, i + meanWin + 1);
    const mean = (prefix[hi] - prefix[lo]) / (hi - lo);
    env[i] = Math.max(0, onset[i] - mean);
  }

  const minLag = Math.max(1, Math.floor((fps * 60) / 200)); // 200 BPM max
  const maxLag = Math.max(minLag + 1, Math.ceil((fps * 60) / 60)); // 60 BPM min
  const acfMax = maxLag * 3 + 2;
  const acf = new Float64Array(acfMax + 1);
  for (let i = 0; i < frameCount; i++) acf[0] += env[i] * env[i];
  acf[0] /= Math.max(frameCount, 1);
  for (let lag = 1; lag <= acfMax; lag++) {
    let sum = 0;
    const limit = frameCount - lag;
    for (let i = 0; i < limit; i++) sum += env[i] * env[i + lag];
    acf[lag] = limit > 0 ? sum / limit : 0;
  }

  // Smooth cubic interpolation of the autocorrelation. Straight-line interpolation
  // bends the peak between two frames and shifts the tempo (e.g. 128 -> 128.1).
  const acfAt = (lag: number): number => {
    if (lag <= 0 || lag >= acfMax) return 0;
    const i1 = Math.floor(lag);
    const t = lag - i1;
    const p0 = acf[Math.max(0, i1 - 1)];
    const p1 = acf[i1];
    const p2 = acf[Math.min(acfMax, i1 + 1)];
    const p3 = acf[Math.min(acfMax, i1 + 2)];
    const a3 = -0.5 * p0 + 1.5 * p1 - 1.5 * p2 + 0.5 * p3;
    const a2 = p0 - 2.5 * p1 + 2 * p2 - 0.5 * p3;
    const a1 = -0.5 * p0 + 0.5 * p2;
    return ((a3 * t + a2) * t + a1) * t + p1;
  };

  const scoreAtBpm = (bpmCandidate: number): number => {
    const lag = (60 * fps) / bpmCandidate;
    let score = acfAt(lag);
    score += 0.6 * acfAt(2 * lag);
    score += 0.4 * acfAt(3 * lag);
    // Gentle preference for common song tempos around 120 BPM (resolves half/double tempo).
    const prior = Math.exp(-0.5 * Math.pow(Math.log2(bpmCandidate / 120) / 0.85, 2));
    return score * prior;
  };

  const step = 0.05;
  const scoreValues: Array<{ bpm: number; score: number }> = [];
  let bestBpmRaw = 120;
  let bestScore = -1;
  for (let bpmCandidate = 60; bpmCandidate <= 200.001; bpmCandidate += step) {
    const score = scoreAtBpm(bpmCandidate);
    scoreValues.push({ bpm: bpmCandidate, score });
    if (score > bestScore) {
      bestScore = score;
      bestBpmRaw = bpmCandidate;
    }
  }

  // Locate the true peak between two grid steps (parabolic interpolation).
  let refinedBpm = bestBpmRaw;
  if (bestBpmRaw > 60 + step && bestBpmRaw < 200 - step) {
    const yPrev = scoreAtBpm(bestBpmRaw - step);
    const yNext = scoreAtBpm(bestBpmRaw + step);
    const denom = yPrev - 2 * bestScore + yNext;
    if (Math.abs(denom) > 1e-12) {
      const delta = (0.5 * (yPrev - yNext)) / denom;
      if (Math.abs(delta) <= 1) refinedBpm = bestBpmRaw + delta * step;
    }
  }
  // Short final search for a stable 0.01 BPM value.
  let refinedBest = scoreAtBpm(refinedBpm);
  for (let d = -0.05; d <= 0.0501; d += 0.01) {
    const cand = refinedBpm + d;
    if (cand < 60 || cand > 200) continue;
    const s = scoreAtBpm(cand);
    if (s > refinedBest) {
      refinedBest = s;
      refinedBpm = cand;
    }
  }

  // Prefer the faster pulse when the half-beat is also a real beat (e.g. 174 instead of
  // 87). Slow songs (e.g. 75 BPM) fail this check because there is no beat at the double
  // tempo, so they keep their real tempo.
  if (refinedBpm < 110) {
    const doubleBpm = refinedBpm * 2;
    if (doubleBpm <= 200) {
      const rawCorr = acfAt((60 * fps) / refinedBpm) / Math.max(acf[0], 1e-9);
      const doubleCorr = acfAt((60 * fps) / doubleBpm) / Math.max(acf[0], 1e-9);
      const doubleScore = scoreAtBpm(doubleBpm);
      if (doubleCorr >= Math.max(0.12, 0.6 * rawCorr) && doubleScore >= 0.75 * refinedBest) {
        // Refine the doubled tempo so the reported value stays accurate.
        let bestDouble = doubleBpm;
        let bestDoubleScore = doubleScore;
        for (let d = -0.5; d <= 0.5001; d += 0.05) {
          const cand = doubleBpm + d;
          if (cand < 60 || cand > 200) continue;
          const s = scoreAtBpm(cand);
          if (s > bestDoubleScore) {
            bestDoubleScore = s;
            bestDouble = cand;
          }
        }
        refinedBpm = bestDouble;
        refinedBest = bestDoubleScore;
      }
    }
  }

  // The second-best tempo must be re-checked against the final tempo (excluding its
  // half/double octaves) so confidence stays correct after a tempo fold.
  let secondScore = 0;
  for (const item of scoreValues) {
    if (Math.abs(item.bpm - refinedBpm) <= 4) continue;
    if (Math.abs(item.bpm - refinedBpm * 2) <= 4) continue;
    if (Math.abs(item.bpm - refinedBpm * 0.5) <= 4) continue;
    if (item.score > secondScore) secondScore = item.score;
  }

  let bpm = Math.round(refinedBpm * 10) / 10;
  // Most produced tracks sit on a whole tempo. Remove tiny measurement noise
  // (e.g. 127.9 or 128.1 for a 128 BPM track) but keep real fractional tempos.
  const wholeBpm = Math.round(bpm);
  if (Math.abs(bpm - wholeBpm) <= 0.35) bpm = wholeBpm;
  if (!Number.isFinite(bpm) || bpm <= 0) bpm = 120;

  const ratio = refinedBest / Math.max(secondScore, 1e-9);
  const strength = acfAt((60 * fps) / bpm) / Math.max(acf[0], 1e-9);
  const bpmConfidence: AnalysisConfidence =
    ratio >= 1.15 && strength >= 0.1 ? 'high' : ratio >= 1.04 && strength >= 0.04 ? 'medium' : 'low';

  // ---------- Key ----------
  // Combine full-range pitch energy with bass pitch energy (tonic clue),
  // then log-compress so one loud note or harmonic does not dominate.
  const chromaSum = chroma.reduce((s, v) => s + v, 0);
  const bassSum = bassChroma.reduce((s, v) => s + v, 0);
  const chromaTotal = chromaSum;
  const keyChroma = chroma.map((v, i) => {
    const combined = v / (chromaSum || 1) + (bassSum > 1e-6 ? 0.75 * (bassChroma[i] / bassSum) : 0);
    return Math.log1p(combined * 30);
  });
  let bestKeyRoot = 0;
  let bestIsMinor = false;
  let bestKeyCorr = -Infinity;
  let secondKeyCorr = -Infinity;
  let bestKeyShort = 'C';
  let bestCamelot = '8B';

  if (chromaTotal > 1e-6) {
    for (let root = 0; root < 12; root++) {
      const majorRot: number[] = [];
      const minorRot: number[] = [];
      for (let i = 0; i < 12; i++) {
        majorRot.push(MAJOR_PROFILE[(i - root + 12) % 12]);
        minorRot.push(MINOR_PROFILE[(i - root + 12) % 12]);
      }
      const majorCorr = pearson(keyChroma, majorRot);
      const minorCorr = pearson(keyChroma, minorRot);
      if (majorCorr > bestKeyCorr) {
        secondKeyCorr = bestKeyCorr;
        bestKeyCorr = majorCorr;
        bestKeyRoot = root;
        bestIsMinor = false;
      } else if (majorCorr > secondKeyCorr) {
        secondKeyCorr = majorCorr;
      }
      if (minorCorr > bestKeyCorr) {
        secondKeyCorr = bestKeyCorr;
        bestKeyCorr = minorCorr;
        bestKeyRoot = root;
        bestIsMinor = true;
      } else if (minorCorr > secondKeyCorr) {
        secondKeyCorr = minorCorr;
      }
    }
    bestKeyShort = `${NOTE_NAMES[bestKeyRoot]}${bestIsMinor ? 'm' : ''}`;
    bestCamelot = bestIsMinor ? CAMELOT_MINOR[bestKeyRoot] : CAMELOT_MAJOR[bestKeyRoot];
  }

  const keyGap = Number.isFinite(bestKeyCorr) ? bestKeyCorr - Math.max(secondKeyCorr, -1) : 0;
  const keyConfidence: AnalysisConfidence =
    chromaTotal <= 1e-6 ? 'low' : keyGap >= 0.08 ? 'high' : keyGap >= 0.03 ? 'medium' : 'low';

  // ---------- Style ----------
  const durationSec = mono.length / sr;
  let envSum = 0;
  for (let i = 0; i < frameCount; i++) envSum += env[i];
  const envMean = envSum / Math.max(frameCount, 1);
  let envVar = 0;
  for (let i = 0; i < frameCount; i++) {
    const d = env[i] - envMean;
    envVar += d * d;
  }
  const envStd = Math.sqrt(envVar / Math.max(frameCount, 1));
  const peakThresh = envMean + envStd;
  let peakCount = 0;
  for (let i = 1; i < frameCount - 1; i++) {
    if (env[i] > peakThresh && env[i] >= env[i - 1] && env[i] > env[i + 1]) peakCount++;
  }
  const onsetRate = peakCount / Math.max(durationSec, 0.5);
  const bandTotal = lowBandEnergy + midBandEnergy + highBandEnergy;
  const rmsMean = rmsSum / Math.max(frameCount, 1);
  const rmsVar = Math.max(0, rmsSqSum / Math.max(frameCount, 1) - rmsMean * rmsMean);
  const dynamics = Math.sqrt(rmsVar) / Math.max(rmsMean, 1e-6);
  const styleGuess = detectStyle({
    bpm,
    beatStrength: strength,
    bassRatio: bandTotal > 1e-12 ? lowBandEnergy / bandTotal : 0,
    midRatio: bandTotal > 1e-12 ? midBandEnergy / bandTotal : 0,
    highRatio: bandTotal > 1e-12 ? highBandEnergy / bandTotal : 0,
    onsetRate,
    dynamics,
  });

  return {
    bpm,
    bpmConfidence,
    key: `${NOTE_NAMES[bestKeyRoot]} ${bestIsMinor ? 'minor' : 'major'}`,
    keyShort: bestKeyShort,
    camelot: bestCamelot,
    keyConfidence,
    durationSeconds: monoInput.length / inputRate,
    style: styleGuess.style,
    styleConfidence: styleGuess.confidence,
  };
}

/**
 * Decode an audio File and return its BPM and musical key.
 * Works fully offline in the browser (uses the Web Audio API decoder).
 */
export async function analyzeAudioFile(file: File): Promise<AudioAnalysisResult> {
  const raw = await file.arrayBuffer();
  const AudioCtor: typeof AudioContext | undefined =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) {
    throw new Error('This browser does not support audio analysis.');
  }

  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioCtor();
  } catch {
    ctx = null;
  }

  try {
    let audioBuffer: AudioBuffer;
    if (ctx) {
      audioBuffer = await ctx.decodeAudioData(raw.slice(0));
    } else {
      throw new Error('Audio decoder is not available.');
    }

    const channels = audioBuffer.numberOfChannels;
    const length = audioBuffer.length;
    const mono = new Float32Array(length);
    for (let ch = 0; ch < channels; ch++) {
      const data = audioBuffer.getChannelData(ch);
      for (let i = 0; i < length; i++) mono[i] += data[i];
    }
    if (channels > 1) {
      for (let i = 0; i < length; i++) mono[i] /= channels;
    }

    const core = analyzeSamples(mono, audioBuffer.sampleRate);
    return {
      ...core,
      durationSeconds: audioBuffer.duration,
    };
  } catch (err) {
    if (err instanceof Error && /too short/i.test(err.message)) throw err;
    throw new Error('Could not read this audio file. Try MP3, WAV or M4A.');
  } finally {
    if (ctx && typeof ctx.close === 'function') {
      void ctx.close().catch(() => undefined);
    }
  }
}

export type RenamePattern =
  | 'original-key'
  | 'original-key-tempo'
  | 'key-original'
  | 'key-tempo-original'
  | 'tempo-key-original';

/** Naming preferences, same options as Mixed In Key's Rename Files settings. */
export const RENAME_PATTERNS: { id: RenamePattern; label: string }[] = [
  { id: 'original-key', label: 'Original Filename - Key' },
  { id: 'original-key-tempo', label: 'Original Filename - Key - Tempo (our preferred option)' },
  { id: 'key-original', label: 'Key - Original Filename' },
  { id: 'key-tempo-original', label: 'Key - Tempo - Original Filename' },
  { id: 'tempo-key-original', label: 'Tempo - Key - Original Filename' },
];

const KEY_TOKEN = '(?:1[0-2]|[1-9])[AB]';
const TEMPO_TOKEN = '[1-9]\\d{1,2}';

/**
 * Build a Mixed In Key style file name, e.g. "Song Name - 8A - 128.mp3".
 * Key parts that were added by an earlier run are removed first so names do not stack.
 */
export function buildRenamedFileName(
  fileName: string,
  bpm: number,
  camelotKey: string,
  pattern: RenamePattern = 'original-key-tempo'
): string {
  const dot = fileName.lastIndexOf('.');
  const ext = dot !== -1 ? fileName.slice(dot) : '';
  let base = dot !== -1 ? fileName.slice(0, dot) : fileName;

  // Remove previous Mixed In Key style suffix: " - 8A" or " - 8A - 128".
  base = base.replace(new RegExp(`\\s+-\\s+${KEY_TOKEN}(?:\\s+-\\s+${TEMPO_TOKEN})?$`), '');
  // Remove old SurLicense suffix: " [128 BPM, Am]".
  base = base.replace(/\s*\[\s*\d+(?:\.\d+)?\s*BPM\s*[-,|]?\s*[A-G][#b]?m?\s*\]\s*$/i, '');
  // Remove previous Mixed In Key style prefix: "8A - ", "8A - 128 - " or "128 - 8A - ".
  base = base.replace(
    new RegExp(`^(?:${KEY_TOKEN}|${TEMPO_TOKEN})\\s+-\\s+(?:${TEMPO_TOKEN}|${KEY_TOKEN})\\s+-\\s+`),
    ''
  );
  base = base.replace(new RegExp(`^(?:${KEY_TOKEN}|${TEMPO_TOKEN})\\s+-\\s+`), '');
  base = base.trim();
  if (!base) base = 'Track';

  const tempo = String(Math.round(bpm));
  const key = camelotKey.trim();
  switch (pattern) {
    case 'original-key':
      return `${base} - ${key}${ext}`;
    case 'key-original':
      return `${key} - ${base}${ext}`;
    case 'key-tempo-original':
      return `${key} - ${tempo} - ${base}${ext}`;
    case 'tempo-key-original':
      return `${tempo} - ${key} - ${base}${ext}`;
    case 'original-key-tempo':
    default:
      return `${base} - ${key} - ${tempo}${ext}`;
  }
}

async function getUniqueNameInDir(
  dir: FileSystemDirectoryHandle,
  desiredName: string,
  ignoreName: string
): Promise<string> {
  let candidate = desiredName;
  let counter = 1;
  while (true) {
    try {
      await dir.getFileHandle(candidate);
      // If the existing name is the file we are renaming, it is fine unless names differ.
      if (candidate === ignoreName) return candidate;
      const dot = desiredName.lastIndexOf('.');
      const base = dot !== -1 ? desiredName.slice(0, dot) : desiredName;
      const ext = dot !== -1 ? desiredName.slice(dot) : '';
      candidate = `${base} (${counter})${ext}`;
      counter++;
    } catch {
      return candidate;
    }
  }
}

/**
 * Rename a file inside its original folder (File System Access API).
 * Uses the browser's in-place move() when available (Chrome 111+). Older browsers fall back
 * to copying the file to the new name in the same folder and removing the old entry.
 * The copy is removed again if the old entry cannot be deleted, so no duplicate is left.
 */
export async function renameLocalFile(
  dir: FileSystemDirectoryHandle,
  fileHandle: FileSystemFileHandle,
  newName: string
): Promise<FileSystemFileHandle> {
  if (fileHandle.name === newName) return fileHandle;

  await ensureDirWritePermission(dir);

  const movable = fileHandle as FileSystemFileHandle & {
    move?: (name: string) => Promise<void>;
  };
  if (typeof movable.move === 'function') {
    await movable.move(newName);
    return dir.getFileHandle(newName);
  }

  const targetName = await getUniqueNameInDir(dir, newName, fileHandle.name);
  const file = await fileHandle.getFile();
  const destHandle = await dir.getFileHandle(targetName, { create: true });
  const writable = await destHandle.createWritable();
  await file.stream().pipeTo(writable);
  try {
    await dir.removeEntry(fileHandle.name);
  } catch (err) {
    // Keep no duplicate: remove the new copy when the original is still in the folder.
    try {
      await dir.removeEntry(targetName);
    } catch {
      // Ignore cleanup errors.
    }
    throw err;
  }
  return destHandle;
}

/** Check the current write access of a folder without asking the user. */
export async function hasDirWritePermission(dir: FileSystemDirectoryHandle): Promise<boolean> {
  const permHandle = dir as unknown as {
    queryPermission?: (opts: { mode: 'readwrite' }) => Promise<PermissionState>;
  };
  if (!permHandle.queryPermission) return true;
  try {
    return (await permHandle.queryPermission({ mode: 'readwrite' })) === 'granted';
  } catch {
    return false;
  }
}

/** Ask for write access so files can be renamed in the folder. Must run from a click. */
export async function ensureDirWritePermission(dir: FileSystemDirectoryHandle): Promise<void> {
  const permHandle = dir as unknown as {
    queryPermission?: (opts: { mode: 'readwrite' }) => Promise<PermissionState>;
    requestPermission?: (opts: { mode: 'readwrite' }) => Promise<PermissionState>;
  };
  if (permHandle.queryPermission) {
    let state = await permHandle.queryPermission({ mode: 'readwrite' });
    if (state !== 'granted' && permHandle.requestPermission) {
      state = await permHandle.requestPermission({ mode: 'readwrite' });
    }
    if (state !== 'granted') {
      throw new Error('Folder write permission was not granted.');
    }
  }
}

/**
 * Move a file into a subfolder of its current folder (File System Access API).
 * The subfolder is created when it does not exist. The file can get a new name on the way.
 * If the parent folder already is the target folder, only the name is applied.
 */
export async function moveLocalFileToFolder(
  dir: FileSystemDirectoryHandle,
  fileHandle: FileSystemFileHandle,
  folderName: string,
  newName?: string
): Promise<{ dirHandle: FileSystemDirectoryHandle; fileHandle: FileSystemFileHandle }> {
  const desiredRaw = newName || fileHandle.name;
  const desired = desiredRaw.replace(/[\\/:*?"<>|]/g, '-').trim() || 'Track';
  if (dir.name === folderName && desired === fileHandle.name) {
    return { dirHandle: dir, fileHandle };
  }
  await ensureDirWritePermission(dir);
  const targetDir = await dir.getDirectoryHandle(folderName, { create: true });
  const targetName = await getUniqueNameInDir(targetDir, desired, '');
  const file = await fileHandle.getFile();
  const destHandle = await targetDir.getFileHandle(targetName, { create: true });
  const writable = await destHandle.createWritable();
  await file.stream().pipeTo(writable);
  await dir.removeEntry(fileHandle.name);
  return { dirHandle: targetDir, fileHandle: destHandle };
}
