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
 * Calculate 3D vector from point1 to point2
 */
function vector3D(p1: PoseKeypoint, p2: PoseKeypoint): { x: number; y: number; z: number } {
  return {
    x: p2.x - p1.x,
    y: p2.y - p1.y,
    z: p2.z - p1.z,
  }
}

/**
 * Calculate magnitude of a 3D vector
 */
function vectorMagnitude(v: { x: number; y: number; z: number }): number {
  return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z)
}

/**
 * Calculate angle between two 3D vectors in degrees
 * Returns angle in range [0, 180]
 */
function angleBetweenVectors(
  v1: { x: number; y: number; z: number },
  v2: { x: number; y: number; z: number }
): number {
  const dot = v1.x * v2.x + v1.y * v2.y + v1.z * v2.z
  const mag1 = vectorMagnitude(v1)
  const mag2 = vectorMagnitude(v2)
  
  if (mag1 === 0 || mag2 === 0) return 180 // Invalid vectors
  
  const cosAngle = Math.max(-1, Math.min(1, dot / (mag1 * mag2))) // Clamp to avoid NaN
  return Math.acos(cosAngle) * (180 / Math.PI)
}

/**
 * Normalize pose: Center on hip midpoint and scale by body size
 * This makes scoring more forgiving of different body sizes and positions
 * 
 * @param pose - Original pose
 * @returns Normalized pose (centered on hip, scaled by body size)
 */
function normalizePose(pose: PoseLandmarks): PoseLandmarks {
  if (pose.landmarks.length !== 33) {
    return pose // Return original if invalid
  }

  const landmarks = pose.landmarks
  const leftHip = landmarks[23] // LEFT_HIP
  const rightHip = landmarks[24] // RIGHT_HIP
  const leftShoulder = landmarks[11] // LEFT_SHOULDER
  const rightShoulder = landmarks[12] // RIGHT_SHOULDER

  // Check if key points are visible
  if (!leftHip || !rightHip || !leftShoulder || !rightShoulder ||
      leftHip.visibility < 0.3 || rightHip.visibility < 0.3 ||
      leftShoulder.visibility < 0.3 || rightShoulder.visibility < 0.3) {
    return pose // Return original if key points not visible
  }

  // Calculate hip midpoint (center point)
  const hipCenter = {
    x: (leftHip.x + rightHip.x) / 2,
    y: (leftHip.y + rightHip.y) / 2,
    z: (leftHip.z + rightHip.z) / 2,
  }

  // Calculate body scale (shoulder-to-hip distance as reference)
  const shoulderCenter = {
    x: (leftShoulder.x + rightShoulder.x) / 2,
    y: (leftShoulder.y + rightShoulder.y) / 2,
    z: (leftShoulder.z + rightShoulder.z) / 2,
  }
  
  const bodyScale = vectorMagnitude({
    x: shoulderCenter.x - hipCenter.x,
    y: shoulderCenter.y - hipCenter.y,
    z: shoulderCenter.z - hipCenter.z,
  })

  // Avoid division by zero (very small body scale)
  if (bodyScale < 0.01) {
    return pose // Return original if body scale too small
  }

  // Normalize: center on hip and scale by body size
  const normalizedLandmarks: PoseKeypoint[] = landmarks.map((kp) => {
    if (!kp || kp.visibility < 0.3) {
      return kp // Keep low-visibility points as-is
    }

    // Translate to center on hip
    const centered = {
      x: kp.x - hipCenter.x,
      y: kp.y - hipCenter.y,
      z: kp.z - hipCenter.z,
    }

    // Scale by body size (normalize to reference scale of 0.2)
    const scale = 0.2 / bodyScale
    const scaled = {
      x: centered.x * scale,
      y: centered.y * scale,
      z: centered.z * scale,
    }

    return {
      x: scaled.x,
      y: scaled.y,
      z: scaled.z,
      visibility: kp.visibility,
    }
  })

  return {
    landmarks: normalizedLandmarks,
    timestamp: pose.timestamp,
  }
}

/**
 * Calculate joint angles for key limbs
 * Focuses on basic movements: shoulders, elbows, knees
 * 
 * @param pose - Pose landmarks
 * @returns Joint angles in degrees
 */
interface JointAngles {
  leftArmAngle: number // Shoulder-Elbow-Wrist angle
  rightArmAngle: number
  leftLegAngle: number // Hip-Knee-Ankle angle
  rightLegAngle: number
  torsoAngle: number // Shoulder-Hip alignment
}

