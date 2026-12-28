// Live BPM detection from microphone energy frames.
// Pure logic so it can be tested without a microphone.

export interface LiveTempoEstimate {
  /** Smoothed tempo to show on screen (null when no clear beat is found). */
  bpm: number | null;
  /** Latest raw tempo estimate before smoothing. */
  rawBpm: number | null;
  /** 0..1, higher means the beat is clearer. */
  confidence: number;
  /** True when the last few estimates agree. */
  stable: boolean;
}

export interface LiveAudioFrame {
  /** RMS of the full signal (0..1). */
  full: number;
  /** RMS of the low band (below about 150 Hz: kick and bass). */
  low: number;
  /** RMS of the high band (above about 150 Hz: snare, hats, vocals). */
  high: number;
}

export const LIVE_MIN_BPM = 60;
export const LIVE_MAX_BPM = 200;
export const ONSET_WORKLET_NAME = 'surlicense-onset';
const LOW_BAND_HZ = 150;
const HISTORY_SIZE = 5;
/** Number of weak estimates in a row before the shown BPM is cleared. */
const WEAK_LIMIT = 6;
/** Number of octave-disagreeing estimates in a row before a real tempo change is accepted. */
const FOLD_LIMIT = 8;

/** Audio worklet code (loaded from a blob). Posts the RMS of the full, low and high band every 512 samples. */
export const ONSET_WORKLET_SOURCE = `
class SurLicenseOnsetProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sum = 0;
    this.sumLow = 0;
    this.sumHigh = 0;
    this.count = 0;
    this.lowState = 0;
    this.alpha = 1 - Math.exp(-2 * Math.PI * ${LOW_BAND_HZ} / sampleRate);
  }
  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (!input) return true;
    for (let i = 0; i < input.length; i++) {
      const x = input[i];
      this.lowState += this.alpha * (x - this.lowState);
      const high = x - this.lowState;
      this.sum += x * x;
      this.sumLow += this.lowState * this.lowState;
      this.sumHigh += high * high;
    }
    this.count += input.length;
    if (this.count >= 512) {
      const inv = 1 / this.count;
      this.port.postMessage({
        full: Math.sqrt(this.sum * inv),
        low: Math.sqrt(this.sumLow * inv),
        high: Math.sqrt(this.sumHigh * inv),
      });
      this.sum = 0;
      this.sumLow = 0;
      this.sumHigh = 0;
      this.count = 0;
    }
    return true;
  }
}
registerProcessor('${ONSET_WORKLET_NAME}', SurLicenseOnsetProcessor);
`;

export class LiveBpmDetector {
  private readonly fps: number;
  private readonly maxFrames: number;
  private readonly computeEvery: number;
  private buffer: number[] = [];
  private prevFull = 0;
  private prevLow = 0;
  private prevHigh = 0;
  private hasPrev = false;
  private frameCounter = 0;
  private targetBpm = 120;
  private history: number[] = [];
  private foldCount = 0;
  private weakCount = 0;
  private lastEstimate: LiveTempoEstimate = { bpm: null, rawBpm: null, confidence: 0, stable: false };

  /**
   * @param fps frames per second of pushRms/pushFrame calls (sampleRate / 512).
   * @param windowSeconds how many seconds of onsets are used for one estimate.
   */
  constructor(fps: number, windowSeconds = 6) {
    this.fps = Math.max(20, fps);
    this.maxFrames = Math.ceil(this.fps * windowSeconds);
    this.computeEvery = Math.max(1, Math.round(this.fps * 0.2));
  }

  /** Target tempo helps resolve half/double tempo (e.g. 70 vs 140 BPM). */
  setTargetBpm(bpm: number): void {
    this.targetBpm = Math.min(LIVE_MAX_BPM, Math.max(LIVE_MIN_BPM, bpm));
  }

  reset(): void {
    this.buffer = [];
    this.prevFull = 0;
    this.prevLow = 0;
    this.prevHigh = 0;
    this.hasPrev = false;
    this.frameCounter = 0;
    this.history = [];
    this.foldCount = 0;
    this.weakCount = 0;
    this.lastEstimate = { bpm: null, rawBpm: null, confidence: 0, stable: false };
  }

  /** Feed only one RMS level (full band). Kept for simple inputs and tests. */
  pushRms(rms: number): LiveTempoEstimate {
    return this.pushFrame({ full: rms, low: rms, high: rms });
  }

