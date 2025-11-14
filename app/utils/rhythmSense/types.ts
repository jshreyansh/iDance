import type { Pose } from "@tensorflow-models/pose-detection"

export type RhythmGestureType = "head" | "wrist" | "step" | "tap"

export type BeatSubdivision = "1" | "e" | "&" | "a"

export interface BeatEvent {
  /**
   * Continuous index of the beat subdivision since the engine started.
   * 0-based, subdivision-level granularity.
   */
  subdivisionIndex: number
  /**
   * Beat inside the current bar (1-4).
   */
  beat: number
  /**
   * Current bar index (0-based).
   */
  bar: number
  /**
   * Subdivision label `1 | e | & | a`.
   */
  subdivision: BeatSubdivision
  /**
   * Wall-clock timestamp (ms) when this subdivision should hit.
   */
  scheduledTime: number
}

export interface GestureMotionEvent {
  gesture: RhythmGestureType
  /**
   * Relative intensity 0-1 derived from movement delta magnitude.
   */
  intensity: number
  /**
   * Timestamp (ms) when motion crossed the detection threshold.
   */
  timestamp: number
  /**
   * The raw pose that generated the gesture, useful for overlays.
   */
  pose?: Pose
  /**
   * Optional beat approximation captured at the time of the gesture.
   */
  approximateBeat?: BeatEvent
}

export type AccuracyBucket = "green" | "yellow" | "red" | "miss"

export interface RhythmScoreSnapshot {
  totalGestures: number
  scoredGestures: number
  greens: number
  yellows: number
  reds: number
  combo: number
  maxCombo: number
  averageMsError: number
  /**
   * Rolling score in [0, 100].
   */
  accuracyPercent: number
}

export interface RhythmTrack {
  id: string
  title: string
  bpm: number
  genre: string
  durationSeconds: number
  artwork: string
  /**
   * Friendly description shown on selection card.
   */
  blurb: string
}

