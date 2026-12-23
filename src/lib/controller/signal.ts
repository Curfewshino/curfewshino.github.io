import type { SignalBatch, SignalEvent } from './protocol';
import { SW_COUNT } from './settings';

export type BurstKind = 'press' | 'release' | 'dropout' | 'glitch';

export interface BounceBurst {
  swIndex: number;
  kind: BurstKind;
  initialRaw: boolean;
  initialCooked: boolean;
  startTsUs: number;
  lastRawTsUs: number;
  bounceDurationMs: number;
  bounceEdges: number;
  events: Array<{
    dtUs: number;
    raw: boolean;
    cooked: boolean;
    rawChanged: boolean;
    cookedChanged: boolean;
  }>;
}

export interface ButtonSignalStats {
  swIndex: number;
  raw: boolean;
  cooked: boolean;
  transitions: number;
  pressCount: number;
  releaseCount: number;
  holdDropouts: number;
  lastBounceMs: number;
  maxBounceMs: number;
  p95BounceMs: number;
  p95PressMs: number;
  p95ReleaseMs: number;
  maxPressMs: number;
  maxReleaseMs: number;
  maxDropoutMs: number;
  lastBounceEdges: number;
  maxBounceEdges: number;
  totalBounceEdges: number;
  pressSamples: number[];
  releaseSamples: number[];
  recentEvents: SignalEvent[];
  activeBurst: BounceBurst | null;
  lastBurst: BounceBurst | null;
  worstBurst: BounceBurst | null;
}

// 8 ms quiet plateau separates real mechanical chatter from the next human press/release
const BURST_GAP_US = 8_000;
const BURST_CAPTURE_WINDOW_US = 60_000;
const HOLD_DROPOUT_MAX_MS = 5.0;
const RECENT_HISTORY_US = 2_500_000;
const MAX_RECENT_EVENTS = 256;
const MAX_SAMPLES = 64;

function u32Diff(later: number, earlier: number): number {
  return (later - earlier) >>> 0;
}

function calcPercentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return sorted[idx];
}

export function effectiveBounceMs(btn: ButtonSignalStats): number {
  const combinedCount = btn.pressSamples.length + btn.releaseSamples.length;
  const base = combinedCount >= 4 ? btn.p95BounceMs : btn.maxBounceMs;
  return Math.max(base, btn.maxDropoutMs);
}

export function recommendedDebounceMs(bounceMs: number): number {
  if (bounceMs <= 0) return 3;
  const target = bounceMs * 1.2 + 1.5;
  return Math.min(30, Math.max(3, Math.ceil(target * 2) / 2));
}

function createEmptyButtonStats(swIndex: number): ButtonSignalStats {
  return {
    swIndex,
    raw: false,
    cooked: false,
    transitions: 0,
    pressCount: 0,
    releaseCount: 0,
    holdDropouts: 0,
    lastBounceMs: 0,
    maxBounceMs: 0,
    p95BounceMs: 0,
    p95PressMs: 0,
    p95ReleaseMs: 0,
    maxPressMs: 0,
    maxReleaseMs: 0,
    maxDropoutMs: 0,
    lastBounceEdges: 0,
    maxBounceEdges: 0,
    totalBounceEdges: 0,
    pressSamples: [],
    releaseSamples: [],
    recentEvents: [],
    activeBurst: null,
    lastBurst: null,
    worstBurst: null,
  };
}

export class SignalAnalyzer {
  readonly buttons: ButtonSignalStats[] = Array.from({ length: SW_COUNT }, (_, i) =>
    createEmptyButtonStats(i),
  );
  nowUs = 0;
  overflowCount = 0;
  lastActiveButton: number | null = null;

  reset(): void {
    for (let i = 0; i < SW_COUNT; i++) {
      const prevRaw = this.buttons[i].raw;
      const prevCooked = this.buttons[i].cooked;
      this.buttons[i] = createEmptyButtonStats(i);
      this.buttons[i].raw = prevRaw;
      this.buttons[i].cooked = prevCooked;
    }
    this.overflowCount = 0;
  }