  /** Feed the RMS of the full, low and high band. Returns the current estimate. */
  pushFrame(frame: LiveAudioFrame): LiveTempoEstimate {
    const full = Number.isFinite(frame.full) ? Math.max(0, frame.full) : 0;
    const low = Number.isFinite(frame.low) ? Math.max(0, frame.low) : full;
    const high = Number.isFinite(frame.high) ? Math.max(0, frame.high) : full;
    // Log energy: a small jump at low volume counts as much as a small jump at high volume.
    const eFull = Math.log1p(full * 400);
    const eLow = Math.log1p(low * 400);
    const eHigh = Math.log1p(high * 400);
    let onset = 0;
    if (this.hasPrev) {
      const dFull = Math.max(0, eFull - this.prevFull - 0.02);
      const dLow = Math.max(0, eLow - this.prevLow - 0.02);
      const dHigh = Math.max(0, eHigh - this.prevHigh - 0.02);
      // Kick and bass (low band) mark the beat in most songs. High band gets less weight,
      // so fast hats and vocals do not pull the tempo to double speed.
      onset = dFull + 0.8 * dLow + 0.2 * dHigh;
    }
    this.prevFull = eFull;
    this.prevLow = eLow;
    this.prevHigh = eHigh;
    this.hasPrev = true;
    this.buffer.push(onset);
    if (this.buffer.length > this.maxFrames) this.buffer.shift();
    this.frameCounter++;
    const minFrames = Math.ceil(this.fps * 2.0);
    if (this.buffer.length >= minFrames && this.frameCounter % this.computeEvery === 0) {
      this.compute();
    }
    return this.lastEstimate;
  }

  private weak(): void {
    this.weakCount++;
    if (this.weakCount >= WEAK_LIMIT) {
      this.history = [];
      this.foldCount = 0;
      this.lastEstimate = { bpm: null, rawBpm: null, confidence: 0, stable: false };
    }
  }