function calculateJointAngles(pose: PoseLandmarks): JointAngles | null {
  if (pose.landmarks.length !== 33) {
    return null
  }

  const landmarks = pose.landmarks

  // Get key points
  const leftShoulder = landmarks[11]
  const rightShoulder = landmarks[12]
  const leftElbow = landmarks[13]
  const rightElbow = landmarks[14]
  const leftWrist = landmarks[15]
  const rightWrist = landmarks[16]
  const leftHip = landmarks[23]
  const rightHip = landmarks[24]
  const leftKnee = landmarks[25]
  const rightKnee = landmarks[26]
  const leftAnkle = landmarks[27]
  const rightAnkle = landmarks[28]

  // Check visibility
  const hasLeftArm = leftShoulder && leftElbow && leftWrist &&
    leftShoulder.visibility >= 0.3 && leftElbow.visibility >= 0.3 && leftWrist.visibility >= 0.3
  const hasRightArm = rightShoulder && rightElbow && rightWrist &&
    rightShoulder.visibility >= 0.3 && rightElbow.visibility >= 0.3 && rightWrist.visibility >= 0.3
  const hasLeftLeg = leftHip && leftKnee && leftAnkle &&
    leftHip.visibility >= 0.3 && leftKnee.visibility >= 0.3 && leftAnkle.visibility >= 0.3
  const hasRightLeg = rightHip && rightKnee && rightAnkle &&
    rightHip.visibility >= 0.3 && rightKnee.visibility >= 0.3 && rightAnkle.visibility >= 0.3
  const hasTorso = leftShoulder && rightShoulder && leftHip && rightHip &&
    leftShoulder.visibility >= 0.3 && rightShoulder.visibility >= 0.3 &&
    leftHip.visibility >= 0.3 && rightHip.visibility >= 0.3

  // Calculate angles
  let leftArmAngle = 180
  let rightArmAngle = 180
  let leftLegAngle = 180
  let rightLegAngle = 180
  let torsoAngle = 180

  if (hasLeftArm) {
    const v1 = vector3D(leftShoulder, leftElbow) // Shoulder to Elbow
    const v2 = vector3D(leftElbow, leftWrist) // Elbow to Wrist
    leftArmAngle = angleBetweenVectors(v1, v2)
  }

  if (hasRightArm) {
    const v1 = vector3D(rightShoulder, rightElbow)
    const v2 = vector3D(rightElbow, rightWrist)
    rightArmAngle = angleBetweenVectors(v1, v2)
  }

  if (hasLeftLeg) {
    const v1 = vector3D(leftHip, leftKnee) // Hip to Knee
    const v2 = vector3D(leftKnee, leftAnkle) // Knee to Ankle
    leftLegAngle = angleBetweenVectors(v1, v2)
  }

  if (hasRightLeg) {
    const v1 = vector3D(rightHip, rightKnee)
    const v2 = vector3D(rightKnee, rightAnkle)
    rightLegAngle = angleBetweenVectors(v1, v2)
  }

  if (hasTorso) {
    const shoulderCenter = {
      x: (leftShoulder.x + rightShoulder.x) / 2,
      y: (leftShoulder.y + rightShoulder.y) / 2,
      z: (leftShoulder.z + rightShoulder.z) / 2,
    }
    const hipCenter = {
      x: (leftHip.x + rightHip.x) / 2,
      y: (leftHip.y + rightHip.y) / 2,
      z: (leftHip.z + rightHip.z) / 2,
    }
    const vertical = { x: 0, y: 1, z: 0 } // Vertical reference
    const torso = vector3D(hipCenter, shoulderCenter)
    torsoAngle = angleBetweenVectors(vertical, torso)
  }

  return {
    leftArmAngle,
    rightArmAngle,
    leftLegAngle,
    rightLegAngle,
    torsoAngle,
  }
}

/**
 * Calculate movement direction/velocity for key joints
 * Tracks how skeleton is moving (forward, backward, sideways, up, down)
 * 
 * @param prevPose - Previous frame pose
 * @param currentPose - Current frame pose
 * @param timeDelta - Time difference in milliseconds
 * @returns Velocity vectors for key joints (normalized)
 */
interface VelocityVectors {
  shoulderVelocity: { x: number; y: number; z: number } | null
  hipVelocity: { x: number; y: number; z: number } | null
  kneeVelocity: { x: number; y: number; z: number } | null
}

function calculateVelocity(
  prevPose: PoseLandmarks | null,
  currentPose: PoseLandmarks,
  timeDelta: number
): VelocityVectors | null {
  if (!prevPose || timeDelta <= 0 || currentPose.landmarks.length !== 33) {
    return null
  }

  const prev = prevPose.landmarks
  const curr = currentPose.landmarks

  // Get key points
  const prevLeftShoulder = prev[11]
  const currLeftShoulder = curr[11]
  const prevRightShoulder = prev[12]
  const currRightShoulder = curr[12]
  const prevLeftHip = prev[23]
  const currLeftHip = curr[23]
  const prevRightHip = prev[24]
  const currRightHip = curr[24]
  const prevLeftKnee = prev[25]
  const currLeftKnee = curr[25]
  const prevRightKnee = prev[26]
  const currRightKnee = curr[26]

  // Calculate velocities (displacement per unit time)
  let shoulderVelocity: { x: number; y: number; z: number } | null = null
  let hipVelocity: { x: number; y: number; z: number } | null = null
  let kneeVelocity: { x: number; y: number; z: number } | null = null

  // Shoulder velocity (average of left and right)
  if (prevLeftShoulder && currLeftShoulder && prevRightShoulder && currRightShoulder &&
      prevLeftShoulder.visibility >= 0.3 && currLeftShoulder.visibility >= 0.3 &&
      prevRightShoulder.visibility >= 0.3 && currRightShoulder.visibility >= 0.3) {
    const leftShoulderVel = {
      x: (currLeftShoulder.x - prevLeftShoulder.x) / timeDelta,
      y: (currLeftShoulder.y - prevLeftShoulder.y) / timeDelta,
      z: (currLeftShoulder.z - prevLeftShoulder.z) / timeDelta,
    }
    const rightShoulderVel = {
      x: (currRightShoulder.x - prevRightShoulder.x) / timeDelta,
      y: (currRightShoulder.y - prevRightShoulder.y) / timeDelta,
      z: (currRightShoulder.z - prevRightShoulder.z) / timeDelta,
    }
    shoulderVelocity = {
      x: (leftShoulderVel.x + rightShoulderVel.x) / 2,
      y: (leftShoulderVel.y + rightShoulderVel.y) / 2,
      z: (leftShoulderVel.z + rightShoulderVel.z) / 2,
    }
    // Normalize
    const mag = vectorMagnitude(shoulderVelocity)
    if (mag > 0) {
      shoulderVelocity = {
        x: shoulderVelocity.x / mag,
        y: shoulderVelocity.y / mag,
        z: shoulderVelocity.z / mag,
      }
    }
  }

  // Hip velocity (average of left and right)
  if (prevLeftHip && currLeftHip && prevRightHip && currRightHip &&
      prevLeftHip.visibility >= 0.3 && currLeftHip.visibility >= 0.3 &&
      prevRightHip.visibility >= 0.3 && currRightHip.visibility >= 0.3) {
    const leftHipVel = {
      x: (currLeftHip.x - prevLeftHip.x) / timeDelta,
      y: (currLeftHip.y - prevLeftHip.y) / timeDelta,
      z: (currLeftHip.z - prevLeftHip.z) / timeDelta,
    }
    const rightHipVel = {
      x: (currRightHip.x - prevRightHip.x) / timeDelta,
      y: (currRightHip.y - prevRightHip.y) / timeDelta,
      z: (currRightHip.z - prevRightHip.z) / timeDelta,
    }
    hipVelocity = {
      x: (leftHipVel.x + rightHipVel.x) / 2,
      y: (leftHipVel.y + rightHipVel.y) / 2,
      z: (leftHipVel.z + rightHipVel.z) / 2,
    }
    // Normalize
    const mag = vectorMagnitude(hipVelocity)
    if (mag > 0) {
      hipVelocity = {
        x: hipVelocity.x / mag,
        y: hipVelocity.y / mag,
        z: hipVelocity.z / mag,
      }
    }
  }

  // Knee velocity (average of left and right)
  if (prevLeftKnee && currLeftKnee && prevRightKnee && currRightKnee &&
      prevLeftKnee.visibility >= 0.3 && currLeftKnee.visibility >= 0.3 &&
      prevRightKnee.visibility >= 0.3 && currRightKnee.visibility >= 0.3) {
    const leftKneeVel = {
      x: (currLeftKnee.x - prevLeftKnee.x) / timeDelta,
      y: (currLeftKnee.y - prevLeftKnee.y) / timeDelta,
      z: (currLeftKnee.z - prevLeftKnee.z) / timeDelta,
    }
    const rightKneeVel = {
      x: (currRightKnee.x - prevRightKnee.x) / timeDelta,
      y: (currRightKnee.y - prevRightKnee.y) / timeDelta,
      z: (currRightKnee.z - prevRightKnee.z) / timeDelta,
    }
    kneeVelocity = {
      x: (leftKneeVel.x + rightKneeVel.x) / 2,
      y: (leftKneeVel.y + rightKneeVel.y) / 2,
      z: (leftKneeVel.z + rightKneeVel.z) / 2,
    }
    // Normalize
    const mag = vectorMagnitude(kneeVelocity)
    if (mag > 0) {
      kneeVelocity = {
        x: kneeVelocity.x / mag,
        y: kneeVelocity.y / mag,
        z: kneeVelocity.z / mag,
      }
    }
  }

  return {
    shoulderVelocity,
    hipVelocity,
    kneeVelocity,
  }
}

