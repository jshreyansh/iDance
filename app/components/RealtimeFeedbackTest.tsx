/**
 * Real-Time Feedback Test Component
 * 
 * Simple UI to test the on-device pose detection and scoring
 * Use this to verify the ML pipeline works before full integration
 */

import React, { useState, useRef, useEffect } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native'
import { realtimeFeedbackService, FeedbackState } from '../services/realtimeFeedback'

export function RealtimeFeedbackTest() {
  const [isInitialized, setIsInitialized] = useState(false)
  const [isActive, setIsActive] = useState(false)
  const [feedback, setFeedback] = useState<FeedbackState>({
    isActive: false,
    currentScore: 0,
    rawScore: 0,
    frameCount: 0,
    avgProcessingTime: 0,
    confidence: 0,
  })
  const [error, setError] = useState<string>('')

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationFrameRef = useRef<number | undefined>(undefined)

  // Initialize service
  const handleInitialize = async () => {
    try {
      setError('')
      
      if (Platform.OS !== 'web') {
        setError('This test component only works on web. Use ChallengeRecordingScreen for native.')
        return
      }

      // Create a test video element
      const video = document.createElement('video')
      video.src = 'YOUR_REFERENCE_VIDEO_URL' // Replace with actual video URL
      video.crossOrigin = 'anonymous'
      video.load()

      await new Promise((resolve, reject) => {
        video.onloadeddata = resolve
        video.onerror = reject
      })

      await realtimeFeedbackService.initialize(video, {
        windowSize: 30,
        smoothingFactor: 0.3,
        minConfidence: 0.5,
        targetFPS: 30,
      })

      // Register callback
      realtimeFeedbackService.onFeedback((state) => {
        setFeedback(state)
      })

      setIsInitialized(true)
      console.log('✅ Real-time feedback initialized')
    } catch (err) {
      console.error('❌ Initialization error:', err)
      setError(err instanceof Error ? err.message : 'Failed to initialize')
    }
  }

  // Start webcam capture
  const handleStart = async () => {
    try {
      setError('')

      if (!isInitialized) {
        setError('Please initialize first')
        return
      }

      // Get webcam access
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: 640,
          height: 480,
          facingMode: 'user',
        },
      })

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }

      // Start feedback service
      realtimeFeedbackService.start()
      setIsActive(true)

      // Start processing frames
      processFrames()
    } catch (err) {
      console.error('❌ Start error:', err)
      setError(err instanceof Error ? err.message : 'Failed to start')
    }
  }

  // Stop feedback
  const handleStop = () => {
    realtimeFeedbackService.stop()
    setIsActive(false)

    // Stop webcam
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream
      stream.getTracks().forEach(track => track.stop())
      videoRef.current.srcObject = null
    }

    // Cancel animation frame
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current)
    }
  }

  // Process frames from webcam
  const processFrames = () => {
    const processFrame = async () => {
      if (!videoRef.current || !isActive) return

      const timestamp = Date.now()
      await realtimeFeedbackService.processFrame(videoRef.current, timestamp)

      // Continue processing
      if (isActive) {
        animationFrameRef.current = requestAnimationFrame(processFrame)
      }
    }

    processFrame()
  }

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      handleStop()
      realtimeFeedbackService.dispose()
    }
  }, [])

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Real-Time Feedback Test</Text>

      {/* Video preview */}
      {Platform.OS === 'web' && (
        <>
          {/* @ts-ignore */}
          <video
            ref={videoRef}
            style={styles.video}
            autoPlay
            playsInline
            muted
          />
          {/* @ts-ignore */}
          <canvas ref={canvasRef} style={styles.canvas} />
        </>
      )}

      {/* Controls */}
      <View style={styles.controls}>
        <TouchableOpacity
          style={[styles.button, isInitialized && styles.buttonDisabled]}
          onPress={handleInitialize}
          disabled={isInitialized}
        >
          <Text style={styles.buttonText}>
            {isInitialized ? '✅ Initialized' : 'Initialize'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, !isInitialized && styles.buttonDisabled]}
          onPress={isActive ? handleStop : handleStart}
          disabled={!isInitialized}
        >
          <Text style={styles.buttonText}>
            {isActive ? '⏹️ Stop' : '▶️ Start'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Feedback display */}
      {isActive && (
        <View style={styles.feedback}>
          <Text style={styles.scoreText}>
            Score: {feedback.currentScore.toFixed(1)}/100
          </Text>
          <Text style={styles.statText}>
            Raw Score: {feedback.rawScore.toFixed(1)}
          </Text>
          <Text style={styles.statText}>
            Frames: {feedback.frameCount}
          </Text>
          <Text style={styles.statText}>
            Avg Processing: {feedback.avgProcessingTime.toFixed(1)}ms
          </Text>
          <Text style={styles.statText}>
            Confidence: {(feedback.confidence * 100).toFixed(1)}%
          </Text>
        </View>
      )}

      {/* Error display */}
      {error && (
        <View style={styles.error}>
          <Text style={styles.errorText}>❌ {error}</Text>
        </View>
      )}

      {/* Instructions */}
      <View style={styles.instructions}>
        <Text style={styles.instructionText}>
          1. Click "Initialize" to load the reference dance
        </Text>
        <Text style={styles.instructionText}>
          2. Click "Start" to begin real-time feedback
        </Text>
        <Text style={styles.instructionText}>
          3. Your score will update as you dance!
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#000',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 20,
  },
  video: {
    width: 640,
    height: 480,
    backgroundColor: '#222',
    borderRadius: 10,
    marginBottom: 20,
  },
  canvas: {
    display: 'none',
  },
  controls: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  button: {
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  buttonDisabled: {
    backgroundColor: '#444',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  feedback: {
    backgroundColor: '#1a1a1a',
    padding: 20,
    borderRadius: 10,
    width: '100%',
    maxWidth: 400,
    marginBottom: 20,
  },
  scoreText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#00ff88',
    textAlign: 'center',
    marginBottom: 15,
  },
  statText: {
    fontSize: 14,
    color: '#aaa',
    marginBottom: 5,
  },
  error: {
    backgroundColor: '#ff3b30',
    padding: 15,
    borderRadius: 8,
    width: '100%',
    maxWidth: 400,
    marginBottom: 20,
  },
  errorText: {
    color: '#fff',
    fontSize: 14,
    textAlign: 'center',
  },
  instructions: {
    marginTop: 20,
  },
  instructionText: {
    color: '#888',
    fontSize: 14,
    marginBottom: 5,
  },
})
