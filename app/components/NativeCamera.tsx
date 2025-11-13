/**
 * Native Camera Component with Pose Detection
 * 
 * Uses react-native-vision-camera for iOS/Android
 * Provides frame processor for real-time pose detection
 */

import React, { useCallback, useRef } from 'react'
import { StyleSheet, View, Text } from 'react-native'
import { Camera, useCameraDevice, useFrameProcessor } from 'react-native-vision-camera'
import { runAtTargetFps } from 'react-native-vision-camera'
import { detectPoseFromFrame } from '../services/nativePoseDetection'

interface NativeCameraProps {
  isActive: boolean
  onPoseDetected?: (landmarks: any) => void
  targetFPS?: number
}

export function NativeCamera({ isActive, onPoseDetected, targetFPS = 30 }: NativeCameraProps) {
  const device = useCameraDevice('front')
  const lastProcessedTime = useRef(0)

  const frameProcessor = useFrameProcessor((frame) => {
    'worklet'
    
    // Throttle to target FPS
    runAtTargetFps(targetFPS, () => {
      try {
        // Detect pose from frame
        const pose = detectPoseFromFrame(frame)
        
        if (pose && onPoseDetected) {
          // Call the callback with detected pose
          onPoseDetected(pose)
        }
      } catch (error) {
        console.error('Frame processing error:', error)
      }
    })
  }, [onPoseDetected, targetFPS])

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
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={isActive}
        frameProcessor={frameProcessor}
        fps={targetFPS}
      />
    </View>
  )
}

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