/**
 * Calculate movement magnitude for each body part to determine adaptive weights
 * Based on what's moving in reference, we adjust weights accordingly
 * 
 * @param prevPose - Previous frame pose
 * @param currentPose - Current frame pose
 * @returns Movement magnitudes for different body regions
 */
interface MovementMagnitudes {
  upperBody: number // Shoulders, elbows, wrists movement
  lowerBody: number // Hips, knees, ankles movement
  core: number // Spine, hips alignment change
  overall: number // Total movement magnitude
}

function calculateMovementMagnitude(
  prevPose: PoseLandmarks | null,
  currentPose: PoseLandmarks
): MovementMagnitudes {
  if (!prevPose || currentPose.landmarks.length !== 33) {
    return { upperBody: 0, lowerBody: 0, core: 0, overall: 0 }
  }

  const prev = prevPose.landmarks
  const curr = currentPose.landmarks

  // Upper body: shoulders, elbows, wrists
  let upperBodyMovement = 0
  const upperBodyJoints = [11, 12, 13, 14, 15, 16] // Shoulders, elbows, wrists
  for (const idx of upperBodyJoints) {
    if (prev[idx] && curr[idx] && prev[idx].visibility >= 0.3 && curr[idx].visibility >= 0.3) {
      const dist = keypointDistance(prev[idx], curr[idx])
      upperBodyMovement += dist
    }
  }
  upperBodyMovement /= upperBodyJoints.length

  // Lower body: hips, knees, ankles
  let lowerBodyMovement = 0
  const lowerBodyJoints = [23, 24, 25, 26, 27, 28] // Hips, knees, ankles
  for (const idx of lowerBodyJoints) {
    if (prev[idx] && curr[idx] && prev[idx].visibility >= 0.3 && curr[idx].visibility >= 0.3) {
      const dist = keypointDistance(prev[idx], curr[idx])
      lowerBodyMovement += dist
    }
  }
  lowerBodyMovement /= lowerBodyJoints.length

  // Core: hip center and shoulder center movement (weight shift indicator)
  let coreMovement = 0
  const prevHipCenter = {
    x: (prev[23].x + prev[24].x) / 2,
    y: (prev[23].y + prev[24].y) / 2,
    z: (prev[23].z + prev[24].z) / 2,
  }
  const currHipCenter = {
    x: (curr[23].x + curr[24].x) / 2,
    y: (curr[23].y + curr[24].y) / 2,
    z: (curr[23].z + curr[24].z) / 2,
  }
  if (prev[23] && prev[24] && curr[23] && curr[24] &&
      prev[23].visibility >= 0.3 && prev[24].visibility >= 0.3 &&
      curr[23].visibility >= 0.3 && curr[24].visibility >= 0.3) {
    coreMovement = keypointDistance(
      { ...prevHipCenter, visibility: 1 },
      { ...currHipCenter, visibility: 1 }
    )
  }

  const overall = (upperBodyMovement + lowerBodyMovement + coreMovement) / 3

  return {
    upperBody: upperBodyMovement,
    lowerBody: lowerBodyMovement,
    core: coreMovement,
    overall,
  }
}

/**
 * Check if movement matches within time window (±0.5-1 second)
 * Based on expert feedback: "if on a beat in the ±0.5 or 1 second, your movement is not matching,
 * then it is considered mostly as a little wrong and not acceptable"
 * 
 * @param userPoseWindow - User's recent poses
 * @param referencePoseWindow - Reference's recent poses
 * @param timeWindowSeconds - Time window in seconds (default 0.5-1 second)
 * @returns Whether movement matches within time window
 */
