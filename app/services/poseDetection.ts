/**
 * On-Device Pose Detection Service
 * 
 * Uses MediaPipe Pose (BlazePose GHUM 3D) for extracting 33 3D keypoints
 * Works on iOS, Android (native), and Web (WebAssembly)
 * 100% on-device, no backend required
 */

import { Platform } from 'react-native'

export interface PoseKeypoint {
  x: number // Normalized 0-1
  y: number // Normalized 0-1
  z: number // Depth (relative to hips)
  visibility: number // 0-1 confidence
}

export interface BoneQuaternion {
  x: number; y: number; z: number; w: number
}

export interface BoneRotations {
  hips?:          BoneQuaternion
  spine?:         BoneQuaternion
  chest?:         BoneQuaternion
  neck?:          BoneQuaternion
  head?:          BoneQuaternion
  rightUpperArm?: BoneQuaternion
  rightLowerArm?: BoneQuaternion
  leftUpperArm?:  BoneQuaternion
  leftLowerArm?:  BoneQuaternion
  rightUpperLeg?: BoneQuaternion
  rightLowerLeg?: BoneQuaternion
  leftUpperLeg?:  BoneQuaternion
  leftLowerLeg?:  BoneQuaternion
}

export interface PoseLandmarks {
  landmarks: PoseKeypoint[] // 33 keypoints
  timestamp: number
  boneRotations?: BoneRotations // pre-computed VRM bone quaternions from world landmarks
}

export interface PoseDetectionResult {
  poses: PoseLandmarks[]
  processingTime: number
}

/**
 * MediaPipe Pose Landmark indices
 * https://developers.google.com/mediapipe/solutions/vision/pose_landmarker
 */
export const PoseLandmark = {
  NOSE: 0,
  LEFT_EYE_INNER: 1,
  LEFT_EYE: 2,
  LEFT_EYE_OUTER: 3,
  RIGHT_EYE_INNER: 4,
  RIGHT_EYE: 5,
  RIGHT_EYE_OUTER: 6,
  LEFT_EAR: 7,
  RIGHT_EAR: 8,
  MOUTH_LEFT: 9,
  MOUTH_RIGHT: 10,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_PINKY: 17,
  RIGHT_PINKY: 18,
  LEFT_INDEX: 19,
  RIGHT_INDEX: 20,
  LEFT_THUMB: 21,
  RIGHT_THUMB: 22,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_HEEL: 29,
  RIGHT_HEEL: 30,
  LEFT_FOOT_INDEX: 31,
  RIGHT_FOOT_INDEX: 32,
}

/**
 * Key joints for dance scoring (weighted higher)
 */
export const KEY_JOINTS = [
  PoseLandmark.LEFT_SHOULDER,
  PoseLandmark.RIGHT_SHOULDER,
  PoseLandmark.LEFT_ELBOW,
  PoseLandmark.RIGHT_ELBOW,
  PoseLandmark.LEFT_WRIST,
  PoseLandmark.RIGHT_WRIST,
  PoseLandmark.LEFT_HIP,
  PoseLandmark.RIGHT_HIP,
  PoseLandmark.LEFT_KNEE,
  PoseLandmark.RIGHT_KNEE,
  PoseLandmark.LEFT_ANKLE,
  PoseLandmark.RIGHT_ANKLE,
]

class PoseDetectionService {
  private detector: any = null
  private isInitialized = false
  private modelPath = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task'

  /**
   * Initialize MediaPipe Pose detector
   * Platform-specific initialization
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log('✅ Pose detector already initialized')
      return
    }

    console.log('🔧 Initializing on-device pose detector...')
    const startTime = Date.now()

    try {
      if (Platform.OS === 'web') {
        await this.initializeWeb()
      } else {
        await this.initializeNative()
      }

      this.isInitialized = true
      const duration = Date.now() - startTime
      console.log(`✅ Pose detector initialized in ${duration}ms`)
    } catch (error) {
      console.error('❌ Failed to initialize pose detector:', error)
      throw error
    }
  }

  /**
   * Initialize MediaPipe Pose for Web (WebAssembly)
   */
  private async initializeWeb(): Promise<void> {
    const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision')

    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm'
    )

