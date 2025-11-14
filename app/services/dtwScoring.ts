/**
 * Dynamic Time Warping (DTW) Pose Scoring Algorithm
 * 
 * Compares two pose sequences and calculates similarity score
 * Handles temporal variations (speed differences) in dance movements
 * 100% client-side computation
 */

import { PoseLandmarks, PoseKeypoint, KEY_JOINTS } from './poseDetection'

export interface DTWResult {
  score: number // 0-100 (100 = perfect match)
  distance: number // Raw DTW distance
  alignedLength: number // Number of aligned frames
  confidence: number // 0-1 based on visibility scores
}

export interface ScoringWeights {
  positional: number // Weight for XYZ position accuracy
  temporal: number // Weight for timing accuracy
  keyJoints: number // Extra weight for key dance joints
}

const DEFAULT_WEIGHTS: ScoringWeights = {
  positional: 0.7,
  temporal: 0.2,
  keyJoints: 0.1,
}

/**
 * Calculate Euclidean distance between two 3D keypoints
 */
function keypointDistance(kp1: PoseKeypoint, kp2: PoseKeypoint): number {
  const dx = kp1.x - kp2.x
  const dy = kp1.y - kp2.y
  const dz = kp1.z - kp2.z
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}

/**
 * Calculate weighted distance between two pose frames
 * Key joints (arms, legs, hips) are weighted higher
 */
function poseFrameDistance(pose1: PoseLandmarks, pose2: PoseLandmarks): number {
  if (pose1.landmarks.length !== 33 || pose2.landmarks.length !== 33) {
    console.warn('⚠️ Invalid pose: expected 33 landmarks')
    return Infinity
  }

  let totalDistance = 0
  let totalWeight = 0

  for (let i = 0; i < 33; i++) {
    const kp1 = pose1.landmarks[i]
    const kp2 = pose2.landmarks[i]

    // Skip if either keypoint has low visibility
    if (kp1.visibility < 0.3 || kp2.visibility < 0.3) {
      continue
    }

    // Calculate distance
    const dist = keypointDistance(kp1, kp2)

    // Weight key joints higher
    const weight = KEY_JOINTS.includes(i) ? 2.0 : 1.0
    const visibility = Math.min(kp1.visibility, kp2.visibility)

    totalDistance += dist * weight * visibility
    totalWeight += weight * visibility
  }

  return totalWeight > 0 ? totalDistance / totalWeight : Infinity
}

/**
 * Dynamic Time Warping algorithm
 * Finds optimal alignment between two pose sequences
 * 
 * Time complexity: O(n*m) where n, m are sequence lengths
 * Space complexity: O(n*m)
 * 
 * @param userPoses - User's recorded pose sequence
 * @param referencePoses - Reference dance pose sequence
 * @returns DTW distance matrix and optimal path
 */
function computeDTW(
  userPoses: PoseLandmarks[],
  referencePoses: PoseLandmarks[]
): { distance: number; path: [number, number][] } {
  const n = userPoses.length
  const m = referencePoses.length

  if (n === 0 || m === 0) {
    return { distance: Infinity, path: [] }
  }

  // Initialize DTW matrix
  const dtw: number[][] = Array(n + 1)
    .fill(0)
    .map(() => Array(m + 1).fill(Infinity))

  dtw[0][0] = 0

  // Fill DTW matrix
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = poseFrameDistance(userPoses[i - 1], referencePoses[j - 1])

      dtw[i][j] = cost + Math.min(
        dtw[i - 1][j],     // Insertion
        dtw[i][j - 1],     // Deletion
        dtw[i - 1][j - 1]  // Match
      )
    }
  }

  // Backtrack to find optimal path
  const path: [number, number][] = []
  let i = n
  let j = m

  while (i > 0 && j > 0) {
    path.unshift([i - 1, j - 1])

    const candidates = [
      { i: i - 1, j: j - 1, cost: dtw[i - 1][j - 1] },
      { i: i - 1, j: j, cost: dtw[i - 1][j] },
      { i: i, j: j - 1, cost: dtw[i][j - 1] },
    ]

    const best = candidates.reduce((min, curr) => 
      curr.cost < min.cost ? curr : min
    )

    i = best.i
    j = best.j
  }

  return {
    distance: dtw[n][m],
    path,
  }
}

/**
 * Normalize DTW distance to 0-100 score
 * Lower distance = higher score
 * 
 * Uses exponential decay: score = 100 * e^(-k * distance)
 * where k is calibrated based on typical dance distances
 */
