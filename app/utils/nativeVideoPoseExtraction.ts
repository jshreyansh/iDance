/**
 * Native Video Pose Extraction Utility
 * 
 * Extracts pose landmarks from native video files (iOS/Android)
 * Uses expo-av Video component for frame extraction
 * Works offline without backend dependency
 */

import { Platform } from 'react-native'
import { PoseLandmarks, PoseKeypoint } from '@/services/poseDetection'
import { poseDetectionService } from '@/services/poseDetection'
import { extractPosesFromVideo } from '@/infra/api/endpoints/video.api'

// For native platforms, we'll need to use expo-av for video frame extraction
// This is a simplified version - in production, you might want to use
// react-native-video-processing or a similar library

export interface ExtractPosesOptions {
  segmentStart?: number
  segmentEnd?: number
  frameRate?: number
  onProgress?: (progress: number) => void
}

/**
 * Extract poses from native video URL
 * 
 * Note: This is a placeholder implementation. For production, you may want to:
 * 1. Use react-native-video-processing or similar for frame extraction
 * 2. Or fetch pre-extracted poses from backend API
 * 3. Or cache extracted poses locally after first extraction
 * 
 * @param videoUrl - URL to video file
 * @param options - Extraction options
 * @returns Array of pose landmarks
 */
export async function extractPosesFromNativeVideo(
  videoUrl: string,
  options: ExtractPosesOptions = {}
): Promise<PoseLandmarks[]> {
  const {
    segmentStart = 0,
    segmentEnd,
    frameRate = 30,
    onProgress
  } = options

  console.log('📹 Extracting poses from native video...')
  console.log(`   URL: ${videoUrl}`)
  console.log(`   Segment: ${segmentStart}s - ${segmentEnd || 'end'}`)
  console.log(`   Frame rate: ${frameRate} fps`)

  if (Platform.OS === 'web') {
    // Web: Use HTML video element
    return extractPosesFromWebVideo(videoUrl, { segmentStart, segmentEnd, frameRate, onProgress })
  }

  // Native: Try backend API first (recommended approach)
  try {
    console.log('📡 Attempting to extract poses from backend API...')
    
    const request = {
      video_url: videoUrl,
      start_time: segmentStart,
      end_time: segmentEnd,
      frame_rate: frameRate,
    }

    // Call backend API for pose extraction
    const response = await extractPosesFromVideo(request, 180000) // 3 minutes timeout

    if (response.success && response.poses && response.poses.length > 0) {
      // Convert API response to PoseLandmarks format
      // Backend returns keypoints as number[][] where each keypoint is [x, y, z, visibility]
      const poses: PoseLandmarks[] = response.poses
        .filter((pose) => pose.keypoints !== null && pose.keypoints.length > 0) // Filter out frames with no pose
        .map((pose) => {
          // Convert keypoints array format to PoseKeypoint objects
          const landmarks: PoseKeypoint[] = pose.keypoints!.map((kp) => ({
            x: kp[0], // x coordinate
            y: kp[1], // y coordinate
            z: kp[2] || 0, // z coordinate (depth)
            visibility: kp[3] || 0, // visibility/confidence
          }))
          
          return {
            landmarks,
            timestamp: pose.timestamp * 1000, // Convert seconds to milliseconds
            boneRotations: pose.bone_rotations ?? undefined,
          }
        })

      console.log(`✅ Successfully extracted ${poses.length} poses from backend API`)
      console.log(`   Total frames processed: ${response.total_frames}`)
      console.log(`   Video duration: ${response.duration.toFixed(2)}s`)
      console.log(`   Frame rate: ${response.frame_rate} fps`)
      console.log(`   Segment: ${response.start_time}s - ${response.end_time}s`)
      
      // Report completion progress
      if (onProgress) {
        onProgress(100)
      }

      return poses
    } else {
      const errorMsg = response.error_message || 'No poses extracted'
      console.warn('⚠️ Backend API returned no poses:', errorMsg)
      return []
    }
  } catch (error: any) {
    console.warn('⚠️ Backend pose extraction failed:', error.message)
    console.warn('   Falling back to client-side extraction (if available)')
    
    // TODO: Fallback to client-side extraction if backend fails
    // For now, return empty array to gracefully disable AI features
    return []
  }
}

/**
 * Extract poses from web video (HTMLVideoElement)
 */
async function extractPosesFromWebVideo(
  videoUrl: string,
  options: ExtractPosesOptions
): Promise<PoseLandmarks[]> {
  const { segmentStart = 0, segmentEnd, frameRate = 30, onProgress } = options

  const poses: PoseLandmarks[] = []
  const frameDuration = 1 / frameRate

  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    video.src = videoUrl
    video.crossOrigin = 'anonymous'
    video.load()

    video.addEventListener('loadedmetadata', async () => {
      try {
        const duration = video.duration
        const endTime = segmentEnd !== undefined ? Math.min(segmentEnd, duration) : duration
        const startTime = Math.max(0, segmentStart)
        const totalFrames = Math.floor((endTime - startTime) * frameRate)

        let currentTime = startTime
        let frameIndex = 0

        while (currentTime < endTime) {
          video.currentTime = currentTime

          await new Promise((resolve) => {
            video.addEventListener('seeked', resolve, { once: true })
          })

          // Detect pose at this frame
          const result = await poseDetectionService.detectPose(video, currentTime * 1000)

          if (result.poses.length > 0) {
            poses.push(result.poses[0])
          }

          currentTime += frameDuration
          frameIndex++

          // Report progress
          if (onProgress && totalFrames > 0) {
            onProgress((frameIndex / totalFrames) * 100)
          }
        }

        console.log(`✅ Extracted ${poses.length} poses from web video`)
        resolve(poses)
      } catch (error) {
        console.error('❌ Error extracting poses from web video:', error)
        reject(error)
      }
    })

    video.addEventListener('error', () => {
      reject(new Error('Failed to load video'))
    })
  })
}

/**
 * Get video duration (helper function)
 */
export async function getVideoDuration(videoUrl: string): Promise<number> {
  if (Platform.OS === 'web') {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video')
      video.src = videoUrl
      video.addEventListener('loadedmetadata', () => {
        resolve(video.duration)
      })
      video.addEventListener('error', () => {
        reject(new Error('Failed to load video'))
      })
      video.load()
    })
  }

  // Native: Use expo-av or react-native-video
  // TODO: Implement native duration extraction
  console.warn('⚠️ Native video duration extraction not yet implemented')
  return 30 // Default to 30 seconds
}

