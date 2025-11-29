/**
 * Native Pose Detection using VisionCamera + MLKit
 * 
 * This service wraps the vision-camera-pose-detector plugin
 * and provides a compatible interface with the web MediaPipe implementation
 */

import { Platform } from 'react-native'
import type { Frame } from 'react-native-vision-camera'
import { VisionCameraProxy } from 'react-native-vision-camera'
import { PoseKeypoint, PoseLandmarks } from './poseDetection'

// CRITICAL: Importing VisionCameraProxy triggers installFrameProcessorBindings()
// This should inject global.VisionCameraProxy into worklet contexts
// We need to ensure this module is loaded before any worklets try to access it

let poseDetectorPlugin: any = null
let poseDetectorPluginInitialized: boolean = false

// Store platform for use in worklet context (can't use Platform.OS directly in worklets)
const IS_ANDROID = Platform.OS === 'android'
const IS_IOS = Platform.OS === 'ios'

if (Platform.OS !== 'web') {
  // Initialize plugin using Vision Camera v4 API (in JS context)
  // NOTE: This initialization happens in JS context, but the plugin object
  // may not be accessible in worklet context due to context isolation
  // The worklet will need to re-initialize using global.VisionCameraProxy
  try {
    // CRITICAL: Access VisionCameraProxy to trigger frame processor bindings installation
    // This should inject global.VisionCameraProxy into worklet contexts
    if (VisionCameraProxy) {
      console.log('✅ VisionCameraProxy module loaded')
      
      // Initialize the plugin using Vision Camera v4 API
      // The plugin is registered as "detectPose" on the native side (see patch file)
      poseDetectorPlugin = VisionCameraProxy.initFrameProcessorPlugin('detectPose', {})
      
      if (poseDetectorPlugin) {
        // Store plugin in JS context global (may not be accessible in worklet)
        // @ts-ignore - global variable for worklet access
        global._poseDetectorPlugin = poseDetectorPlugin
        poseDetectorPluginInitialized = true
        console.log('✅ vision-camera-pose-detector initialized with Vision Camera v4 API')
        console.log('   Plugin initialized in JS context')
        console.log('   NOTE: Worklet will re-initialize using global.VisionCameraProxy')
      } else {
        console.warn('⚠️ vision-camera-pose-detector plugin initialization returned null')
        console.warn('   This usually means the native plugin is not registered correctly')
        console.warn('   Make sure pod install completed successfully and app was rebuilt')
      }
    } else {
      console.error('❌ VisionCameraProxy is null/undefined')
      console.error('   Frame processor bindings may not be installed')
    }
  } catch (error: any) {
    console.error('❌ vision-camera-pose-detector initialization error:', error?.message || error)
    console.error('   Error details:', error)
    console.error('   This may indicate frame processor bindings are not installed')
    console.error('   Make sure react-native-worklets-core is installed and app was rebuilt')
  }
}

/**
 * Convert MLKit landmarks to MediaPipe-compatible format
 * MLKit provides 33 landmarks matching MediaPipe's PoseLandmark model
 * 
 * CRITICAL: This function is called from worklet context, so it must be a worklet
 * 
 * @param mlkitLandmarks - MLKit pose detection result
 * @param frameWidth - Frame width in pixels (for normalization, default 640)
 * @param frameHeight - Frame height in pixels (for normalization, default 480)
 * @param isFrameLandscape - Whether frame is landscape (width > height), affects coordinate mapping
 */
function convertMLKitToMediaPipe(mlkitLandmarks: any, frameWidth: number = 640, frameHeight: number = 480, isFrameLandscape: boolean = false): PoseKeypoint[] {
  'worklet' // Mark as worklet so it can be called from detectPoseFromFrame worklet
  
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

    // MLKit returns coordinates in pixels (0 to frameWidth/Height)
    // Normalize to 0-1 range for consistent scoring with backend poses
    let x = landmark.x || 0
    let y = landmark.y || 0
    
    // Check if coordinates are already normalized (0-1) or in pixels
    // If x > 1 or y > 1, assume pixel coordinates and normalize
    let normalizedX = (x > 1 && frameWidth > 0) ? x / frameWidth : x
    let normalizedY = (y > 1 && frameHeight > 0) ? y / frameHeight : y
    
    // CRITICAL: If frame is landscape (width > height), MLKit coordinates are rotated 90°
    // For portrait display, we need to swap and flip coordinates:
    // - MLKit x (horizontal in landscape) → Display y (vertical in portrait)
    // - MLKit y (vertical in landscape) → Display x (horizontal in portrait, flipped)
    // 
    // Android and iOS handle camera orientation differently:
    // - iOS: Counter-clockwise rotation (x → y, y → 1-x)
    // - Android: Clockwise rotation (x → 1-y, y → x) OR different mapping
    if (isFrameLandscape) {
      // Use module-level constant (captured in closure) instead of Platform.OS in worklet
      if (IS_ANDROID) {
        // Android: Rotate clockwise 90° and adjust positioning
        // MLKit x (horizontal) → Display y (vertical, flipped)
        // MLKit y (vertical) → Display x (horizontal)
        const tempX = normalizedX
        normalizedX = normalizedY           // MLKit y becomes display x
        normalizedY = 1 - tempX            // MLKit x becomes display y (flipped)
      } else {
        // iOS: Rotate counter-clockwise 90°
        // MLKit x (horizontal) → Display y (vertical)
        // MLKit y (vertical) → Display x (horizontal, flipped)
        const tempX = normalizedX
        normalizedX = 1 - normalizedY  // Flip horizontally
        normalizedY = tempX           // Use original x as y
      }
    }

    return {
      x: normalizedX,
      y: normalizedY,
      z: 0, // MLKit doesn't provide z-coordinate, default to 0
      visibility: landmark.confidence || 0, // Use confidence as visibility
    }
  })
}

