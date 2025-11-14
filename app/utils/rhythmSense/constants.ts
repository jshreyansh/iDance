export const GREEN_THRESHOLD_MS = 100
export const YELLOW_THRESHOLD_MS = 250

export const DEFAULT_BAR_BEATS = 4
export const DEFAULT_SUBDIVISIONS = 4

export const DEFAULT_CALIBRATION_SAMPLE_MS = 6000
export const DEFAULT_CAPTURE_INTERVAL_MS = 120

export const MOTION_THRESHOLD = {
  head: 8,
  wrist: 12,
  step: 10,
  tap: 14,
} as const

export const GESTURE_KEYPOINTS: Record<
  "head" | "wrist" | "step" | "tap",
  { primary: string; secondary?: string[] }
> = {
  head: { primary: "nose", secondary: ["left_eye", "right_eye"] },
  wrist: { primary: "right_wrist", secondary: ["left_wrist"] },
  step: { primary: "right_ankle", secondary: ["left_ankle", "left_knee", "right_knee"] },
  tap: { primary: "right_wrist", secondary: ["left_wrist"] },
}


