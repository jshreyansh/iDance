/**
 * Real-Time Pose Detection Service
 * 
 * Uses TensorFlow.js with MoveNet/BlazePose to detect human pose keypoints
 * from video frames in real-time.
 * 
 * Keypoints include: nose, eyes, ears, shoulders, elbows, wrists, hips, knees, ankles, etc.
 */

import * as poseDetection from '@tensorflow-models/pose-detection'
import * as tf from '@tensorflow/tfjs'
import '@tensorflow/tfjs-backend-webgl'

// Pose keypoint structure
export interface Keypoint {
  x: number
  y: number
  score?: number // Confidence score 0-1
  name?: string
}

export interface Pose {
  keypoints: Keypoint[]
  score?: number
}

// Detector instance (singleton)
let detectorInstance: poseDetection.PoseDetector | null = null
let isInitialized = false

/**
 * Initialize TensorFlow.js and create pose detector
 * Call this once at app startup or before first use
 */
export async function initializePoseDetector(): Promise<void> {
  if (isInitialized && detectorInstance) {
    console.log('✅ Pose detector already initialized')
    return
  }

  try {
    console.log('🔧 Initializing TensorFlow.js backend...')
    
    // Set backend to WebGL for better performance
    await tf.setBackend('webgl')
    await tf.ready()
    
    console.log('✅ TensorFlow.js backend ready:', tf.getBackend())
    
    // Create MoveNet detector (faster, good for real-time)
    // Alternative: BlazePose (more accurate but slower)
    console.log('🔧 Creating MoveNet pose detector...')
    
    const detectorConfig: poseDetection.MoveNetModelConfig = {
      modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING, // Lightning = fast, Thunder = accurate
      enableSmoothing: true,
      minPoseScore: 0.25, // Lower threshold for detection
    }
    
    detectorInstance = await poseDetection.createDetector(
      poseDetection.SupportedModels.MoveNet,
      detectorConfig
    )
    
    isInitialized = true
    console.log('✅ Pose detector initialized successfully')
    
  } catch (error) {
    console.error('❌ Failed to initialize pose detector:', error)
    throw error
  }
}

/**
 * Alternative: Initialize with BlazePose (more accurate, slower)
 * Uncomment to use instead of MoveNet
 */
/*
export async function initializeBlazePoseDetector(): Promise<void> {
  if (isInitialized && detectorInstance) {
    return
  }

  try {
    await tf.setBackend('webgl')
    await tf.ready()
    
    const detectorConfig: poseDetection.MediaPipePoseMediaPipeModelConfig = {
      runtime: 'mediapipe',
      modelType: 'lite', // 'lite', 'full', or 'heavy'
      solutionPath: 'https://cdn.jsdelivr.net/npm/@mediapipe/pose',
    }
    
    detectorInstance = await poseDetection.createDetector(
      poseDetection.SupportedModels.BlazePose,
      detectorConfig
    )
    
    isInitialized = true
  } catch (error) {
    console.error('Failed to initialize BlazePose detector:', error)
    throw error
  }
}
*/

/**
 * Detect pose from an HTML video element
 * Returns keypoints for all detected body parts
 */
export async function detectPoseFromVideo(
  videoElement: HTMLVideoElement
): Promise<Pose | null> {
  if (!detectorInstance) {
    console.warn('⚠️ Pose detector not initialized. Call initializePoseDetector() first.')
    return null
  }

  try {
    // Detect poses in the current video frame
    const poses = await detectorInstance.estimatePoses(videoElement, {
      maxPoses: 1, // Only detect one person
      flipHorizontal: false,
    })

    if (poses.length === 0) {
      return null
    }

    return poses[0]
  } catch (error) {
    console.error('❌ Error detecting pose from video:', error)
    return null
  }
}

/**
 * Detect pose from a canvas element (for React Native)
 * This works with canvas frames extracted from camera
 */
export async function detectPoseFromCanvas(
  canvas: HTMLCanvasElement
): Promise<Pose | null> {
  if (!detectorInstance) {
    console.warn('⚠️ Pose detector not initialized')
    return null
  }

  try {
    const poses = await detectorInstance.estimatePoses(canvas, {
      maxPoses: 1,
      flipHorizontal: false,
    })

    if (poses.length === 0) {
      return null
    }

    return poses[0]
  } catch (error) {
    console.error('❌ Error detecting pose from canvas:', error)
    return null
  }
}

/**
 * Detect pose from an ImageData object
 */
