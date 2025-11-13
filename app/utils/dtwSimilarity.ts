/**
 * Dynamic Time Warping (DTW) Similarity Calculator
 * 
 * Calculates similarity between two sequences of pose keypoints using 2D DTW algorithm.
 * This handles temporal alignment - even if user is slightly faster/slower than reference.
 * 
 * DTW finds the optimal alignment between two time series by warping the time axis.
 */

import { Keypoint } from './poseDetection'

/**
 * Calculate Euclidean distance between two keypoints
 */
function euclideanDistance(kp1: Keypoint, kp2: Keypoint): number {
  const dx = kp1.x - kp2.x
  const dy = kp1.y - kp2.y
  return Math.sqrt(dx * dx + dy * dy)
}

/**
 * Calculate distance between two poses (all keypoints)
 * Uses average Euclidean distance across all keypoints
 */
export function calculatePoseDistance(
  pose1: Keypoint[],
  pose2: Keypoint[],
  minConfidence: number = 0.3
): number {
  if (pose1.length !== pose2.length) {
    console.warn('⚠️ Poses have different number of keypoints')
    return 1.0 // Maximum distance
  }

  let totalDistance = 0
  let validKeypoints = 0

  for (let i = 0; i < pose1.length; i++) {
    const kp1 = pose1[i]
    const kp2 = pose2[i]

    // Only calculate distance for keypoints with sufficient confidence
    if (
      (!kp1.score || kp1.score >= minConfidence) &&
      (!kp2.score || kp2.score >= minConfidence)
    ) {
      totalDistance += euclideanDistance(kp1, kp2)
      validKeypoints++
    }
  }

  if (validKeypoints === 0) {
    return 1.0 // Maximum distance if no valid keypoints
  }

  return totalDistance / validKeypoints
}

/**
 * Calculate 2D DTW distance between two sequences of poses
 * 
 * @param sequence1 - Array of poses (user's poses over time)
 * @param sequence2 - Array of poses (reference poses over time)
 * @returns DTW distance (lower = more similar)
 */
export function calculateDTWDistance(
  sequence1: Keypoint[][],
  sequence2: Keypoint[][]
): number {
  const n = sequence1.length
  const m = sequence2.length

  if (n === 0 || m === 0) {
    return Infinity
  }

  // Initialize DTW matrix
  const dtw: number[][] = Array(n + 1)
    .fill(null)
    .map(() => Array(m + 1).fill(Infinity))

  dtw[0][0] = 0

  // Fill DTW matrix using dynamic programming
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = calculatePoseDistance(sequence1[i - 1], sequence2[j - 1])

      dtw[i][j] = cost + Math.min(
        dtw[i - 1][j],     // insertion
        dtw[i][j - 1],     // deletion
        dtw[i - 1][j - 1]  // match
      )
    }
  }

  return dtw[n][m]
}

/**
 * Calculate DTW similarity score (0-100)
 * 
 * Converts DTW distance to a percentage score where:
 * - 100 = perfect match
 * - 0 = completely different
 * 
 * @param sequence1 - User's pose sequence
 * @param sequence2 - Reference pose sequence
 * @returns Similarity score 0-100
 */
export function calculateDTWSimilarity(
  sequence1: Keypoint[][],
  sequence2: Keypoint[][]
): number {
  const distance = calculateDTWDistance(sequence1, sequence2)

  if (distance === Infinity) {
    return 0
  }

  // Normalize distance to similarity score
  // Distance of 0 = 100% similarity
  // Distance of 0.5 = 0% similarity (adjust threshold as needed)
  const maxDistance = 0.5 // Tunable parameter
  const normalizedDistance = Math.min(distance, maxDistance) / maxDistance
  const similarity = (1 - normalizedDistance) * 100

  return Math.max(0, Math.min(100, similarity))
}

/**
 * Real-time DTW similarity using sliding window
 * 
 * Instead of comparing entire sequences, compare recent windows.
 * This is much faster and suitable for real-time scoring.
 * 
 * @param userWindow - Recent user poses (e.g., last 30 frames)
 * @param refWindow - Recent reference poses (e.g., last 30 frames)
 * @returns Similarity score 0-100
 */
export function calculateRealtimeSimilarity(
  userWindow: Keypoint[][],
  refWindow: Keypoint[][]
): number {
  // For real-time, we can use simpler frame-by-frame comparison
  // without full DTW (which is computationally expensive)
  
  const minLength = Math.min(userWindow.length, refWindow.length)
  
  if (minLength === 0) {
    return 0
  }

  let totalSimilarity = 0

  // Compare corresponding frames
  for (let i = 0; i < minLength; i++) {
    const distance = calculatePoseDistance(userWindow[i], refWindow[i])
    
    // Convert distance to similarity (0-1 scale)
    // Distance of 0 = 100% similarity, distance of 0.5 = 0% similarity
    const maxDistance = 0.5
    const normalizedDistance = Math.min(distance, maxDistance) / maxDistance
    const frameSimilarity = 1 - normalizedDistance
    
    totalSimilarity += frameSimilarity
  }

  const avgSimilarity = totalSimilarity / minLength
  return avgSimilarity * 100
}

