/**
 * Native Pose Detection using VisionCamera + MLKit
 * 
 * This service wraps the vision-camera-pose-detector plugin
 * and provides a compatible interface with the web MediaPipe implementation
 */

import { Platform } from 'react-native'
import type { Frame } from 'react-native-vision-camera'
import { PoseKeypoint, PoseLandmarks } from './poseDetection'

// Import the native pose detector
let detectPoseNative: ((frame: Frame) => any) | null = null

if (Platform.OS !== 'web') {
  try {
    const { detectPose } = require('vision-camera-pose-detector')
    detectPoseNative = detectPose
  } catch (error) {
    console.warn('⚠️ vision-camera-pose-detector not available:', error)
  }
}

/**
 * Convert MLKit landmarks to MediaPipe-compatible format
 * MLKit provides 33 landmarks matching MediaPipe's PoseLandmark model
 */
function convertMLKitToMediaPipe(mlkitLandmarks: any): PoseKeypoint[] {
  if (!mlkitLandmarks) {
    return []
  }

  // MLKit landmarks match MediaPipe order
  const landmarkKeys = [
    'nose',                    // 0
    'leftEyeInner',           // 1
    'leftEye',                // 2
    'leftEyeOuter',           // 3
    'rightEyeInner',          // 4
    'rightEye',               // 5
    'rightEyeOuter',          // 6
    'leftEar',                // 7
    'rightEar',               // 8
    'mouthLeft',              // 9
    'mouthRight',             // 10
    'leftShoulder',           // 11
    'rightShoulder',          // 12
    'leftElbow',              // 13
    'rightElbow',             // 14
    'leftWrist',              // 15
    'rightWrist',             // 16
    'leftPinkyFinger',        // 17
    'rightPinkyFinger',       // 18
    'leftIndexFinger',        // 19
    'rightIndexFinger',       // 20
    'leftThumb',              // 21
    'rightThumb',             // 22
    'leftHip',                // 23
    'rightHip',               // 24
    'leftKnee',               // 25
    'rightKnee',              // 26
    'leftAnkle',              // 27
    'rightAnkle',             // 28
    'leftHeel',               // 29
    'rightHeel',              // 30
    'leftFootIndex',          // 31
    'rightFootIndex',         // 32
  ]

  return landmarkKeys.map((key) => {
    const landmark = mlkitLandmarks[key]
    if (!landmark) {
      return { x: 0, y: 0, z: 0, visibility: 0 }
    }

    return {
      x: landmark.x || 0,
      y: landmark.y || 0,
      z: 0, // MLKit doesn't provide z-coordinate, default to 0
      visibility: landmark.confidence || 0, // Use confidence as visibility
    }
  })
}

/**
 * Detect pose from a VisionCamera frame (iOS/Android)
 * 
 * @param frame - Frame from VisionCamera
 * @returns Detected pose with 33 keypoints
 */
export function detectPoseFromFrame(frame: Frame): PoseLandmarks | null {
  if (!detectPoseNative) {
    console.warn('⚠️ Native pose detection not available')
    return null
  }

  try {
    const mlkitResult = detectPoseNative(frame)
    
    if (!mlkitResult) {
      return null
    }

    // Convert MLKit format to MediaPipe-compatible format
    const landmarks = convertMLKitToMediaPipe(mlkitResult)

    return {
      landmarks,
      timestamp: Date.now(),
    }
  } catch (error) {
    console.error('❌ Native pose detection error:', error)
    return null
  }
}

/**
 * Check if native pose detection is available
 */
export function isNativePoseDetectionAvailable(): boolean {
  return Platform.OS !== 'web' && detectPoseNative !== null
}

export default {
  detectPoseFromFrame,
  isNativePoseDetectionAvailable,
}