/**
 * Detect pose from a VisionCamera frame (iOS/Android)
 * 
 * @param frame - Frame from VisionCamera
 * @param timestamp - Optional timestamp (use frame.timestamp in worklets, Date.now() in JS)
 * @returns Detected pose with 33 keypoints
 * 
 * NOTE: This function is called from worklet context, so it must be worklet-compatible.
 * Don't use Date.now() or console.log directly - pass timestamp as parameter.
 */
// CRITICAL: This function must be defined outside detectPoseFromFrame
// and must reference the plugin from a closure or module-level variable
// to work properly in worklet context
let _detectPosePlugin: any = null

// Initialize plugin reference that can be used in worklet
if (Platform.OS !== 'web') {
  try {
    // Try to get plugin reference from library (uses v3 API, won't work but worth trying)
    const visionCameraPoseDetector = require('vision-camera-pose-detector')
    if (visionCameraPoseDetector.detectPose) {
      // Library function is a worklet that uses _detectPose internally
      // We can't use it directly, but we know the pattern
      console.log('📦 vision-camera-pose-detector library detected')
    }
  } catch (error) {
    // Library not available
  }
  
  // Initialize using v4 API
  if (VisionCameraProxy && poseDetectorPlugin) {
    _detectPosePlugin = poseDetectorPlugin
    console.log('✅ Plugin reference stored for worklet access')
  }
}