export async function detectPoseFromImageData(
  imageData: ImageData
): Promise<Pose | null> {
  if (!detectorInstance) {
    console.warn('⚠️ Pose detector not initialized')
    return null
  }

  try {
    // Convert ImageData to tensor
    const tensor = tf.browser.fromPixels(imageData)
    
    const poses = await detectorInstance.estimatePoses(tensor as any, {
      maxPoses: 1,
      flipHorizontal: false,
    })

    // Clean up tensor
    tensor.dispose()

    if (poses.length === 0) {
      return null
    }

    return poses[0]
  } catch (error) {
    console.error('❌ Error detecting pose from ImageData:', error)
    return null
  }
}

/**
 * Extract normalized keypoints (x, y coordinates normalized to 0-1)
 * This makes keypoints independent of video resolution
 */
export function normalizeKeypoints(
  keypoints: Keypoint[],
  videoWidth: number,
  videoHeight: number
): Keypoint[] {
  return keypoints.map(kp => ({
    x: kp.x / videoWidth,
    y: kp.y / videoHeight,
    score: kp.score,
    name: kp.name,
  }))
}

/**
 * Filter keypoints by confidence score
 * Only keep keypoints above threshold
 */
export function filterKeypointsByConfidence(
  keypoints: Keypoint[],
  minScore: number = 0.3
): Keypoint[] {
  return keypoints.filter(kp => !kp.score || kp.score >= minScore)
}

/**
 * Convert pose to simple array format for DTW calculation
 * Returns [x1, y1, x2, y2, ..., xN, yN]
 */
export function poseToArray(keypoints: Keypoint[]): number[] {
  const result: number[] = []
  keypoints.forEach(kp => {
    result.push(kp.x, kp.y)
  })
  return result
}

/**
 * Cleanup detector and free resources
 */
export async function disposePoseDetector(): Promise<void> {
  if (detectorInstance) {
    detectorInstance.dispose()
    detectorInstance = null
    isInitialized = false
    console.log('✅ Pose detector disposed')
  }
}

/**
 * Get detector status
 */
export function isDetectorReady(): boolean {
  return isInitialized && detectorInstance !== null
}

/**
 * MoveNet keypoint indices (17 keypoints)
 * 0: nose
 * 1: left_eye, 2: right_eye
 * 3: left_ear, 4: right_ear
 * 5: left_shoulder, 6: right_shoulder
 * 7: left_elbow, 8: right_elbow
 * 9: left_wrist, 10: right_wrist
 * 11: left_hip, 12: right_hip
 * 13: left_knee, 14: right_knee
 * 15: left_ankle, 16: right_ankle
 */
export const MOVENET_KEYPOINT_NAMES = [
  'nose',
  'left_eye', 'right_eye',
  'left_ear', 'right_ear',
  'left_shoulder', 'right_shoulder',
  'left_elbow', 'right_elbow',
  'left_wrist', 'right_wrist',
  'left_hip', 'right_hip',
  'left_knee', 'right_knee',
  'left_ankle', 'right_ankle',
]

/**
 * Draw keypoints on canvas (for debugging/visualization)
 */
export function drawKeypoints(
  ctx: CanvasRenderingContext2D,
  keypoints: Keypoint[],
  minScore: number = 0.3,
  radius: number = 5,
  color: string = '#00ff00'
): void {
  ctx.fillStyle = color
  keypoints.forEach(kp => {
    if (!kp.score || kp.score >= minScore) {
      ctx.beginPath()
      ctx.arc(kp.x, kp.y, radius, 0, 2 * Math.PI)
      ctx.fill()
    }
  })
}

/**
 * Draw skeleton connections between keypoints
 */
export function drawSkeleton(
  ctx: CanvasRenderingContext2D,
  keypoints: Keypoint[],
  minScore: number = 0.3,
  lineWidth: number = 2,
  color: string = '#00ff00'
): void {
  // Define skeleton connections (pairs of keypoint indices)
  const connections = [
    [5, 6],   // shoulders
    [5, 7],   // left shoulder to elbow
    [7, 9],   // left elbow to wrist
    [6, 8],   // right shoulder to elbow
    [8, 10],  // right elbow to wrist
    [5, 11],  // left shoulder to hip
    [6, 12],  // right shoulder to hip
    [11, 12], // hips
    [11, 13], // left hip to knee
    [13, 15], // left knee to ankle
    [12, 14], // right hip to knee
    [14, 16], // right knee to ankle
  ]

  ctx.strokeStyle = color
  ctx.lineWidth = lineWidth

  connections.forEach(([startIdx, endIdx]) => {
    const start = keypoints[startIdx]
    const end = keypoints[endIdx]

    if (
      start && end &&
      (!start.score || start.score >= minScore) &&
      (!end.score || end.score >= minScore)
    ) {
      ctx.beginPath()
      ctx.moveTo(start.x, start.y)
      ctx.lineTo(end.x, end.y)
      ctx.stroke()
    }
  })
}