function checkTimeBasedMovementMatch(
  userPoseWindow: PoseLandmarks[],
  referencePoseWindow: PoseLandmarks[],
  timeWindowSeconds: number = 0.75 // Default 0.75 seconds (between 0.5 and 1.0)
): { matches: boolean; mismatchRatio: number } {
  if (userPoseWindow.length < 2 || referencePoseWindow.length < 2) {
    return { matches: false, mismatchRatio: 1.0 }
  }

  // Check movement in the time window (approximately timeWindowSeconds worth of frames)
  const fps = 30 // Assume 30fps
  const windowFrames = Math.ceil(timeWindowSeconds * fps)
  const checkFrames = Math.min(windowFrames, userPoseWindow.length - 1, referencePoseWindow.length - 1)
  
  let matchingFrames = 0
  let totalFrames = 0
  const movementThreshold = 0.005

  // Check last N frames (within time window)
  for (let i = 0; i < checkFrames; i++) {
    const userIdx = userPoseWindow.length - 1 - i
    const refIdx = referencePoseWindow.length - 1 - i
    
    if (userIdx < 1 || refIdx < 1) break
    
    const prevUserPose = userPoseWindow[userIdx - 1]
    const currUserPose = userPoseWindow[userIdx]
    const prevRefPose = referencePoseWindow[refIdx - 1]
    const currRefPose = referencePoseWindow[refIdx]
    
    const userMovement = calculateMovementMagnitude(prevUserPose, currUserPose)
    const refMovement = calculateMovementMagnitude(prevRefPose, currRefPose)
    
    const userIsMoving = userMovement.overall > movementThreshold
    const refIsMoving = refMovement.overall > movementThreshold
    
    // Movement matches if both are moving or both are static
    if (userIsMoving === refIsMoving) {
      matchingFrames++
    }
    
    totalFrames++
  }

  const mismatchRatio = totalFrames > 0 ? 1.0 - (matchingFrames / totalFrames) : 1.0
  const matches = mismatchRatio < 0.3 // Less than 30% mismatch = acceptable

  return { matches, mismatchRatio }
}

/**
 * Enhanced pose distance calculation
 * DANCE-FOCUSED: Combines position (40%), alignment (25%), flow (20%), angles (15%)
 * With adaptive weighting based on what's moving in reference video
 */