  ingest(batch: SignalBatch): number[] {
    this.nowUs = batch.nowUs;
    if (batch.overflow) {
      this.overflowCount++;
    }

    const touched = new Set<number>();

    for (const ev of batch.events) {
      if (ev.swIndex < 0 || ev.swIndex >= SW_COUNT) continue;
      const btn = this.buttons[ev.swIndex];
      btn.recentEvents.push(ev);
      if (btn.recentEvents.length > MAX_RECENT_EVENTS) {
        btn.recentEvents.splice(0, btn.recentEvents.length - MAX_RECENT_EVENTS);
      }

      if (ev.rawChanged) {
        touched.add(ev.swIndex);
        this.lastActiveButton = ev.swIndex;
        this.ingestRawEdge(btn, ev);
      } else if (ev.cookedChanged) {
        this.ingestCookedEdge(btn, ev);
      }

      btn.raw = ev.raw;
      btn.cooked = ev.cooked;
    }

    // Sync live levels and finalize bursts that have been quiet for BURST_GAP_US
    for (let i = 0; i < SW_COUNT; i++) {
      const btn = this.buttons[i];
      btn.raw = ((batch.rawMask >> i) & 1) !== 0;
      btn.cooked = ((batch.cookedMask >> i) & 1) !== 0;

      if (btn.activeBurst) {
        const quietUs = u32Diff(batch.nowUs, btn.activeBurst.lastRawTsUs);
        if (quietUs > BURST_GAP_US && quietUs < 0x80000000) {
          this.finalizeBurst(btn);
        }
      }

      // Trim rolling sparkline history beyond RECENT_HISTORY_US
      while (btn.recentEvents.length > 0) {
        const age = u32Diff(batch.nowUs, btn.recentEvents[0].tsUs);
        if (age > RECENT_HISTORY_US && age < 0x80000000) {
          btn.recentEvents.shift();
        } else {
          break;
        }
      }
    }

    return Array.from(touched);
  }

  private ingestRawEdge(btn: ButtonSignalStats, ev: SignalEvent): void {
    const burst = btn.activeBurst;
    if (burst) {
      const gapUs = u32Diff(ev.tsUs, burst.lastRawTsUs);
      if (gapUs <= BURST_GAP_US) {
        const dtUs = u32Diff(ev.tsUs, burst.startTsUs);
        burst.lastRawTsUs = ev.tsUs;
        burst.bounceEdges++;
        burst.bounceDurationMs = dtUs / 1000;
        burst.events.push({
          dtUs,
          raw: ev.raw,
          cooked: ev.cooked,
          rawChanged: true,
          cookedChanged: ev.cookedChanged,
        });
        this.classifyBurst(burst);
        this.updateLiveBurstMetrics(btn, burst);
        return;
      }
      this.finalizeBurst(btn);
    }

    const initialRaw = !ev.raw;
    const initialCooked = ev.cookedChanged ? !ev.cooked : ev.cooked;
    const nextBurst: BounceBurst = {
      swIndex: btn.swIndex,
      kind: ev.raw ? 'press' : 'release',
      initialRaw,
      initialCooked,
      startTsUs: ev.tsUs,
      lastRawTsUs: ev.tsUs,
      bounceDurationMs: 0,
      bounceEdges: 0,
      events: [
        {
          dtUs: 0,
          raw: ev.raw,
          cooked: ev.cooked,
          rawChanged: true,
          cookedChanged: ev.cookedChanged,
        },
      ],
    };
    btn.activeBurst = nextBurst;
    btn.lastBurst = nextBurst;
    this.updateLiveBurstMetrics(btn, nextBurst);
  }