export function detectPoseFromFrame(frame: Frame, timestamp?: number): PoseLandmarks | null {
  'worklet' // Mark as worklet so it can be called from frame processor
  
  // CRITICAL: Try multiple ways to access the plugin in worklet context
  // @ts-ignore - accessing global variable in worklet
  let plugin = global._poseDetectorPlugin
  
  // Try accessing plugin from closure/module-level variable (might work if Babel transforms correctly)
  if (!plugin && _detectPosePlugin) {
    plugin = _detectPosePlugin
  }
  
  // Try using library's _detectPose if available in global
    // @ts-ignore
    if (!plugin && global._detectPose) {
      // @ts-ignore
      const mlkitResult = global._detectPose.call(frame)
      if (mlkitResult) {
        const frameWidth = frame.width || 640
        const frameHeight = frame.height || 480
        const isFrameLandscape = frameWidth > frameHeight
        const landmarks = convertMLKitToMediaPipe(mlkitResult, frameWidth, frameHeight, isFrameLandscape)
        if (landmarks.length > 0) {
          const poseTimestamp = timestamp || (frame.timestamp ? frame.timestamp * 1000 : null)
          if (poseTimestamp) {
            return {
              landmarks,
              timestamp: poseTimestamp,
            }
          }
        }
      }
      return null
    }
  
  if (!plugin) {
    // Try to initialize using VisionCameraProxy in worklet context
    // @ts-ignore - VisionCameraProxy should be available in worklet context as global
    let VisionCameraProxy: any
    
    try {
      // Try multiple access patterns for VisionCameraProxy
      // @ts-ignore
      VisionCameraProxy = global.VisionCameraProxy
      
      // If not found, try alternative patterns
      // @ts-ignore
      if (!VisionCameraProxy && typeof global !== 'undefined') {
        // @ts-ignore
        VisionCameraProxy = (global as any).VisionCameraProxy
      }
      
      if (VisionCameraProxy && typeof VisionCameraProxy.initFrameProcessorPlugin === 'function') {
        // Initialize plugin in worklet context
        plugin = VisionCameraProxy.initFrameProcessorPlugin('detectPose', {})
        
        if (plugin) {
          // @ts-ignore - cache in global for reuse
          global._poseDetectorPlugin = plugin
          
          // Log success (only first time)
          // @ts-ignore
          if (typeof __logPoseInit === 'function') {
            // @ts-ignore
            if (!global._poseDetectorInitLogged) {
              // @ts-ignore
              global._poseDetectorInitLogged = true
              // @ts-ignore
              __logPoseInit('success')
            }
          }
        } else {
          // Plugin initialization returned null
          // @ts-ignore
          if (typeof __logPoseInit === 'function') {
            // @ts-ignore
            if (!global._poseDetectorInitLogged) {
              // @ts-ignore
              global._poseDetectorInitLogged = true
              // @ts-ignore
              __logPoseInit('null')
            }
          }
        }
      } else {
        // VisionCameraProxy not available - try using getFrameProcessorPlugin (v3 API fallback)
        // @ts-ignore
        if (VisionCameraProxy && typeof VisionCameraProxy.getFrameProcessorPlugin === 'function') {
          // @ts-ignore
          plugin = VisionCameraProxy.getFrameProcessorPlugin('detectPose')
          
          if (plugin) {
            // @ts-ignore
            global._poseDetectorPlugin = plugin
            // @ts-ignore
            if (typeof __logPoseInit === 'function') {
              // @ts-ignore
              if (!global._poseDetectorInitLogged) {
                // @ts-ignore
                global._poseDetectorInitLogged = true
                // @ts-ignore
                __logPoseInit('success-v3-api')
              }
            }
          }
        } else {
          // VisionCameraProxy not available or missing method
          // @ts-ignore
          if (typeof __logPoseInit === 'function') {
            // @ts-ignore
            if (!global._poseDetectorInitLogged) {
              // @ts-ignore
              global._poseDetectorInitLogged = true
              // @ts-ignore
              const hasProxy = VisionCameraProxy ? 'yes' : 'no'
              // @ts-ignore
              const hasInitMethod = VisionCameraProxy && typeof VisionCameraProxy.initFrameProcessorPlugin === 'function' ? 'yes' : 'no'
              // @ts-ignore
              const hasGetMethod = VisionCameraProxy && typeof VisionCameraProxy.getFrameProcessorPlugin === 'function' ? 'yes' : 'no'
              // @ts-ignore
              __logPoseInit(`no-proxy (proxy: ${hasProxy}, initMethod: ${hasInitMethod}, getMethod: ${hasGetMethod})`)
            }
          }
        }
      }
    } catch (error) {
      // Error accessing VisionCameraProxy
      // @ts-ignore
      if (typeof __logPoseError === 'function') {
        // @ts-ignore
        if (!global._poseDetectorInitErrorLogged) {
          // @ts-ignore
          global._poseDetectorInitErrorLogged = true
          // @ts-ignore
          __logPoseError(`VisionCameraProxy access error: ${String(error)}`)
        }
      }
    }
  }
  
  if (!plugin) {
    // Plugin not available - return null silently
    return null
  }

  try {
    // Call the plugin directly using Vision Camera v4 API
    // @ts-ignore - plugin.call is not typed but is the correct v4 API
    // First verify plugin has call method
    if (!plugin.call || typeof plugin.call !== 'function') {
      // @ts-ignore
      if (typeof __logPoseError === 'function') {
        // @ts-ignore
        if (!global._poseDetectorCallErrorLogged) {
          // @ts-ignore
          global._poseDetectorCallErrorLogged = true
          // @ts-ignore
          __logPoseError('Plugin does not have call method')
        }
      }
      return null
    }
    
    const mlkitResult = plugin.call(frame)
    
    if (!mlkitResult) {
      return null
    }

    // Convert MLKit format to MediaPipe-compatible format
    // CRITICAL: MLKit returns coordinates in pixels, but we need normalized (0-1) for scoring
    // Normalize by frame dimensions
    // NOTE: MLKit coordinates are in frame space (typically landscape for front camera)
    // but we display in portrait, so we may need to swap x/y
    const frameWidth = frame.width || 640 // Default fallback
    const frameHeight = frame.height || 480 // Default fallback
    
    // Check if frame is landscape (width > height) - typical for front camera
    // In this case, MLKit x maps to screen y, and MLKit y maps to screen x (rotated 90°)
    const isFrameLandscape = frameWidth > frameHeight
    
    const landmarks = convertMLKitToMediaPipe(mlkitResult, frameWidth, frameHeight, isFrameLandscape)

    if (landmarks.length === 0) {
      return null
    }

    // Use provided timestamp or frame timestamp (already in milliseconds)
    // If neither available, return null (shouldn't happen)
    const poseTimestamp = timestamp || (frame.timestamp ? frame.timestamp * 1000 : null)
    
    if (!poseTimestamp) {
      return null
    }

    return {
      landmarks,
      timestamp: poseTimestamp,
    }
  } catch (error) {
    // Log error via JS callback if available
    // @ts-ignore
    if (typeof __logPoseError === 'function') {
      // @ts-ignore
      __logPoseError(String(error))
    }
    // Return null silently - errors should be handled on JS side
    return null
  }
}

/**
 * Check if native pose detection is available
 * Note: This checks if we can potentially use the plugin (it will be initialized in worklet)
 */
export function isNativePoseDetectionAvailable(): boolean {
  return Platform.OS !== 'web' && poseDetectorPluginInitialized
}

export default {
  detectPoseFromFrame,
  isNativePoseDetectionAvailable,
}
