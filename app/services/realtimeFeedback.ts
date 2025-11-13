/**
 * Real-Time Feedback Service
 * 
 * Orchestrates on-device pose detection and scoring for live dance feedback
 * Runs completely client-side with no backend dependency
 * Works on iOS, Android, and Web
 */

import { poseDetectionService, PoseLandmarks } from './poseDetection'
import { calculateRealtimeScore, ScoreSmoothing } from './dtwScoring'

export interface RealtimeFeedbackConfig {
  windowSize: number // Number of recent frames to compare (e.g., 30 = 1 second at 30fps)
  smoothingFactor: number // 0-1, higher = more responsive
  minConfidence: number // Minimum pose detection confidence (0-1)
  targetFPS: number // Target frame processing rate
}

export interface FeedbackState {
  isActive: boolean
  currentScore: number // 0-100
  rawScore: number // Unsmoothed score
  frameCount: number
  avgProcessingTime: number // Average time per frame in ms
  confidence: number // 0-1
}

const DEFAULT_CONFIG: RealtimeFeedbackConfig = {
  windowSize: 30, // 1 second at 30fps
  smoothingFactor: 0.3,
  minConfidence: 0.5,
  targetFPS: 30,
}

class RealtimeFeedbackService {
  private config: RealtimeFeedbackConfig = DEFAULT_CONFIG
  private isActive = false
  
  // Pose buffers
  private userPoseWindow: PoseLandmarks[] = []
  private referencePoseWindow: PoseLandmarks[] = []
  private referencePoses: PoseLandmarks[] | null = null
  private referenceFrameIndex = 0
  
  // Scoring
  private scoreSmoothing = new ScoreSmoothing(DEFAULT_CONFIG.smoothingFactor)
  private currentScore = 0
  private rawScore = 0
  
  // Performance tracking
  private frameCount = 0
  private totalProcessingTime = 0
  private lastFrameTime = 0
  private frameInterval = 1000 / DEFAULT_CONFIG.targetFPS
  
  // Callbacks
  private onScoreUpdate?: (score: number) => void
  private onFeedbackUpdate?: (feedback: FeedbackState) => void

  /**
   * Initialize the service with reference dance video
   * 
   * @param referenceVideoElement - Video element with reference dance
   * @param config - Optional custom configuration
   */
  async initialize(
    referenceVideoElement: HTMLVideoElement,
    config?: Partial<RealtimeFeedbackConfig>
  ): Promise<void> {
    console.log('🚀 Initializing real-time feedback service...')
    
    if (config) {
      this.config = { ...DEFAULT_CONFIG, ...config }
      this.scoreSmoothing = new ScoreSmoothing(this.config.smoothingFactor)
      this.frameInterval = 1000 / this.config.targetFPS
    }

    // Initialize pose detector
    await poseDetectionService.initialize()

    // Extract poses from reference video
    await this.loadReferencePoses(referenceVideoElement)

    console.log(`✅ Real-time feedback ready: ${this.referencePoses?.length || 0} reference poses loaded`)
  }

  /**
   * Load and extract poses from reference video
   */
  private async loadReferencePoses(videoElement: HTMLVideoElement): Promise<void> {
    console.log('📹 Extracting poses from reference video...')
    
    const poses: PoseLandmarks[] = []
    const frameRate = 30 // Extract at 30fps
    const frameDuration = 1 / frameRate
    
    // Ensure video is loaded
    if (videoElement.readyState < 2) {
      await new Promise((resolve) => {
        videoElement.addEventListener('loadeddata', resolve, { once: true })
      })
    }

    const duration = videoElement.duration
    let currentTime = 0

    while (currentTime < duration) {
      videoElement.currentTime = currentTime
      
      // Wait for seek to complete
      await new Promise((resolve) => {
        videoElement.addEventListener('seeked', resolve, { once: true })
      })

      // Detect pose at this frame
      const result = await poseDetectionService.detectPose(videoElement, currentTime * 1000)
      
      if (result.poses.length > 0) {
        poses.push(result.poses[0])
      }

      currentTime += frameDuration
    }

    this.referencePoses = poses
    console.log(`✅ Extracted ${poses.length} poses from reference video`)
  }

  /**
   * Start real-time feedback
   * Call this when user starts recording
   */
  start(): void {
    if (!this.referencePoses || this.referencePoses.length === 0) {
      throw new Error('Reference poses not loaded. Call initialize() first.')
    }

    console.log('▶️ Starting real-time feedback')
    this.isActive = true
    this.reset()
  }

  /**
   * Stop real-time feedback
   * Call this when user stops recording
   */
  stop(): void {
    console.log('⏹️ Stopping real-time feedback')
    this.isActive = false
  }

  /**
   * Reset internal state
   */
  private reset(): void {
    this.userPoseWindow = []
    this.referencePoseWindow = []
    this.referenceFrameIndex = 0
    this.scoreSmoothing.reset()
    this.currentScore = 0
    this.rawScore = 0
    this.frameCount = 0
    this.totalProcessingTime = 0
    this.lastFrameTime = Date.now()
  }