/**
 * Calculate instant similarity between two poses (single frame)
 * Fastest method for real-time feedback
 * 
 * @param userPose - User's current pose
 * @param refPose - Reference pose at same timestamp
 * @returns Similarity score 0-100
 */
export function calculateInstantSimilarity(
  userPose: Keypoint[],
  refPose: Keypoint[]
): number {
  const distance = calculatePoseDistance(userPose, refPose)
  
  // Convert distance to similarity percentage
  // Distance of 0 = 100%, distance of 0.5 = 0%
  const maxDistance = 0.5 // Adjust based on testing
  const normalizedDistance = Math.min(distance, maxDistance) / maxDistance
  const similarity = (1 - normalizedDistance) * 100
  
  return Math.max(0, Math.min(100, similarity))
}

/**
 * Calculate weighted similarity (give more weight to important keypoints)
 * 
 * @param userPose - User's pose
 * @param refPose - Reference pose
 * @param weights - Weight for each keypoint (default: equal weights)
 * @returns Weighted similarity score 0-100
 */
export function calculateWeightedSimilarity(
  userPose: Keypoint[],
  refPose: Keypoint[],
  weights?: number[]
): number {
  if (userPose.length !== refPose.length) {
    return 0
  }

  // Default weights (can be customized)
  const defaultWeights = [
    1.0,  // nose
    0.8, 0.8,  // eyes
    0.8, 0.8,  // ears
    1.5, 1.5,  // shoulders (important!)
    1.2, 1.2,  // elbows
    1.0, 1.0,  // wrists
    1.5, 1.5,  // hips (important!)
    1.2, 1.2,  // knees
    1.0, 1.0,  // ankles
  ]

  const keypointWeights = weights || defaultWeights

  let totalWeightedDistance = 0
  let totalWeight = 0
  let validKeypoints = 0

  for (let i = 0; i < userPose.length; i++) {
    const kp1 = userPose[i]
    const kp2 = refPose[i]

    // Only calculate for confident keypoints
    if (
      (!kp1.score || kp1.score >= 0.3) &&
      (!kp2.score || kp2.score >= 0.3)
    ) {
      const weight = keypointWeights[i] || 1.0
      const distance = euclideanDistance(kp1, kp2)
      
      totalWeightedDistance += distance * weight
      totalWeight += weight
      validKeypoints++
    }
  }

  if (validKeypoints === 0 || totalWeight === 0) {
    return 0
  }

  const avgWeightedDistance = totalWeightedDistance / totalWeight

  // Convert to similarity score
  const maxDistance = 0.5
  const normalizedDistance = Math.min(avgWeightedDistance, maxDistance) / maxDistance
  const similarity = (1 - normalizedDistance) * 100

  return Math.max(0, Math.min(100, similarity))
}

/**
 * Smooth score over time using exponential moving average
 * Prevents jittery score updates
 * 
 * @param currentScore - Current calculated score
 * @param previousScore - Previous smoothed score
 * @param smoothingFactor - 0-1, higher = more smoothing (default: 0.7)
 * @returns Smoothed score
 */
export function smoothScore(
  currentScore: number,
  previousScore: number | null,
  smoothingFactor: number = 0.7
): number {
  if (previousScore === null) {
    return currentScore
  }

  // Exponential moving average
  return previousScore * smoothingFactor + currentScore * (1 - smoothingFactor)
}

/**
 * Score history manager for calculating rolling average
 */
export class ScoreHistory {
  private scores: number[] = []
  private maxLength: number

  constructor(maxLength: number = 30) {
    this.maxLength = maxLength
  }

  addScore(score: number): void {
    this.scores.push(score)
    if (this.scores.length > this.maxLength) {
      this.scores.shift()
    }
  }

  getAverage(): number {
    if (this.scores.length === 0) {
      return 0
    }
    const sum = this.scores.reduce((acc, score) => acc + score, 0)
    return sum / this.scores.length
  }

  getLatest(): number {
    return this.scores[this.scores.length - 1] || 0
  }

  clear(): void {
    this.scores = []
  }

  getScores(): number[] {
    return [...this.scores]
  }
}

/**
 * Performance rating based on score
 */
export function getPerformanceRating(score: number): string {
  if (score >= 90) return 'Perfect!'
  if (score >= 80) return 'Great!'
  if (score >= 70) return 'Good'
  if (score >= 60) return 'Nice Try'
  return 'Keep Practicing'
}

/**
 * Get color for score (for UI visualization)
 */
export function getScoreColor(score: number): string {
  if (score >= 80) return '#00ff00' // Green
  if (score >= 60) return '#ffff00' // Yellow
  if (score >= 40) return '#ff9900' // Orange
  return '#ff0000' // Red
}
