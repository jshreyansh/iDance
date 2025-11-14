import { GREEN_THRESHOLD_MS, YELLOW_THRESHOLD_MS } from "./constants"
import type { AccuracyBucket, BeatEvent, GestureMotionEvent, RhythmScoreSnapshot } from "./types"

type ScoreListener = (
  snapshot: RhythmScoreSnapshot,
  payload: { bucket: AccuracyBucket; deltaMs: number; beat?: BeatEvent; tapBeat?: BeatEvent },
) => void

const DEFAULT_SCORE: RhythmScoreSnapshot = {
  totalGestures: 0,
  scoredGestures: 0,
  greens: 0,
  yellows: 0,
  reds: 0,
  combo: 0,
  maxCombo: 0,
  averageMsError: 0,
  accuracyPercent: 0,
}

export class RhythmEvaluator {
  private beatHistory: BeatEvent[] = []
  private score: RhythmScoreSnapshot = { ...DEFAULT_SCORE }
  private listeners = new Set<ScoreListener>()

  constructor(private windowMs = YELLOW_THRESHOLD_MS) {}

  registerBeat(event: BeatEvent) {
    this.beatHistory.push(event)
    if (this.beatHistory.length > 128) {
      this.beatHistory.splice(0, this.beatHistory.length - 128)
    }
  }

  registerGesture(event: GestureMotionEvent) {
    this.score.totalGestures += 1
    const nearestBeat = this.findNearestBeat(event.timestamp)
    const tapBeat = event.approximateBeat
    if (!nearestBeat) {
      this.dispatch("miss", this.score, undefined, undefined, tapBeat)
      return
    }

    const deltaMs = Math.abs(event.timestamp - nearestBeat.scheduledTime)

    let bucket: AccuracyBucket = "miss"
    if (deltaMs <= GREEN_THRESHOLD_MS) {
      bucket = "green"
      this.score.greens += 1
      this.score.combo += 1
    } else if (deltaMs <= YELLOW_THRESHOLD_MS) {
      bucket = "yellow"
      this.score.yellows += 1
      this.score.combo = 0
    } else if (deltaMs <= this.windowMs) {
      bucket = "red"
      this.score.reds += 1
      this.score.combo = 0
    } else {
      bucket = "miss"
      this.score.combo = 0
    }

    this.score.maxCombo = Math.max(this.score.maxCombo, this.score.combo)

    if (bucket !== "miss") {
      this.score.scoredGestures += 1
      const totalError =
        this.score.averageMsError * (this.score.scoredGestures - 1) + deltaMs
      this.score.averageMsError = totalError / this.score.scoredGestures
    }

    const weightedScore =
      this.score.greens * 1.0 + this.score.yellows * 0.6 + this.score.reds * 0.25
    const divisor = Math.max(1, this.score.totalGestures)
    this.score.accuracyPercent = Math.round((weightedScore / divisor) * 100)

    this.dispatch(bucket, this.score, deltaMs, nearestBeat, tapBeat)
  }

  reset() {
    this.beatHistory = []
    this.score = { ...DEFAULT_SCORE }
  }

  getScore() {
    return { ...this.score }
  }

  onScore(listener: ScoreListener) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private dispatch(
    bucket: AccuracyBucket,
    snapshot: RhythmScoreSnapshot,
    deltaMs = Infinity,
    beat?: BeatEvent,
    tapBeat?: BeatEvent,
  ) {
    this.listeners.forEach((listener) => {
      listener({ ...snapshot }, { bucket, deltaMs, beat, tapBeat })
    })
  }

  private findNearestBeat(timestamp: number): BeatEvent | undefined {
    if (this.beatHistory.length === 0) return undefined
    let minDelta = Number.MAX_SAFE_INTEGER
    let closest: BeatEvent | undefined
    for (const beat of this.beatHistory) {
      const diff = Math.abs(timestamp - beat.scheduledTime)
      if (diff < minDelta) {
        minDelta = diff
        closest = beat
      }
    }
    return closest
  }
}