  /**
   * Process a single frame from user's camera
   * Call this from VisionCamera frame processor or canvas capture
   * 
   * @param frame - Video frame (HTMLImageElement, HTMLVideoElement, ImageData, VisionCamera Frame, or PoseLandmarks)
   * @param timestamp - Frame timestamp in milliseconds
   */
  async processFrame(frame: any, timestamp: number): Promise<void> {
    if (!this.isActive || !this.referencePoses) {
      return
    }

    // Throttle to target FPS
    const now = Date.now()
    if (now - this.lastFrameTime < this.frameInterval) {
      return
    }
    this.lastFrameTime = now

    const startTime = performance.now()

    let userPose: any

    // Check if frame is already processed pose data (from native frame processor)
    if (frame && frame.landmarks && Array.isArray(frame.landmarks)) {
      // Frame is already pose data from native detection
      userPose = frame
    } else {
      // Frame needs pose detection (web path)
      const result = await poseDetectionService.detectPose(frame, timestamp)
      
      if (result.poses.length === 0) {
        console.warn('⚠️ No pose detected in frame')
        return
      }

      userPose = result.poses[0]
    }

    // Check confidence threshold
    const avgConfidence = userPose.landmarks.reduce((sum: number, kp: any) => sum + kp.visibility, 0) / userPose.landmarks.length
    
    if (avgConfidence < this.config.minConfidence) {
      console.warn(`⚠️ Low confidence: ${(avgConfidence * 100).toFixed(1)}%`)
      return
    }

    // Add to user pose window (sliding window)
    this.userPoseWindow.push(userPose)
    if (this.userPoseWindow.length > this.config.windowSize) {
      this.userPoseWindow.shift()
    }

    // Sync reference poses (advance reference frame index)
    if (this.referenceFrameIndex < this.referencePoses.length) {
      const refPose = this.referencePoses[this.referenceFrameIndex]
      this.referencePoseWindow.push(refPose)
      if (this.referencePoseWindow.length > this.config.windowSize) {
        this.referencePoseWindow.shift()
      }
      this.referenceFrameIndex++
    } else {
      // Loop reference video if user recording is longer
      this.referenceFrameIndex = 0
    }

    // Calculate score if we have enough frames
    if (this.userPoseWindow.length >= 10 && this.referencePoseWindow.length >= 10) {
      this.rawScore = calculateRealtimeScore(this.userPoseWindow, this.referencePoseWindow)
      this.currentScore = this.scoreSmoothing.update(this.rawScore)
    }

    // Update performance metrics
    this.frameCount++
    const processingTime = performance.now() - startTime
    this.totalProcessingTime += processingTime

    // Emit callbacks
    if (this.onScoreUpdate) {
      this.onScoreUpdate(this.currentScore)
    }

    if (this.onFeedbackUpdate) {
      this.onFeedbackUpdate({
        isActive: this.isActive,
        currentScore: this.currentScore,
        rawScore: this.rawScore,
        frameCount: this.frameCount,
        avgProcessingTime: this.totalProcessingTime / this.frameCount,
        confidence: avgConfidence,
      })
    }

    // Log periodically
    if (this.frameCount % 30 === 0) {
      console.log(
        `📊 Score: ${this.currentScore.toFixed(1)}/100 | ` +
        `Frames: ${this.frameCount} | ` +
        `Avg processing: ${(this.totalProcessingTime / this.frameCount).toFixed(1)}ms | ` +
        `Confidence: ${(avgConfidence * 100).toFixed(1)}%`
      )
    }
  }

  /**
   * Get current feedback state
   */
  getCurrentState(): FeedbackState {
    return {
      isActive: this.isActive,
      currentScore: this.currentScore,
      rawScore: this.rawScore,
      frameCount: this.frameCount,
      avgProcessingTime: this.frameCount > 0 ? this.totalProcessingTime / this.frameCount : 0,
      confidence: 0, // Updated in processFrame
    }
  }

  /**
   * Register callback for score updates
   */
  onScore(callback: (score: number) => void): void {
    this.onScoreUpdate = callback
  }

  /**
   * Register callback for detailed feedback updates
   */
  onFeedback(callback: (feedback: FeedbackState) => void): void {
    this.onFeedbackUpdate = callback
  }

  /**
   * Cleanup and release resources
   */
  async dispose(): Promise<void> {
    console.log('🧹 Disposing real-time feedback service')
    this.stop()
    await poseDetectionService.dispose()
    this.referencePoses = null
    this.userPoseWindow = []
    this.referencePoseWindow = []
  }

  /**
   * Check if service is active
   */
  isRunning(): boolean {
    return this.isActive
  }

  /**
   * Get total frames processed
   */
  getFrameCount(): number {
    return this.frameCount
  }

  /**
   * Get current score
   */
  getScore(): number {
    return this.currentScore
  }
}

// Singleton instance
export const realtimeFeedbackService = new RealtimeFeedbackService()

export default RealtimeFeedbackService