  private ingestCookedEdge(btn: ButtonSignalStats, ev: SignalEvent): void {
    const target = btn.activeBurst ?? btn.lastBurst;
    if (!target) return;
    const dtUs = u32Diff(ev.tsUs, target.startTsUs);
    if (dtUs <= BURST_CAPTURE_WINDOW_US) {
      target.events.push({
        dtUs,
        raw: ev.raw,
        cooked: ev.cooked,
        rawChanged: false,
        cookedChanged: true,
      });
    }
  }

  private classifyBurst(burst: BounceBurst): void {
    const lastRawEvent = [...burst.events].reverse().find((e) => e.rawChanged);
    if (!lastRawEvent) return;
    if (lastRawEvent.raw === burst.initialRaw) {
      if (burst.initialRaw && burst.bounceDurationMs <= HOLD_DROPOUT_MAX_MS) {
        burst.kind = 'dropout';
      } else {
        burst.kind = 'glitch';
      }
    } else {
      burst.kind = lastRawEvent.raw ? 'press' : 'release';
    }
  }

  private updateLiveBurstMetrics(btn: ButtonSignalStats, burst: BounceBurst): void {
    this.classifyBurst(burst);
    if (burst.kind === 'glitch') return;

    btn.lastBounceMs = burst.bounceDurationMs;
    btn.lastBounceEdges = burst.bounceEdges;
    if (burst.kind === 'press' || burst.kind === 'release') {
      if (burst.bounceDurationMs > btn.maxBounceMs) {
        btn.maxBounceMs = burst.bounceDurationMs;
        btn.worstBurst = burst;
      } else if (!btn.worstBurst) {
        btn.worstBurst = burst;
      }
      if (burst.bounceEdges > btn.maxBounceEdges) {
        btn.maxBounceEdges = burst.bounceEdges;
      }
    }
  }

  private finalizeBurst(btn: ButtonSignalStats): void {
    const burst = btn.activeBurst;
    if (!burst) return;
    this.classifyBurst(burst);

    if (burst.kind === 'press' || burst.kind === 'release') {
      btn.transitions++;
      btn.totalBounceEdges += burst.bounceEdges;
      btn.lastBounceMs = burst.bounceDurationMs;
      btn.lastBounceEdges = burst.bounceEdges;
      btn.lastBurst = burst;

      if (burst.kind === 'press') {
        btn.pressCount++;
        btn.pressSamples.push(burst.bounceDurationMs);
        if (btn.pressSamples.length > MAX_SAMPLES) btn.pressSamples.shift();
        if (burst.bounceDurationMs > btn.maxPressMs) btn.maxPressMs = burst.bounceDurationMs;
        btn.p95PressMs = calcPercentile(btn.pressSamples, 0.95);
      } else {
        btn.releaseCount++;
        btn.releaseSamples.push(burst.bounceDurationMs);
        if (btn.releaseSamples.length > MAX_SAMPLES) btn.releaseSamples.shift();
        if (burst.bounceDurationMs > btn.maxReleaseMs) btn.maxReleaseMs = burst.bounceDurationMs;
        btn.p95ReleaseMs = calcPercentile(btn.releaseSamples, 0.95);
      }

      const allSamples = [...btn.pressSamples, ...btn.releaseSamples];
      btn.p95BounceMs = calcPercentile(allSamples, 0.95);
      if (burst.bounceDurationMs >= btn.maxBounceMs || !btn.worstBurst) {
        btn.maxBounceMs = Math.max(btn.maxBounceMs, burst.bounceDurationMs);
        btn.worstBurst = burst;
      }
      if (burst.bounceEdges > btn.maxBounceEdges) {
        btn.maxBounceEdges = burst.bounceEdges;
      }
    } else if (burst.kind === 'dropout') {
      btn.holdDropouts++;
      if (burst.bounceDurationMs > btn.maxDropoutMs) {
        btn.maxDropoutMs = burst.bounceDurationMs;
      }
      btn.lastBurst = burst;
    }

    btn.activeBurst = null;
  }
}