function normalizeScore(distance: number, sequenceLength: number): number {
  if (!isFinite(distance) || sequenceLength === 0) {
    return 0
  }

  // Normalize by sequence length to handle different video durations
  const normalizedDistance = distance / sequenceLength

  // Exponential decay with calibrated constant
  // k = 3.0 means:
  // - distance 0.1 → score ~74
  // - distance 0.2 → score ~55
  // - distance 0.3 → score ~41
  // - distance 0.5 → score ~22
  const k = 3.0
  const score = 100 * Math.exp(-k * normalizedDistance)

  return Math.max(0, Math.min(100, score))
}

/**
 * Calculate confidence based on pose visibility
 */
function calculateConfidence(poses: PoseLandmarks[]): number {
  if (poses.length === 0) return 0

  let totalVisibility = 0
  let keypointCount = 0

  for (const pose of poses) {
    for (const kp of pose.landmarks) {
      totalVisibility += kp.visibility
      keypointCount++
    }
  }

  return keypointCount > 0 ? totalVisibility / keypointCount : 0
}

/**
 * Main DTW scoring function
 * 
 * Compares user's pose sequence with reference sequence
 * Returns similarity score 0-100 with confidence metric
 * 
 * @param userPoses - User's recorded pose sequence
 * @param referencePoses - Reference dance pose sequence
 * @param weights - Optional custom scoring weights
 */
export function calculateDTWScore(
  userPoses: PoseLandmarks[],
  referencePoses: PoseLandmarks[],
  weights: ScoringWeights = DEFAULT_WEIGHTS
): DTWResult {
  console.log(`🧮 Computing DTW score: ${userPoses.length} user poses vs ${referencePoses.length} reference poses`)

  if (userPoses.length === 0 || referencePoses.length === 0) {
    console.warn('⚠️ Empty pose sequence')
    return {
      score: 0,
      distance: Infinity,
      alignedLength: 0,
      confidence: 0,
    }
  }

  const startTime = performance.now()

  // Compute DTW alignment
  const { distance, path } = computeDTW(userPoses, referencePoses)

  // Normalize to 0-100 score
  const score = normalizeScore(distance, path.length)

  // Calculate confidence from visibility scores
  const userConfidence = calculateConfidence(userPoses)
  const refConfidence = calculateConfidence(referencePoses)
  const confidence = Math.min(userConfidence, refConfidence)

  const duration = performance.now() - startTime

  console.log(`✅ DTW score: ${score.toFixed(1)}/100 (distance: ${distance.toFixed(3)}, confidence: ${(confidence * 100).toFixed(1)}%, computed in ${duration.toFixed(1)}ms)`)

  return {
    score: Math.round(score * 10) / 10, // Round to 1 decimal
    distance,
    alignedLength: path.length,
    confidence,
  }
}

/**
 * Calculate real-time score for streaming frames
 * Uses a sliding window approach for incremental scoring
 * 
 * @param userPoseWindow - Recent user poses (e.g., last 30 frames)
 * @param referencePoseWindow - Corresponding reference poses
 */
export function calculateRealtimeScore(
  userPoseWindow: PoseLandmarks[],
  referencePoseWindow: PoseLandmarks[]
): number {
  if (userPoseWindow.length === 0 || referencePoseWindow.length === 0) {
    return 0
  }

  // For real-time, use simpler frame-by-frame comparison
  // to reduce computation (no full DTW)
  const windowSize = Math.min(userPoseWindow.length, referencePoseWindow.length)
  let totalDistance = 0

  for (let i = 0; i < windowSize; i++) {
    const dist = poseFrameDistance(
      userPoseWindow[userPoseWindow.length - windowSize + i],
      referencePoseWindow[referencePoseWindow.length - windowSize + i]
    )
    totalDistance += dist
  }

  const avgDistance = totalDistance / windowSize
  return normalizeScore(avgDistance, 1) // Normalize without sequence length
}

/**
 * Smooth score over time using exponential moving average
 * Prevents jittery score display
 */
export class ScoreSmoothing {
  private alpha: number
  private smoothedScore: number | null = null

  constructor(alpha: number = 0.3) {
    this.alpha = alpha // 0 = no smoothing, 1 = instant change
  }

  update(newScore: number): number {
    if (this.smoothedScore === null) {
      this.smoothedScore = newScore
    } else {
      this.smoothedScore = this.alpha * newScore + (1 - this.alpha) * this.smoothedScore
    }
    return Math.round(this.smoothedScore * 10) / 10
  }

  reset(): void {
    this.smoothedScore = null
  }

  getCurrent(): number {
    return this.smoothedScore || 0
  }
}

export default {
  calculateDTWScore,
  calculateRealtimeScore,
  ScoreSmoothing,
}