    this.detector = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: this.modelPath,
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    })

    console.log('✅ Web pose detector initialized')
  }

  /**
   * Initialize MediaPipe Pose for Native (iOS/Android)
   * 
   * Uses vision-camera-pose-detector plugin with MLKit
   * This provides 33 pose landmarks compatible with MediaPipe format
   * 
   * Note: On native, actual pose detection happens in VisionCamera frame processor
   * via detectPoseFromFrame(). This initialization just marks the detector as ready.
   */
  private async initializeNative(): Promise<void> {
    try {
      // Check if native pose detection is available
      const { isNativePoseDetectionAvailable } = await import('./nativePoseDetection')
      
      if (!isNativePoseDetectionAvailable()) {
        // Don't fall back to web - web APIs don't exist on native
        // Instead, mark as initialized but note that detection happens via frame processor
        console.warn('⚠️ vision-camera-pose-detector not available')
        console.log('📱 Will use detectPoseFromFrame in frame processor directly')
        
        // Mark as initialized - detection will happen via frame processor
        this.detector = {
          native: true,
          initialized: true,
          useFrameProcessor: true
        }
        return
      }
      
      // Native pose detection is available - mark as initialized
      // Actual detection happens in frame processor via detectPoseFromFrame
      this.detector = {
        native: true,
        initialized: true,
        useFrameProcessor: false // Can use detectPoseFromFrame directly
      }
      
      console.log('✅ Native pose detector initialized (MLKit via VisionCamera)')
    } catch (error) {
      // Don't fall back to web - that will fail on native
      console.warn('⚠️ Failed to check native pose detection availability:', error)
      console.log('📱 Will use detectPoseFromFrame in frame processor directly')
      
      // Mark as initialized anyway - detection happens via frame processor
      this.detector = {
        native: true,
        initialized: true,
        useFrameProcessor: true
      }
    }
  }

  /**
   * Detect pose from an image or video frame
   * 
   * @param imageData - Image source (HTMLImageElement, HTMLVideoElement, ImageData, etc.)
   * @param timestamp - Frame timestamp in milliseconds (for video)
   * @returns Detected poses with 33 keypoints each
   */
  async detectPose(
    imageData: HTMLImageElement | HTMLVideoElement | ImageData | HTMLCanvasElement,
    timestamp?: number
  ): Promise<PoseDetectionResult> {
    if (!this.isInitialized) {
      throw new Error('Pose detector not initialized. Call initialize() first.')
    }

    const startTime = performance.now()

    try {
      if (Platform.OS === 'web') {
        const result = await this.detectPoseWeb(imageData, timestamp)
        const processingTime = performance.now() - startTime
        return { ...result, processingTime }
      } else {
        const result = await this.detectPoseNative(imageData)
        const processingTime = performance.now() - startTime
        return { ...result, processingTime }
      }
    } catch (error) {
      console.error('❌ Pose detection failed:', error)
      return { poses: [], processingTime: performance.now() - startTime }
    }
  }

  /**
   * Detect pose on web platform
   */
  private async detectPoseWeb(
    imageData: any,
    timestamp?: number
  ): Promise<{ poses: PoseLandmarks[] }> {
    const timestampMs = timestamp || performance.now()
    const result = this.detector.detectForVideo(imageData, timestampMs)

    if (!result || !result.landmarks || result.landmarks.length === 0) {
      return { poses: [] }
    }

    const poses: PoseLandmarks[] = result.landmarks.map((landmarks: any[]) => ({
      landmarks: landmarks.map(kp => ({
        x: kp.x,
        y: kp.y,
        z: kp.z || 0,
        visibility: kp.visibility || 1.0,
      })),
      timestamp: timestampMs,
    }))

    return { poses }
  }

  /**
   * Detect pose on native platform (iOS/Android)
   * 
   * Uses vision-camera-pose-detector with VisionCamera frames
   */
  private async detectPoseNative(frame: any): Promise<{ poses: PoseLandmarks[] }> {
    try {
      // Import native pose detection
      const { detectPoseFromFrame } = await import('./nativePoseDetection')
      
      // Detect pose from VisionCamera frame
      const result = detectPoseFromFrame(frame)
      
      if (!result) {
        return { poses: [] }
      }
      
      return { poses: [result] }
    } catch (error) {
      console.error('❌ Native pose detection error:', error)
      return { poses: [] }
    }
  }

  /**
   * Release resources and cleanup
   */
  async dispose(): Promise<void> {
    if (this.detector && Platform.OS === 'web') {
      this.detector.close()
    }
    this.detector = null
    this.isInitialized = false
    console.log('🧹 Pose detector disposed')
  }

  /**
   * Check if detector is ready
   */
  isReady(): boolean {
    return this.isInitialized
  }
}

// Singleton instance
export const poseDetectionService = new PoseDetectionService()

export default PoseDetectionService
