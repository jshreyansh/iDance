/**
 * Native Camera Component with Pose Detection and Recording
 * 
 * Uses react-native-vision-camera for iOS/Android
 * Provides frame processor for real-time pose detection
 * Supports video recording with onRecordingFinished callback
 */

import React, { useCallback, useRef, forwardRef, useImperativeHandle } from 'react'
import { StyleSheet, View, Text } from 'react-native'
import { Camera, useCameraDevice, useFrameProcessor } from 'react-native-vision-camera'
import { runAtTargetFps } from 'react-native-vision-camera'
import { detectPoseFromFrame } from '../services/nativePoseDetection'

interface NativeCameraProps {
  isActive: boolean
  onPoseDetected?: (landmarks: any) => void
  targetFPS?: number
  onRecordingFinished?: (videoPath: string) => void
  onRecordingError?: (error: Error) => void
}

export interface NativeCameraRef {
  startRecording: () => Promise<void>
  stopRecording: () => Promise<void>
  isRecording: boolean
}

export const NativeCamera = forwardRef<NativeCameraRef, NativeCameraProps>(
  ({ isActive, onPoseDetected, targetFPS = 30, onRecordingFinished, onRecordingError }, ref) => {
    const device = useCameraDevice('front')
    const cameraRef = useRef<Camera>(null)
    const isRecordingRef = useRef(false)

    const frameProcessor = useFrameProcessor((frame) => {
      'worklet'
      
      // Throttle to target FPS
      runAtTargetFps(targetFPS, () => {
        try {
          // Detect pose from frame
          // Pass frame timestamp (in seconds) - detectPoseFromFrame will convert to milliseconds
          const frameTimestamp = frame.timestamp ? frame.timestamp * 1000 : undefined
          const pose = detectPoseFromFrame(frame, frameTimestamp)
          
          if (pose && onPoseDetected) {
            // Call the callback with detected pose
            onPoseDetected(pose)
          }
        } catch (error) {
          // Error handling - in worklet context, errors should be handled on JS side
          // This try-catch prevents the frame processor from crashing
        }
      })
    }, [onPoseDetected, targetFPS])

    // Expose methods to parent via ref
    useImperativeHandle(ref, () => ({
      startRecording: async () => {
        if (!cameraRef.current || isRecordingRef.current) {
          return
        }

        try {
          console.log('🎥 Starting native video recording...')
          isRecordingRef.current = true
          
          await cameraRef.current.startRecording({
            onRecordingFinished: (video) => {
              console.log('✅ Recording finished:', video.path)
              isRecordingRef.current = false
              onRecordingFinished?.(video.path)
            },
            onRecordingError: (error) => {
              console.error('❌ Recording error:', error)
              isRecordingRef.current = false
              onRecordingError?.(error)
            },
          })
        } catch (error) {
          console.error('❌ Failed to start recording:', error)
          isRecordingRef.current = false
          onRecordingError?.(error as Error)
        }
      },
      
      stopRecording: async () => {
        if (!cameraRef.current || !isRecordingRef.current) {
          return
        }

        try {
          console.log('⏹️ Stopping native video recording...')
          await cameraRef.current.stopRecording()
        } catch (error) {
          console.error('❌ Failed to stop recording:', error)
          throw error
        }
      },
      
      get isRecording() {
        return isRecordingRef.current
      },
    }), [onRecordingFinished, onRecordingError])

    if (!device) {
      return (
        <View style={styles.container}>
          <Text style={styles.errorText}>Camera not available</Text>
        </View>
      )
    }

    return (
      <View style={styles.container}>
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={isActive}
          frameProcessor={frameProcessor}
          fps={targetFPS}
          video={true}
          audio={true}
        />
      </View>
    )
  }
)

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  errorText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 20,
  },
})