function poseFrameDistance(
  pose1: PoseLandmarks,
  pose2: PoseLandmarks,
  prevPose1?: PoseLandmarks | null,
  prevPose2?: PoseLandmarks | null
): number {
  if (pose1.landmarks.length !== 33 || pose2.landmarks.length !== 33) {
    console.warn('⚠️ Invalid pose: expected 33 landmarks')
    return Infinity
  }

  // Step 1: Normalize poses (center on hip, scale by body size)
  // This makes scoring forgiving of different body sizes and positions
  const normalizedPose1 = normalizePose(pose1)
  const normalizedPose2 = normalizePose(pose2)

  // DANCE-FOCUSED: Calculate adaptive weights based on what's moving in reference
  // Weight shifts based on movement in reference video (what body parts are active)
  let refMovement: MovementMagnitudes | null = null
  let adaptiveWeights = {
    upperBody: 1.0,
    lowerBody: 1.0,
    core: 1.5, // Core/weight shift always important (default 1.5x)
  }

  if (prevPose2) {
    refMovement = calculateMovementMagnitude(prevPose2, normalizedPose2)
    
    // Adaptive weighting: increase weight for body parts that are moving more in reference
    const movementThreshold = 0.01 // Threshold for "moving" detection
    const weightBoost = 1.5 // How much to boost weight for active body parts
    
    if (refMovement.upperBody > movementThreshold && refMovement.lowerBody > movementThreshold) {
      // Both moving - use balanced weights
      if (refMovement.upperBody > refMovement.lowerBody) {
        adaptiveWeights.upperBody = weightBoost
      } else {
        adaptiveWeights.lowerBody = weightBoost
      }
    } else if (refMovement.upperBody > movementThreshold) {
      // Only upper body moving - weight it more
      adaptiveWeights.upperBody = weightBoost
    } else if (refMovement.lowerBody > movementThreshold) {
      // Only lower body moving - weight it more
      adaptiveWeights.lowerBody = weightBoost
    }

    // Core movement (weight shift) is always important - boost if moving
    if (refMovement.core > movementThreshold) {
      adaptiveWeights.core = 2.0 // Very important when core is moving
    }
  }

  // Step 2: Calculate normalized position distance (40% weight)
  // DANCE-FOCUSED: Adaptive weighting based on reference movement
  let positionalDistance = 0
  let positionalWeight = 0

  // Joint groupings for adaptive weighting
  const UPPER_BODY_JOINTS = [11, 12, 13, 14, 15, 16] // Shoulders, Elbows, Wrists
  const LOWER_BODY_JOINTS = [23, 24, 25, 26, 27, 28] // Hips, Knees, Ankles
  const CORE_JOINTS = [11, 12, 23, 24] // Shoulders and Hips (spine/core alignment)
  const TORSO_JOINTS = [11, 12, 23, 24] // Shoulders and Hips (torso/spine)
  const LIMB_JOINTS = [15, 16, 27, 28] // Wrists and Ankles

  for (let i = 0; i < 33; i++) {
    const kp1 = normalizedPose1.landmarks[i]
    const kp2 = normalizedPose2.landmarks[i]

    // Skip if either keypoint has low visibility
    if (kp1.visibility < 0.3 || kp2.visibility < 0.3) {
      continue
    }

    // Calculate distance on normalized poses with Z-axis handling
    const dx = kp1.x - kp2.x
    const dy = kp1.y - kp2.y
    const dz = (kp1.z - kp2.z) * 1.5 // Z-axis weighted 1.5x for depth differences
    
    // Use weighted Euclidean distance
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)

    // DANCE-FOCUSED: Adaptive weighting based on reference movement
    let weight = 1.0
    if (CORE_JOINTS.includes(i)) {
      // Core joints (shoulders, hips) - always important, especially for weight shift
      weight = 2.5 * adaptiveWeights.core // Boosted by core movement
    } else if (UPPER_BODY_JOINTS.includes(i)) {
      // Upper body - weighted by upper body movement
      weight = 2.0 * adaptiveWeights.upperBody
    } else if (LOWER_BODY_JOINTS.includes(i)) {
      // Lower body - weighted by lower body movement
      weight = 2.0 * adaptiveWeights.lowerBody
    } else if (TORSO_JOINTS.includes(i)) {
      // Torso connections
      weight = 2.0
    } else if (LIMB_JOINTS.includes(i)) {
      // Limbs (wrists, ankles)
      weight = 1.5
    } else if (KEY_JOINTS.includes(i)) {
      // Other key joints
      weight = 1.0
    } else {
      // Face/hands
      weight = 0.5
    }

    const visibility = Math.min(kp1.visibility, kp2.visibility)
    positionalDistance += dist * weight * visibility
    positionalWeight += weight * visibility
  }

  const avgPositionalDistance = positionalWeight > 0 ? positionalDistance / positionalWeight : Infinity

  // Step 3: Calculate joint angle differences (40% weight) - Most important for dance
  const angles1 = calculateJointAngles(normalizedPose1)
  const angles2 = calculateJointAngles(normalizedPose2)
  let angleDistance = 0
  let angleCount = 0

  if (angles1 && angles2) {
    // Compare angles (difference in degrees, normalized to 0-1 scale)
    // STRICTER: More precise frame-by-frame matching
    const angleDiff = (angle1: number, angle2: number) => {
      const diff = Math.abs(angle1 - angle2)
      // Stricter normalization: 15° difference = 0.1, 30° = 0.2, 45° = 0.3, 60° = 0.4, 90° = 0.6
      // This makes small differences more visible (frame-by-frame precision)
      return Math.min(0.8, diff / 150) // Stricter: smaller angle differences have more impact
    }

    angleDistance += angleDiff(angles1.leftArmAngle, angles2.leftArmAngle)
    angleDistance += angleDiff(angles1.rightArmAngle, angles2.rightArmAngle)
    angleDistance += angleDiff(angles1.leftLegAngle, angles2.leftLegAngle)
    angleDistance += angleDiff(angles1.rightLegAngle, angles2.rightLegAngle)
    angleDistance += angleDiff(angles1.torsoAngle, angles2.torsoAngle) * 0.5 // Torso less critical
    angleCount = 4.5
  }

  const avgAngleDistance = angleCount > 0 ? angleDistance / angleCount : 0.3 // Default penalty if angles unavailable

  // Step 4: Calculate movement direction similarity and MOVEMENT MISMATCH detection
  // CRITICAL: Detect when reference is moving but user is static (or vice versa)
  let directionDistance = 0
  let directionCount = 0
  let movementMismatchPenalty = 0 // Heavy penalty for movement mismatches

  if (prevPose1 && prevPose2) {
    const timeDelta = Math.abs(pose1.timestamp - prevPose1.timestamp) || 33 // Default 33ms (30fps)
    const vel1 = calculateVelocity(prevPose1, normalizedPose1, timeDelta)
    const vel2 = calculateVelocity(prevPose2, normalizedPose2, timeDelta)
    
    // Calculate movement magnitudes for mismatch detection
    const userMovement = calculateMovementMagnitude(prevPose1, normalizedPose1)
    const refMovement = calculateMovementMagnitude(prevPose2, normalizedPose2)
    
    // CRITICAL: Detect movement mismatch (reference moving but user static, or vice versa)
    const movementThreshold = 0.005 // Threshold for "moving" vs "static"
    const refIsMoving = refMovement.overall > movementThreshold
    const userIsMoving = userMovement.overall > movementThreshold
    
    if (refIsMoving && !userIsMoving) {
      // Reference is moving but user is standing still - HEAVY PENALTY
      // This is the main issue: user should be moving but isn't
      movementMismatchPenalty = 0.8 // Very high penalty (80% of max distance)
      // @ts-ignore
      if (!global._movementMismatchLogged) {
        // @ts-ignore
        global._movementMismatchLogged = true
        console.log(`⚠️ Movement mismatch detected: Reference moving (${refMovement.overall.toFixed(4)}) but user static (${userMovement.overall.toFixed(4)})`)
      }
    } else if (!refIsMoving && userIsMoving) {
      // Reference is static but user is moving - moderate penalty
      movementMismatchPenalty = 0.4 // Moderate penalty
    } else if (refIsMoving && userIsMoving) {
      // Both moving - check if movement magnitudes are similar
      const movementRatio = Math.min(userMovement.overall, refMovement.overall) / Math.max(userMovement.overall, refMovement.overall)
      if (movementRatio < 0.3) {
        // Movement magnitudes are very different (one moving much more than other)
        movementMismatchPenalty = 0.3 // Moderate penalty
      }
    }
    // If both static, no movement mismatch penalty (but position/angle differences still matter)

    if (vel1 && vel2) {
      // Compare velocity directions (how skeleton is moving)
      const directionDiff = (v1: { x: number; y: number; z: number } | null, v2: { x: number; y: number; z: number } | null) => {
        if (!v1 || !v2) return 0.5 // Default penalty if unavailable
        // Calculate angle between velocity vectors (0-180°)
        const angle = angleBetweenVectors(v1, v2)
        // Normalize: 0° = same direction (0), 180° = opposite (0.5)
        return Math.min(0.5, angle / 360)
      }

      if (vel1.shoulderVelocity && vel2.shoulderVelocity) {
        directionDistance += directionDiff(vel1.shoulderVelocity, vel2.shoulderVelocity)
        directionCount++
      }
      if (vel1.hipVelocity && vel2.hipVelocity) {
        directionDistance += directionDiff(vel1.hipVelocity, vel2.hipVelocity)
        directionCount++
      }
      if (vel1.kneeVelocity && vel2.kneeVelocity) {
        directionDistance += directionDiff(vel1.kneeVelocity, vel2.kneeVelocity)
        directionCount++
      }
    }
  }

  const avgDirectionDistance = directionCount > 0 ? directionDistance / directionCount : 0.2 // Default small penalty
  
  // CRITICAL: Apply movement mismatch penalty to flow/transition component
  // If user is not moving when they should be, heavily penalize flow
  const flowDistance = avgDirectionDistance + movementMismatchPenalty

  // Step 5: Calculate relative distances (5% weight) - Body proportions
  let relativeDistance = 0
  let relativeCount = 0

  const landmarks1 = normalizedPose1.landmarks
  const landmarks2 = normalizedPose2.landmarks

  // Compare relative distances between key joints
  const relativeDist = (kp1a: PoseKeypoint, kp1b: PoseKeypoint, kp2a: PoseKeypoint, kp2b: PoseKeypoint) => {
    if (kp1a.visibility < 0.3 || kp1b.visibility < 0.3 || kp2a.visibility < 0.3 || kp2b.visibility < 0.3) {
      return null
    }
    const dist1 = keypointDistance(kp1a, kp1b)
    const dist2 = keypointDistance(kp2a, kp2b)
    if (dist1 === 0 && dist2 === 0) return 0
    if (dist1 === 0 || dist2 === 0) return 0.3 // Penalty if one is zero
    const ratio = Math.abs(dist1 - dist2) / Math.max(dist1, dist2)
    return Math.min(0.5, ratio) // Cap at 0.5
  }

  // Shoulder width
  const shoulderWidth = relativeDist(landmarks1[11], landmarks1[12], landmarks2[11], landmarks2[12])
  if (shoulderWidth !== null) {
    relativeDistance += shoulderWidth
    relativeCount++
  }

  // Hip width
  const hipWidth = relativeDist(landmarks1[23], landmarks1[24], landmarks2[23], landmarks2[24])
  if (hipWidth !== null) {
    relativeDistance += hipWidth
    relativeCount++
  }

  // Torso length (shoulder to hip)
  const shoulderCenter1 = {
    x: (landmarks1[11].x + landmarks1[12].x) / 2,
    y: (landmarks1[11].y + landmarks1[12].y) / 2,
    z: (landmarks1[11].z + landmarks1[12].z) / 2,
  }
  const hipCenter1 = {
    x: (landmarks1[23].x + landmarks1[24].x) / 2,
    y: (landmarks1[23].y + landmarks1[24].y) / 2,
    z: (landmarks1[23].z + landmarks1[24].z) / 2,
  }
  const shoulderCenter2 = {
    x: (landmarks2[11].x + landmarks2[12].x) / 2,
    y: (landmarks2[11].y + landmarks2[12].y) / 2,
    z: (landmarks2[11].z + landmarks2[12].z) / 2,
  }
  const hipCenter2 = {
    x: (landmarks2[23].x + landmarks2[24].x) / 2,
    y: (landmarks2[23].y + landmarks2[24].y) / 2,
    z: (landmarks2[23].z + landmarks2[24].z) / 2,
  }
  const torsoLength = relativeDist(
    { ...shoulderCenter1, visibility: 1 },
    { ...hipCenter1, visibility: 1 },
    { ...shoulderCenter2, visibility: 1 },
    { ...hipCenter2, visibility: 1 }
  )
  if (torsoLength !== null) {
    relativeDistance += torsoLength
    relativeCount++
  }

  const avgRelativeDistance = relativeCount > 0 ? relativeDistance / relativeCount : 0.1 // Default small penalty

  // Step 6: Combine all metrics with weights
  // DANCE-FOCUSED PRIORITY (based on expert feedback):
  // 1. Position (most important) - where limbs are in space
  // 2. Body alignment (spine, shoulders, hips relative to each other)
  // 3. Flow/transition (how smoothly movements connect) - INCREASED when movement mismatch detected
  // 4. Joint angles (how limbs are bent)
  // Position: 40%, Alignment: 25%, Flow/Direction: 20% (increased to 30% if movement mismatch), Angles: 15%
  
  // CRITICAL: If movement mismatch detected, increase flow weight significantly
  // This ensures standing still when reference is moving gets heavily penalized
  let flowWeight = 0.20
  let otherWeights = 0.80 // Position + Alignment + Angles
  
  if (movementMismatchPenalty > 0.5) {
    // Heavy movement mismatch (reference moving, user static) - prioritize flow
    flowWeight = 0.40 // Increase flow weight to 40%
    otherWeights = 0.60 // Reduce other weights proportionally
  } else if (movementMismatchPenalty > 0.2) {
    // Moderate movement mismatch - moderate flow increase
    flowWeight = 0.30
    otherWeights = 0.70
  }
  
  // Normalize other weights proportionally
  const positionWeight = 0.40 * (otherWeights / 0.80)
  const alignmentWeight = 0.25 * (otherWeights / 0.80)
  const angleWeight = 0.15 * (otherWeights / 0.80)
  
  const combinedDistance = 
    avgPositionalDistance * positionWeight + // Position - highest priority
    avgRelativeDistance * alignmentWeight + // Alignment - second priority
    flowDistance * flowWeight + // Flow/transition with movement mismatch penalty - third priority (increased if mismatch)
    avgAngleDistance * angleWeight // Joint angles - fourth priority

  // Debug log (first time only)
  // @ts-ignore - global variable for debug logging
  if (!global._enhancedScoreDebugLogged && isFinite(combinedDistance)) {
    // @ts-ignore
    global._enhancedScoreDebugLogged = true
    console.log(`🔍 Enhanced scoring - Position: ${avgPositionalDistance.toFixed(3)}, Angles: ${avgAngleDistance.toFixed(3)}, Direction: ${avgDirectionDistance.toFixed(3)}, Relative: ${avgRelativeDistance.toFixed(3)}, Combined: ${combinedDistance.toFixed(3)}`)
  }

  return combinedDistance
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
      // Use enhanced pose distance with previous frames for movement direction
      const prevUserPose = i > 1 ? userPoses[i - 2] : null
      const prevRefPose = j > 1 ? referencePoses[j - 2] : null
      const cost = poseFrameDistance(userPoses[i - 1], referencePoses[j - 1], prevUserPose, prevRefPose)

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
 * Uses exponential decay with motivational curve:
 * - More forgiving for users trying to match (encouraging scores)
 * - Still accurate enough to distinguish good vs poor matches
 * - Focuses on movement matching (angles + direction) rather than exact position
 */
