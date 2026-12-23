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

export const LIVE_MIN_BPM = 60;
export const LIVE_MAX_BPM = 200;

export const ONSET_WORKLET_NAME = 'surlicense-onset';

/** Audio worklet code (loaded from a blob). Posts RMS of every 512 samples. */
export const ONSET_WORKLET_SOURCE = `
class SurLicenseOnsetProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sum = 0;
    this.count = 0;
  }
  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (!input) return true;
    for (let i = 0; i < input.length; i++) {
      this.sum += input[i] * input[i];
    }
    this.count += input.length;
    if (this.count >= 512) {
      this.port.postMessage(this.sum / this.count);
      this.sum = 0;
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
  private prevLogEnergy = 0;
  private hasPrev = false;
  private frameCounter = 0;
  private targetBpm = 120;
  private history: number[] = [];
  private lastEstimate: LiveTempoEstimate = { bpm: null, rawBpm: null, confidence: 0, stable: false };

  /**
   * @param fps frames per second of pushRms calls (sampleRate / 512).
   * @param windowSeconds how many seconds of onsets are used for one estimate.
   */
  constructor(fps: number, windowSeconds = 8) {
    this.fps = Math.max(20, fps);
    this.maxFrames = Math.ceil(this.fps * windowSeconds);
    this.computeEvery = Math.max(1, Math.round(this.fps * 0.35));
  }

  /** Target tempo helps resolve half/double tempo (e.g. 70 vs 140 BPM). */
  setTargetBpm(bpm: number): void {
    this.targetBpm = Math.min(LIVE_MAX_BPM, Math.max(LIVE_MIN_BPM, bpm));
  }

  reset(): void {
    this.buffer = [];
    this.prevLogEnergy = 0;
    this.hasPrev = false;
    this.frameCounter = 0;
    this.history = [];
    this.lastEstimate = { bpm: null, rawBpm: null, confidence: 0, stable: false };
  }

  /** Feed the RMS level of one audio block. Returns the current estimate. */
  pushRms(rms: number): LiveTempoEstimate {
    const e = Math.log1p(Math.max(0, rms) * 200);
    const diff = this.hasPrev ? e - this.prevLogEnergy : 0;
    this.prevLogEnergy = e;
    this.hasPrev = true;
    // Positive energy jumps are beat onsets. Small jumps are just noise.
    const onset = diff > 0.02 ? diff : 0;
    this.buffer.push(onset);
    if (this.buffer.length > this.maxFrames) this.buffer.shift();
    this.frameCounter++;
    const minFrames = Math.ceil(this.fps * 2.5);
    if (this.buffer.length >= minFrames && this.frameCounter % this.computeEvery === 0) {
      this.compute();
    }
    return this.lastEstimate;
  }

  private clearEstimate(): void {
    this.history = [];
    this.lastEstimate = { bpm: null, rawBpm: null, confidence: 0, stable: false };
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
      this.clearEstimate();
      return;
    }

    const maxLag = Math.min(n - 2, Math.ceil((60 * fps) / LIVE_MIN_BPM));
    const maxAcfLag = Math.min(n - 2, maxLag * 3 + 2);
    if (maxLag < 2) return;
    const acf = new Float64Array(maxAcfLag + 1);
    for (let lag = 1; lag <= maxAcfLag; lag++) {
      let sum = 0;
      const limit = n - lag;
      for (let i = 0; i < limit; i++) sum += env[i] * env[i + lag];
      acf[lag] = limit > 0 ? sum / limit / energy0 : 0;
    }

    const acfAt = (lag: number): number => {
      if (lag <= 0 || lag >= maxAcfLag) return 0;
      const i0 = Math.floor(lag);
      const frac = lag - i0;
      return acf[i0] * (1 - frac) + acf[Math.min(i0 + 1, maxAcfLag)] * frac;
    };

    const scoreAtBpm = (bpm: number): number => {
      const lag = (60 * fps) / bpm;
      let score = acfAt(lag);
      score += 0.6 * acfAt(2 * lag);
      score += 0.35 * acfAt(3 * lag);
      // Gentle pull toward the target tempo so half/double tempo is resolved.
      const prior = Math.exp(-0.5 * Math.pow(Math.log2(bpm / this.targetBpm) / 0.75, 2));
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

    let secondScore = 0;
    for (const item of coarse) {
      if (Math.abs(item.bpm - bestBpm) <= 4) continue;
      if (item.score > secondScore) secondScore = item.score;
    }

    const rawCorr = acfAt((60 * fps) / bestBpm);
    const ratio = bestScore / Math.max(secondScore, 1e-9);
    if (rawCorr < 0.04 || ratio < 1.02) {
      this.clearEstimate();
      return;
    }
    let confidence = Math.max(0, Math.min(1, (ratio - 1.0) / 0.35));
    confidence *= Math.max(0, Math.min(1, rawCorr / 0.15));

    this.history.push(bestBpm);
    if (this.history.length > 7) this.history.shift();
    const sorted = [...this.history].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const spread = sorted[sorted.length - 1] - sorted[0];
    const stable = this.history.length >= 4 && spread <= Math.max(1.2, median * 0.02);

    this.lastEstimate = {
      bpm: Math.round(median * 10) / 10,
      rawBpm: Math.round(bestBpm * 10) / 10,
      confidence,
      stable,
    };
  }
}