  private compute(): void {
    const fps = this.fps;
    const buffer = this.buffer;
    const n = buffer.length;

    let mean = 0;
    for (let i = 0; i < n; i++) mean += buffer[i];
    mean /= n;
    const env = new Float64Array(n);
    let energy0 = 0;
    for (let i = 0; i < n; i++) {
      env[i] = buffer[i] - mean;
      energy0 += env[i] * env[i];
    }
    energy0 /= n;
    if (energy0 < 1e-5) {
      this.weak();
      return;
    }

    const maxLag = Math.min(n - 3, Math.ceil((60 * fps) / LIVE_MIN_BPM));
    const maxAcfLag = Math.min(n - 3, Math.floor(maxLag * 4 + 2));
    if (maxLag < 2) return;
    const acf = new Float64Array(maxAcfLag + 1);
    for (let lag = 1; lag <= maxAcfLag; lag++) {
      let sum = 0;
      let e1 = 0;
      let e2 = 0;
      const limit = n - lag;
      for (let i = 0; i < limit; i++) {
        const a = env[i];
        const b = env[i + lag];
        sum += a * b;
        e1 += a * a;
        e2 += b * b;
      }
      const den = Math.sqrt(e1 * e2);
      acf[lag] = den > 1e-12 ? sum / den : 0;
    }

    const acfAt = (lag: number): number => {
      if (lag <= 0 || lag >= maxAcfLag) return 0;
      const i0 = Math.floor(lag);
      const frac = lag - i0;
      return acf[i0] * (1 - frac) + acf[Math.min(i0 + 1, maxAcfLag)] * frac;
    };

    const harmonicWeights = [1, 0.5, 0.3, 0.2];
    const scoreAtBpm = (bpm: number): number => {
      const lag = (60 * fps) / bpm;
      let score = 0;
      let weightSum = 0;
      for (let k = 1; k <= 4; k++) {
        const l = lag * k;
        if (l >= maxAcfLag) break;
        const w = harmonicWeights[k - 1];
        score += w * acfAt(l);
        weightSum += w;
      }
      if (weightSum <= 0) return 0;
      score /= weightSum;
      // Gentle pull toward the target tempo so half/double tempo is resolved.
      const prior = Math.exp(-0.5 * Math.pow(Math.log2(bpm / this.targetBpm) / 0.6, 2));
      return score * prior;
    };

    let bestBpm = 120;
    let bestScore = -Infinity;
    const coarse: Array<{ bpm: number; score: number }> = [];
    for (let bpm = LIVE_MIN_BPM; bpm <= LIVE_MAX_BPM + 0.001; bpm += 0.5) {
      const score = scoreAtBpm(bpm);
      coarse.push({ bpm, score });
      if (score > bestScore) {
        bestScore = score;
        bestBpm = bpm;
      }
    }
    // Fine refine around the best coarse tempo.
    for (
      let bpm = Math.max(LIVE_MIN_BPM, bestBpm - 0.5);
      bpm <= Math.min(LIVE_MAX_BPM, bestBpm + 0.5) + 0.001;
      bpm += 0.05
    ) {
      const score = scoreAtBpm(bpm);
      if (score > bestScore) {
        bestScore = score;
        bestBpm = bpm;
      }
    }
    // Extra-fine refine (0.01 BPM) so the reported tempo is not stuck on a 0.05 grid.
    for (
      let bpm = Math.max(LIVE_MIN_BPM, bestBpm - 0.2);
      bpm <= Math.min(LIVE_MAX_BPM, bestBpm + 0.2) + 0.0001;
      bpm += 0.01
    ) {
      const score = scoreAtBpm(bpm);
      if (score > bestScore) {
        bestScore = score;
        bestBpm = bpm;
      }
    }

    let rawCorr = acfAt((60 * fps) / bestBpm);
    // Prefer the faster pulse when the half-beat is also a real beat (e.g. 174 instead of 87).
    // Slow songs (70 BPM) do not pass this check because the half-beat is not a beat.
    if (bestBpm < 110) {
      const doubleBpm = bestBpm * 2;
      if (doubleBpm <= LIVE_MAX_BPM) {
        const doubleCorr = acfAt((60 * fps) / doubleBpm);
        const doubleScore = scoreAtBpm(doubleBpm);
        if (doubleCorr >= Math.max(0.2, 0.35 * rawCorr) && doubleScore >= 0.5 * bestScore) {
          bestBpm = doubleBpm;
          bestScore = doubleScore;
          rawCorr = doubleCorr;
        }
      }
    }
    // Random noise can give a small random peak. The peak must stand out from noise
    // (which falls as the window gets longer) and repeat at 2x and 3x the beat period.
    const minCorr = Math.max(0.12, 4 / Math.sqrt(n));
    const bestLag = (60 * fps) / bestBpm;
    const support = 0.5 * (acfAt(2 * bestLag) + acfAt(3 * bestLag));
    if (rawCorr < minCorr || support < 0.35 * rawCorr) {
      this.weak();
      return;
    }

    // Second best tempo that is not a simple multiple of the best one.
    const near = (value: number, target: number): boolean => Math.abs(value - target) / target < 0.06;
    let secondScore = -Infinity;
    for (const item of coarse) {
      if (Math.abs(item.bpm - bestBpm) <= 4) continue;
      if (near(item.bpm, bestBpm * 2) || near(item.bpm, bestBpm * 0.5)) continue;
      if (near(item.bpm, bestBpm * 3) || near(item.bpm, bestBpm / 3)) continue;
      if (item.score > secondScore) secondScore = item.score;
    }
    if (secondScore === -Infinity) secondScore = 0;
    const ratio = bestScore / Math.max(secondScore, 1e-9);
    if (ratio < 1.02) {
      this.weak();
      return;
    }
    let confidence = Math.max(0, Math.min(1, (ratio - 1.02) / 0.3));
    confidence *= Math.max(0, Math.min(1, rawCorr / 0.3));

    // Octave lock: stop the result from jumping between e.g. 70 and 140 every frame.
    let candidate = bestBpm;
    if (this.history.length >= 2) {
      const sortedHist = [...this.history].sort((a, b) => a - b);
      const recentMedian = sortedHist[Math.floor(sortedHist.length / 2)];
      let foldedTo: number | null = null;
      for (const f of [0.5, 2]) {
        const folded = bestBpm * f;
        if (folded < LIVE_MIN_BPM || folded > LIVE_MAX_BPM) continue;
        if (Math.abs(folded - recentMedian) / recentMedian >= 0.06) continue;
        const foldedCorr = acfAt((60 * fps) / folded);
        if (foldedCorr >= Math.max(0.12, 0.65 * rawCorr)) {
          foldedTo = folded;
          break;
        }
      }
      if (foldedTo != null) {
        this.foldCount++;
        if (this.foldCount >= FOLD_LIMIT) {
          // The tempo really changed by an octave. Accept the new value.
          this.history = [];
          this.foldCount = 0;
          candidate = bestBpm;
        } else {
          candidate = foldedTo;
        }
      } else {
        this.foldCount = 0;
      }
    }

    this.weakCount = 0;
    this.history.push(candidate);
    if (this.history.length > HISTORY_SIZE) this.history.shift();
    const sorted = [...this.history].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const spread = sorted[sorted.length - 1] - sorted[0];
    const stable = this.history.length >= 3 && spread <= Math.max(1.2, median * 0.02);

    const snapBpm = (value: number): number => {
      const nearest = Math.round(value);
      if (Math.abs(value - nearest) <= 0.35) if (Math.abs(value - nearest) <= 0.35) return nearest;
      return Math.round(value * 10) / 10;
    };
    this.lastEstimate = {
      bpm: snapBpm(median),
      rawBpm: snapBpm(bestBpm),
      confidence,
      stable,
    };
  }
}