function normalizeScore(distance: number, sequenceLength: number): number {
  if (!isFinite(distance) || sequenceLength === 0) {
    return 0
  }

  // Normalize by sequence length to handle different video durations
  const normalizedDistance = distance / sequenceLength

  // Enhanced exponential decay with motivational calibration
  // Adjusted to be more forgiving while still accurate
  // k = 2.5 (more forgiving than 3.0) means:
  // - distance 0.05 → score ~88 (very good match)
  // - distance 0.10 → score ~78 (good match)
  // - distance 0.15 → score ~68 (decent match)
  // - distance 0.20 → score ~61 (needs improvement)
  // - distance 0.30 → score ~47 (poor match)
  // - distance 0.50 → score ~29 (very poor)
  const k = 2.5
  const score = 100 * Math.exp(-k * normalizedDistance)

  // Apply motivational boost: If user is trying (distance < 0.3), give slight boost
  // This encourages users to keep practicing
  let finalScore = score
  if (normalizedDistance < 0.3) {
    // Boost scores in the "trying" range (0-30 distance)
    const boost = (0.3 - normalizedDistance) / 0.3 * 5 // Up to 5 point boost
    finalScore = Math.min(100, score + boost)
  }

  return Math.max(0, Math.min(100, finalScore))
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
 * Find best-matching reference pose within a temporal window
 * Handles timing differences (user slightly ahead/behind reference)
 * 
 * @param userPose - User's current pose
 * @param referencePoseWindow - Window of reference poses to search
 * @param centerIdx - Center index (current temporal position)
 * @param searchRadius - How many frames to search before/after (default 5)
 * @returns Best matching reference pose, its distance, and index
 */
function findBestMatchingReferencePose(
  userPose: PoseLandmarks,
  referencePoseWindow: PoseLandmarks[],
  centerIdx: number,
  searchRadius: number = 5
): { pose: PoseLandmarks; distance: number; index: number } | null {
  if (referencePoseWindow.length === 0) {
    return null
  }

  // Search within ±searchRadius frames (e.g., ±5 frames = 11 frames total)
  const startIdx = Math.max(0, centerIdx - searchRadius)
  const endIdx = Math.min(referencePoseWindow.length, centerIdx + searchRadius + 1)

  let bestDistance = Infinity
  let bestPose: PoseLandmarks | null = null
  let bestIndex = centerIdx

  // Find best matching pose in the window
  for (let i = startIdx; i < endIdx; i++) {
    const refPose = referencePoseWindow[i]
    
    // Calculate distance without previous poses (faster, for search)
    // We're looking for best match, not exact frame-to-frame
    const dist = poseFrameDistance(userPose, refPose, null, null)
    
    if (isFinite(dist) && dist < bestDistance) {
      bestDistance = dist
      bestPose = refPose
      bestIndex = i
    }
  }

  if (bestPose) {
    return { pose: bestPose, distance: bestDistance, index: bestIndex }
  }

  return null
}

/**
 * Calculate real-time score for streaming frames
 * DANCE-FOCUSED: Uses temporal window matching (±5 frames) and sequence comparison (3-5 frames)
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

  // DANCE-FOCUSED: Use sequence comparison (3-5 frames) for flow/transition evaluation
  // This matches transitions and momentum, not just static poses
  const sequenceSize = Math.min(5, Math.min(userPoseWindow.length, referencePoseWindow.length))
  const searchRadius = 5 // ±5 frames temporal window for timing flexibility
  
  if (sequenceSize < 3) {
    // Need at least 3 frames for sequence comparison
    return 0
  }

  let totalDistance = 0
  let validFrames = 0
  let maxDistance = 0 // Track worst frame for variance
  let minDistance = Infinity // Track best frame for variance

  // CRITICAL: Track movement mismatch across sequence
  // This helps detect when user is standing still while reference is moving
  let totalMovementMismatch = 0
  let movementMismatchFrames = 0

  // Compare sequences (last N frames) for flow/transition evaluation
  // Start from the most recent frames (most relevant for current position)
  for (let i = 0; i < sequenceSize; i++) {
    const userIdx = userPoseWindow.length - sequenceSize + i
    const centerRefIdx = referencePoseWindow.length - sequenceSize + i
    
    const userPose = userPoseWindow[userIdx]
    
    // Find best-matching reference pose within temporal window (±5 frames)
    // This handles timing differences (user slightly ahead/behind)
    const bestMatch = findBestMatchingReferencePose(
      userPose,
      referencePoseWindow,
      centerRefIdx,
      searchRadius
    )
    
    if (!bestMatch) {
      continue
    }
    
    const refPose = bestMatch.pose
    const matchedRefIdx = bestMatch.index
    
    // Get previous poses for movement direction/flow calculation
    const prevUserPose = userIdx > 0 ? userPoseWindow[userIdx - 1] : null
    const prevRefPose = matchedRefIdx > 0 ? referencePoseWindow[matchedRefIdx - 1] : null
    
    // CRITICAL: Check for movement mismatch BEFORE calculating distance
    // This helps identify when user is static but reference is moving
    if (prevUserPose && prevRefPose) {
      const userMovement = calculateMovementMagnitude(prevUserPose, userPose)
      const refMovement = calculateMovementMagnitude(prevRefPose, refPose)
      const movementThreshold = 0.005
      
      const refIsMoving = refMovement.overall > movementThreshold
      const userIsMoving = userMovement.overall > movementThreshold
      
      if (refIsMoving && !userIsMoving) {
        // Reference moving but user static - track this
        totalMovementMismatch += 1.0 // Full penalty
        movementMismatchFrames++
      } else if (!refIsMoving && userIsMoving) {
        // Reference static but user moving - moderate penalty
        totalMovementMismatch += 0.5
        movementMismatchFrames++
      } else if (refIsMoving && userIsMoving) {
        // Both moving - check if magnitudes are similar
        const movementRatio = Math.min(userMovement.overall, refMovement.overall) / Math.max(userMovement.overall, refMovement.overall)
        if (movementRatio < 0.3) {
          // Very different movement magnitudes
          totalMovementMismatch += 0.3
          movementMismatchFrames++
        }
      }
    }
    
    // Use enhanced pose distance with movement direction/flow
    const dist = poseFrameDistance(userPose, refPose, prevUserPose, prevRefPose)
    
    // Only count valid distances (not Infinity)
    if (isFinite(dist)) {
      totalDistance += dist
      validFrames++
      maxDistance = Math.max(maxDistance, dist)
      minDistance = Math.min(minDistance, dist)
    }
  }
  
  // CRITICAL: Apply movement mismatch penalty to overall distance
  // TIME-BASED CONSTRAINT: Movement must match within ±0.5-1 second window
  // Expert feedback: "if on a beat in the ±0.5 or 1 second, your movement is not matching,
  // then it is considered mostly as a little wrong and not acceptable"
  if (movementMismatchFrames > 0 && validFrames > 0) {
    const mismatchRatio = movementMismatchFrames / validFrames
    const avgMismatchPenalty = totalMovementMismatch / movementMismatchFrames
    
    // Check time-based movement match (within ±0.5-1 second window)
    const timeBasedMatch = checkTimeBasedMovementMatch(userPoseWindow, referencePoseWindow, 0.75)
    
    // If more than 50% of frames show movement mismatch OR time-based check fails, apply heavy penalty
    // This implements the time-based constraint: if movement doesn't match within the sequence,
    // it's considered "wrong and not acceptable"
    if (mismatchRatio > 0.5 || !timeBasedMatch.matches) {
      // Heavy penalty: multiply distance by mismatch factor
      // This ensures standing still when reference is moving gets very low scores
      const mismatchMultiplier = 1.0 + (avgMismatchPenalty * 2.5) // Up to 3.5x distance
      totalDistance = totalDistance * mismatchMultiplier
      
      // @ts-ignore
      if (!global._sequenceMismatchLogged) {
        // @ts-ignore
        global._sequenceMismatchLogged = true
        console.log(`⚠️ Sequence movement mismatch: ${(mismatchRatio * 100).toFixed(0)}% frames, time-based: ${timeBasedMatch.matches ? 'OK' : 'FAIL'}, applying ${mismatchMultiplier.toFixed(2)}x penalty`)
      }
    } else if (mismatchRatio > 0.3) {
      // Moderate mismatch (30-50% of frames) - moderate penalty
      const mismatchMultiplier = 1.0 + (avgMismatchPenalty * 1.5) // Up to 2.5x distance
      totalDistance = totalDistance * mismatchMultiplier
    }
  }

  if (validFrames === 0) {
    return 0
  }

  // Calculate average distance
  // DANCE-FOCUSED: Weight towards recent frames (more relevant for current position)
  let avgDistance = totalDistance / validFrames
  
  // Give more weight to most recent frame (most relevant for current feedback)
  const recentWeight = 0.3 // 30% weight for most recent frame
  if (validFrames > 1) {
    const mostRecentDist = poseFrameDistance(
      userPoseWindow[userPoseWindow.length - 1],
      findBestMatchingReferencePose(
        userPoseWindow[userPoseWindow.length - 1],
        referencePoseWindow,
        referencePoseWindow.length - 1,
        searchRadius
      )?.pose || referencePoseWindow[referencePoseWindow.length - 1],
      userPoseWindow.length > 1 ? userPoseWindow[userPoseWindow.length - 2] : null,
      referencePoseWindow.length > 1 ? referencePoseWindow[referencePoseWindow.length - 2] : null
    )
    
    if (isFinite(mostRecentDist)) {
      avgDistance = avgDistance * (1 - recentWeight) + mostRecentDist * recentWeight
    }
  }
  
  // If there's significant variance, it means user is inconsistent
  // Weight slightly towards worst frame to reflect this
  const variance = maxDistance - minDistance
  if (variance > 0.1 && validFrames > 2) {
    // Penalize inconsistency slightly
    avgDistance = avgDistance * 0.8 + maxDistance * 0.2
  }
  
  // Log raw distance for debugging (first time only)
  if (!global._scoreDebugLogged && avgDistance > 0) {
    global._scoreDebugLogged = true
    console.log(`🔍 Debug: Average pose distance: ${avgDistance.toFixed(4)}`)
  }
  
  // DANCE-FOCUSED normalization with improved score variation
  // Score interpretation (based on expert feedback):
  // 90-100: Excellent
  // 65-89: Good
  // 35-65: Needs work
  // Below 35: Poor
  let normalizedDistance = avgDistance
  let k = 3.5 // Adjusted exponential decay constant for better score variation
  
  // If distance suggests pixel coordinates (very large), adjust normalization
  if (avgDistance > 100) {
    // Likely pixel coordinates - normalize by typical image dimensions
    normalizedDistance = avgDistance / 640 // Assume ~640px width
    console.warn(`⚠️ Large distance suggests pixel coordinates - normalizing by 640: ${normalizedDistance.toFixed(4)}`)
  } else if (avgDistance > 1) {
    // Possibly unnormalized but not pixels - normalize more aggressively
    normalizedDistance = avgDistance / 10
    k = 8.0 // Adjusted for larger distances
  }
  
  // Calculate base score with DANCE-FOCUSED curve
  // k = 3.5 provides better variation in 35-89 range:
  // - distance 0.03 → score ~90 (excellent match)
  // - distance 0.08 → score ~75 (good match)
  // - distance 0.12 → score ~65 (good match - lower bound)
  // - distance 0.20 → score ~50 (needs work)
  // - distance 0.30 → score ~35 (needs work - lower bound)
  // - distance 0.40 → score ~25 (poor match)
  let score = 100 * Math.exp(-k * normalizedDistance)
  
  // CRITICAL: Additional penalty for movement mismatches
  // If user is standing still when reference is moving, heavily penalize
  // This ensures scores drop significantly (into "Needs work" or "Poor" range)
  // Score interpretation: 90-100 Excellent, 65-89 Good, 35-65 Needs work, Below 35 Poor
  if (normalizedDistance > 0.20) {
    // High distance - likely movement mismatch or poor matching
    // Apply penalty to push score into appropriate range
    if (normalizedDistance > 0.35) {
      // Very high distance - push to "Poor" range (below 35)
      score = score * 0.5 // Reduce by 50% to push below 35
    } else if (normalizedDistance > 0.25) {
      // High distance - push to "Needs work" lower range (35-50)
      score = score * 0.65 // Reduce by 35% to push to 35-50 range
    } else {
      // Moderate-high distance - push to "Needs work" upper range (50-65)
      score = score * 0.8 // Reduce by 20% to push to 50-65 range
    }
  }
  
  // IMPROVEMENT-FOCUSED: Encourage what's correct
  // Only give boost if score is genuinely good (not from static matching)
  // If user is doing well (score > 70) AND distance is low (genuine match), give boost
  if (score >= 70 && score < 90 && normalizedDistance < 0.10) {
    // Slight boost for good performance to encourage continuation
    // Only if distance is genuinely low (not from static-to-static matching)
    score = Math.min(100, score + (score - 70) / 20 * 3) // Up to 3 point boost
  } else if (score >= 50 && score < 70 && normalizedDistance < 0.15) {
    // Small boost for decent performance to encourage improvement
    // Only if distance is reasonable (not from movement mismatch)
    score = Math.min(100, score + (score - 50) / 20 * 2) // Up to 2 point boost
  }
  
  const finalScore = Math.max(0, Math.min(100, score))
  
  // Log score calculation for debugging (first time only)
  if (!global._scoreCalcLogged && finalScore > 0) {
    global._scoreCalcLogged = true
    console.log(`🔍 Debug: Score calculation - distance: ${avgDistance.toFixed(4)}, normalized: ${normalizedDistance.toFixed(4)}, k: ${k}, score: ${finalScore.toFixed(1)}`)
  }
  
  return finalScore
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
