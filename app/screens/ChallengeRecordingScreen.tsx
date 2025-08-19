import React, { useState, useRef, useEffect } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Platform,
  Alert,
  useWindowDimensions,
  ActivityIndicator,
} from 'react-native'
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av'
import { Screen } from '@/components/Screen'
import { useAppTheme } from '@/theme/context'
import { useNavigation, useRoute } from '@react-navigation/native'
import { MaterialIcons } from '@expo/vector-icons'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import Slider from '@react-native-community/slider'
import { api } from '@/infra/api/api'
import * as tokenStorage from '@/infra/storage/tokenStorage'
import { ChallengeResultsScreen } from './ChallengeResultsScreen'

interface ChallengeRecordingScreenProps {
  navigation: any
  route: any
}

enum RecordingState {
  PREVIEW = 'preview',
  COUNTDOWN = 'countdown',
  RECORDING = 'recording',
  REVIEW = 'review',
  SUBMITTING = 'submitting'
}

interface VideoComparison {
  demoVideoUrl: string
  recordedVideoUrl: string
}

export const ChallengeRecordingScreen: React.FC<ChallengeRecordingScreenProps> = ({ navigation, route }) => {
  const { theme } = useAppTheme()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  
  // State management
  const [recordingState, setRecordingState] = useState<RecordingState>(RecordingState.PREVIEW)
  const [countdownNumber, setCountdownNumber] = useState<number>(5)
  const [isDemoPlaying, setIsDemoPlaying] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [recordedVideoUri, setRecordedVideoUri] = useState<string | null>(null)
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const [cameraAllowed, setCameraAllowed] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [recordingTime, setRecordingTime] = useState<number>(0)
  const [recordingTimer, setRecordingTimer] = useState<NodeJS.Timeout | null>(null)
  const [showComparisonModal, setShowComparisonModal] = useState(false)
  const [comparisonData, setComparisonData] = useState<VideoComparison | null>(null)
  const [isPlayingComparison, setIsPlayingComparison] = useState(false)
  const [comparisonCurrentTime, setComparisonCurrentTime] = useState(0)
  
  // Analysis states
  const [uploading, setUploading] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<any>(null)
  const [showResults, setShowResults] = useState(false)
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | null>(null)
  
  // Speed control states
  const [playbackRate, setPlaybackRate] = useState(1.0)
  const [showSpeedSlider, setShowSpeedSlider] = useState(false)

  // Refs
  const demoVideoRef = useRef<Video>(null)
  const cameraVideoRef = useRef<HTMLVideoElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const recordedChunksRef = useRef<Blob[]>([])
  const comparisonDemoVideoRef = useRef<Video>(null)
  const comparisonRecordedVideoRef = useRef<HTMLVideoElement>(null)
  
  // Get challenge data from route params
  const challengeData = route.params?.challenge || {
    _id: '1',
    title: 'Dance Challenge',
    description: 'Follow the dance moves in the demo video',
    demoVideoURL: 'https://example.com/demo-video.mp4'
  }

  // Camera setup for web
  useEffect(() => {
    if (Platform.OS === 'web') {
      navigator.mediaDevices.getUserMedia({ 
        video: { 
          aspectRatio: 9/16,
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: true 
      })
        .then(stream => {
          setCameraAllowed(true)
          setCameraStream(stream)
        })
        .catch((error) => {
          setCameraAllowed(false)
          setCameraStream(null)
          setCameraError('Camera permission denied or unavailable.')
          console.error('Camera error:', error)
        })
    }
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop())
      }
    }
  }, [])

  // Update camera video when stream changes
  useEffect(() => {
    if (cameraAllowed && cameraVideoRef.current && cameraStream) {
      cameraVideoRef.current.srcObject = cameraStream
      if (isRecording) {
        cameraVideoRef.current.play()
      }
    }
  }, [cameraAllowed, cameraStream, isRecording])

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (recordingTimer) {
        clearInterval(recordingTimer)
      }
    }
  }, [recordingTimer])

  // Cleanup camera stream when component unmounts or user navigates away
  useEffect(() => {
    return () => {
      console.log('🎥 Cleaning up camera stream...')
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => {
          track.stop()
          console.log('📹 Camera track stopped:', track.kind)
        })
        setCameraStream(null)
        setCameraAllowed(false)
      }
    }
  }, [])

  // Also cleanup camera when navigation changes (user goes back)
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e: any) => {
      console.log('🎥 Navigation beforeRemove - cleaning up camera...')
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => {
          track.stop()
          console.log('📹 Camera track stopped on navigation:', track.kind)
        })
        setCameraStream(null)
        setCameraAllowed(false)
      }
    })

    return unsubscribe
  }, [navigation, cameraStream])

  // Handle browser tab focus/blur for camera cleanup
  useEffect(() => {
    if (Platform.OS === 'web') {
      const handleVisibilityChange = () => {
        if (document.hidden && cameraStream) {
          console.log('🎥 Tab hidden - pausing camera...')
          // Pause camera when tab is hidden
          if (cameraVideoRef.current) {
            cameraVideoRef.current.pause()
          }
        } else if (!document.hidden && cameraStream && !isRecording) {
          console.log('🎥 Tab visible - resuming camera...')
          // Resume camera when tab is visible (only if not recording)
          if (cameraVideoRef.current) {
            cameraVideoRef.current.play()
          }
        }
      }

      document.addEventListener('visibilitychange', handleVisibilityChange)
      
      return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange)
      }
    }
  }, [cameraStream, isRecording])

  // Update web video playback rate when it changes (only for demo video)
  useEffect(() => {
    if (Platform.OS === 'web' && comparisonRecordedVideoRef.current) {
      // Keep recorded video at normal speed (1.0x)
      comparisonRecordedVideoRef.current.playbackRate = 1.0
    }
  }, [playbackRate])

  // Countdown function
  const startCountdown = async () => {
    setRecordingState(RecordingState.COUNTDOWN)
    
    for (let i = 5; i >= 1; i--) {
      setCountdownNumber(i)
      // Play countdown audio (you can add actual audio files)
        await new Promise(resolve => setTimeout(resolve, 1000))
      }
      
    // Start recording and demo video
    startRecording()
  }
      
      // Start recording
  const startRecording = () => {
    if (!cameraStream) {
      Alert.alert('Error', 'Camera not available')
      return
    }

    setRecordingState(RecordingState.RECORDING)
    setIsRecording(true)
    recordedChunksRef.current = []
    setRecordingTime(0)

    // Start demo video
    demoVideoRef.current?.playAsync()
    setIsDemoPlaying(true)

    // Start recording timer
    const timer = setInterval(() => {
      setRecordingTime(prev => prev + 1)
    }, 1000)
    setRecordingTimer(timer)

    // Start recording
    const mediaRecorder = new MediaRecorder(cameraStream, {
      mimeType: 'video/webm;codecs=vp9'
    })
    
    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        recordedChunksRef.current.push(event.data)
      }
    }

    mediaRecorder.onstop = () => {
      const recordedBlob = new Blob(recordedChunksRef.current, { type: 'video/webm' })
      const videoUrl = URL.createObjectURL(recordedBlob)
      setRecordedVideoUri(videoUrl)
      setIsRecording(false)
      setIsDemoPlaying(false)
      
      // Clear timer
      if (recordingTimer) {
        clearInterval(recordingTimer)
        setRecordingTimer(null)
      }
      setRecordingTime(0)
      
      // Show comparison modal
      setComparisonData({
        demoVideoUrl: challengeData.demoVideoURL,
        recordedVideoUrl: videoUrl
      })
      setShowComparisonModal(true)
    }

    mediaRecorderRef.current = mediaRecorder
    mediaRecorder.start()
  }

  // Stop recording manually
  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
    }
    
    // Clear timer
    if (recordingTimer) {
      clearInterval(recordingTimer)
      setRecordingTimer(null)
    }
    setRecordingTime(0)
  }

  // Format time for display
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Speed control functions
  const handleSpeedChange = () => {
    setShowSpeedSlider(!showSpeedSlider)
  }

  const handleSpeedSliderChange = async (value: number) => {
    setPlaybackRate(value)
    // Apply the speed change to the demo video
    if (demoVideoRef.current) {
      try {
        await demoVideoRef.current.setRateAsync(value, true)
      } catch (error) {
        console.error('Failed to set video rate:', error)
      }
    }
  }

  // Synchronized playback controls for comparison modal
  const handleSyncPlay = async () => {
    try {
      setIsPlayingComparison(true)
      
      // Play demo video
      if (comparisonDemoVideoRef.current) {
        await comparisonDemoVideoRef.current.setRateAsync(playbackRate, true)
        await comparisonDemoVideoRef.current.playAsync()
      }
      
      // Play recorded video (web) - always at normal speed
      if (Platform.OS === 'web' && comparisonRecordedVideoRef.current) {
        comparisonRecordedVideoRef.current.playbackRate = 1.0
        comparisonRecordedVideoRef.current.play()
      }
    } catch (error) {
      console.error('Error playing videos:', error)
    }
  }

  const handleSyncPause = async () => {
    try {
      setIsPlayingComparison(false)
      
      // Pause demo video
      if (comparisonDemoVideoRef.current) {
        await comparisonDemoVideoRef.current.pauseAsync()
      }
      
      // Pause recorded video (web)
      if (Platform.OS === 'web' && comparisonRecordedVideoRef.current) {
        comparisonRecordedVideoRef.current.pause()
      }
    } catch (error) {
      console.error('Error pausing videos:', error)
    }
  }

  const handleSyncSeek = async (timeSeconds: number) => {
    try {
      const timeMillis = timeSeconds * 1000
      
      // Seek demo video
      if (comparisonDemoVideoRef.current) {
        await comparisonDemoVideoRef.current.setPositionAsync(timeMillis)
        await comparisonDemoVideoRef.current.setRateAsync(playbackRate, true)
      }
      
      // Seek recorded video (web) - always at normal speed
      if (Platform.OS === 'web' && comparisonRecordedVideoRef.current) {
        comparisonRecordedVideoRef.current.currentTime = timeSeconds
        comparisonRecordedVideoRef.current.playbackRate = 1.0
      }
      
      setComparisonCurrentTime(timeSeconds)
    } catch (error) {
      console.error('Error seeking videos:', error)
    }
  }

  const handleSyncToggle = () => {
    if (isPlayingComparison) {
      handleSyncPause()
    } else {
      handleSyncPlay()
    }
  }

  // Helper function to cleanup camera
  const cleanupCamera = () => {
    console.log('🎥 Manually cleaning up camera stream...')
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => {
        track.stop()
        console.log('📹 Camera track stopped manually:', track.kind)
      })
      setCameraStream(null)
      setCameraAllowed(false)
      setCameraError(null)
    }
  }

  // Step 1: Get upload URL
  const getUploadUrl = async () => {
    try {
      const token = await tokenStorage.getToken()
      if (!token) {
        throw new Error('No authentication token found')
      }

      const fileSizeMB = 10 // Approximate size for recorded video
      const fileExtension = 'webm'
      
      const response = await api.post('/api/s3/upload/challenge-video', {
        challenge_id: challengeData._id,
        file_extension: fileExtension,
        content_type: 'video/webm',
        file_size_mb: fileSizeMB
      }, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.status === 200 && response.data) {
        return response.data
      } else {
        throw new Error(response.data?.message || 'Failed to get upload URL')
      }
    } catch (error) {
      console.error('Get upload URL error:', error)
      throw error
    }
  }

  // Step 2: Upload video to S3
  const uploadVideoToS3 = async (uploadUrl: string, videoBlob: Blob) => {
    try {
      const uploadResponse = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'video/webm',
        },
        body: videoBlob
      })

      if (!uploadResponse.ok) {
        throw new Error(`Upload failed: ${uploadResponse.status}`)
      }

      return true
    } catch (error) {
      console.error('Upload to S3 error:', error)
      throw error
    }
  }

  // Step 3: Submit challenge for analysis
  const submitChallengeForAnalysis = async (fileUrl: string) => {
    try {
      const token = await tokenStorage.getToken()
      if (!token) {
        throw new Error('No authentication token found')
      }

      console.log('Submitting recorded challenge for analysis...')
      const response = await api.post(`/api/challenges/${challengeData._id}/submit-unified`, {
        video_file: fileUrl,
        metadata: {
          caption: "My recorded dance challenge attempt!",
          tags: ["freestyle", "challenge", "dance", "recorded"],
          location: "Unknown",
          isPublic: false,
          sharedToFeed: false,
          highlightText: "Check out my recorded moves!"
        }
      }, {
        headers: {
          'Authorization': `Bearer ${token}`
        },
        timeout: 300000, // 5 minutes timeout for analysis
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      })

      if (response.status === 200 && response.data) {
        return response.data
      } else {
        throw new Error(response.data?.message || 'Failed to submit challenge')
      }
    } catch (error: any) {
      console.error('Submit challenge error:', error)
      
      // Handle 400 response - already submitted
      if (error.response?.status === 400) {
        throw new Error('Already submitted the entry')
      }
      
      // Handle specific timeout errors
      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        throw new Error('Analysis is taking longer than expected. Please check back later.')
      }
      
      // Handle network errors
      if (error.message?.includes('Network Error') || error.code === 'NETWORK_ERROR') {
        throw new Error('Network connection lost. Please check your internet and try again.')
      }
      
      throw error
    }
  }

  // Handle demo video end
  const handleDemoVideoEnd = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
    }
  }

  // Retake recording
  const handleRetake = () => {
    // Reset comparison state
    setShowComparisonModal(false)
    setComparisonData(null)
    setIsPlayingComparison(false)
    setComparisonCurrentTime(0)
    
    // Reset recording state
    setRecordedVideoUri(null)
    recordedChunksRef.current = []
    setIsDemoPlaying(false)
    setIsRecording(false)
    setRecordingState(RecordingState.PREVIEW)
  }

  // Submit recording
  const handleSubmit = async () => {
    if (!recordedVideoUri) {
      Alert.alert('Error', 'No recorded video to submit')
      return
    }

    setRecordingState(RecordingState.SUBMITTING)
    setShowComparisonModal(false)
    setUploading(true)
    setAnalyzing(false)
    setAnalysisResult(null)
    
    try {
      // Convert blob to file for upload
      const response = await fetch(recordedVideoUri)
      const blob = await response.blob()

      // Step 1: Get upload URL
      console.log('Step 1: Getting upload URL...')
      const uploadData = await getUploadUrl()
      console.log('Upload URL received:', uploadData.upload_url)

      // Step 2: Upload video to S3
      console.log('Step 2: Uploading recorded video to S3...')
      await uploadVideoToS3(uploadData.upload_url, blob)
      console.log('Recorded video uploaded successfully')
      
      // Store the uploaded video URL for display in results
      setUploadedVideoUrl(uploadData.file_url)

      setUploading(false)
      setAnalyzing(true)

      // Step 3: Submit for analysis (this can take several minutes)
      console.log('Step 3: Submitting recorded video for analysis...')
      console.log('⚠️ Analysis may take 2-5 minutes. Please wait...')
      
      const analysisData = await submitChallengeForAnalysis(uploadData.file_url)
      console.log('Analysis completed:', analysisData)

      // Format the analysis result for display
      const formattedResult = {
        score: analysisData.analysis.score,
        accuracy: analysisData.analysis.breakdown.balance + analysisData.analysis.breakdown.rhythm,
        rhythm: analysisData.analysis.breakdown.rhythm,
        technique: analysisData.analysis.breakdown.smoothness,
        creativity: analysisData.analysis.breakdown.creativity,
        feedback: analysisData.analysis.feedback.split('. ').filter((item: string) => item.trim()),
        badges: ['Challenge Completed', 'Analysis Done', 'Score Achieved'],
        totalTime: recordingTime,
        caloriesBurned: Math.floor(Math.random() * 200) + 50,
        breakdown: analysisData.analysis.breakdown,
        confidence: analysisData.analysis.confidence,
        submissionId: analysisData._id
      }
      
      setAnalysisResult(formattedResult)
      setAnalyzing(false)
      
      // Show results screen
      setShowResults(true)
      
    } catch (error: any) {
      console.error('Upload/Analysis error:', error)
      
      let errorMessage = 'Failed to upload or analyze video'
      
      // Handle already submitted case
      if (error.message?.includes('Already submitted the entry')) {
        errorMessage = 'You have already submitted an entry for this challenge.'
      } else if (error.message?.includes('timeout') || error.message?.includes('longer than expected')) {
        errorMessage = 'Analysis is taking longer than expected. Your video has been uploaded and is being processed. You can check back later for results.'
      } else if (error.message?.includes('Network')) {
        errorMessage = 'Network connection lost. Please check your internet and try again.'
      } else {
        errorMessage = `Failed to upload or analyze video: ${error.message}`
      }
      
      Alert.alert('Error', errorMessage)
      setUploading(false)
      setAnalyzing(false)
      setRecordingState(RecordingState.PREVIEW)
    }
  }

  // Handle results
  const handleCloseResults = () => {
    setShowResults(false)
    // Cleanup camera before navigation
    cleanupCamera()
    navigation.goBack()
  }

  const handleShareResults = () => {
    if (!analysisResult) return
    
    console.log('🔍 ShareResults - Data being passed:', {
      challengeData,
      analysisResult,
      score: analysisResult.score,
      breakdown: analysisResult.breakdown
    })
    
    // Close the results modal first
    setShowResults(false)
    
    // Navigate to AddChallengeDetails screen
    setTimeout(() => {
      (navigation as any).navigate('AddChallengeDetails', {
        challengeData,
        analysisResult
      })
    }, 100)
  }

  const handleNewChallenge = () => {
    setShowResults(false)
    // Cleanup camera before navigation
    cleanupCamera()
    navigation.goBack()
  }

  // Handle back navigation
  const handleBackPress = () => {
    if (isRecording) {
      Alert.alert(
        'Stop Recording?',
        'Are you sure you want to stop recording? Your progress will be lost.',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Stop', 
            style: 'destructive',
            onPress: () => {
              if (mediaRecorderRef.current) {
                mediaRecorderRef.current.stop()
              }
              // Cleanup camera before navigation
              cleanupCamera()
              navigation.goBack()
            }
          }
        ]
      )
    } else {
      // Cleanup camera before navigation
      cleanupCamera()
      navigation.goBack()
    }
  }

  const renderCountdown = () => {
    if (recordingState !== RecordingState.COUNTDOWN) return null

    return (
      <View style={[styles.countdownOverlay, { backgroundColor: theme.colors.background + 'E6' }]}>
        <View style={[styles.countdownContainer, { backgroundColor: theme.colors.tint }]}>
          <Text style={[styles.countdownNumber, { color: theme.colors.palette.neutral100 }]}>
            {countdownNumber}
          </Text>
        </View>
      </View>
    )
  }

  const renderVideoPreview = () => {
    if (recordingState === RecordingState.REVIEW && recordedVideoUri) {
    return (
        <View style={isDesktop ? styles.desktopVideoContainer : styles.mobileVideoContainer}>
          {/* Demo Video */}
          <View style={[styles.videoPanel, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
            <Text style={[styles.videoLabel, { color: theme.colors.text }]}>Demo Video</Text>
            <Video
              ref={demoVideoRef}
              source={{ uri: challengeData.demoVideoURL }}
              style={styles.video}
              resizeMode={ResizeMode.CONTAIN}
              shouldPlay={false}
              isLooping={false}
              onPlaybackStatusUpdate={(status: AVPlaybackStatus) => {
                if (status.isLoaded && status.didJustFinish) {
                  handleDemoVideoEnd()
                }
              }}
            />
        </View>

          {/* Recorded Video */}
          <View style={[styles.videoPanel, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
            <Text style={[styles.videoLabel, { color: theme.colors.text }]}>Your Recording</Text>
            {Platform.OS === 'web' ? (
              <video
                src={recordedVideoUri}
                style={styles.video}
                controls
                playsInline
              />
            ) : (
              <Video
                source={{ uri: recordedVideoUri }}
                style={styles.video}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={false}
                useNativeControls
              />
            )}
          </View>
        </View>
    )
  }

  return (
      <View style={isDesktop ? styles.desktopVideoContainer : styles.mobileVideoContainer}>
                 {/* Demo Video */}
         <View style={[styles.videoPanel, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
           <Text style={[styles.videoLabel, { color: theme.colors.text }]}>Demo Video</Text>
              <Video
             ref={demoVideoRef}
                source={{ uri: challengeData.demoVideoURL }}
             style={styles.video}
                resizeMode={ResizeMode.CONTAIN}
             shouldPlay={false}
                isLooping={false}
                rate={playbackRate}
             onPlaybackStatusUpdate={(status: AVPlaybackStatus) => {
               if (status.isLoaded && status.didJustFinish) {
                 handleDemoVideoEnd()
               }
                }}
              />
            </View>

        {/* Camera Preview */}
        <View style={[styles.videoPanel, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
          <Text style={[styles.videoLabel, { color: theme.colors.text }]}>Camera Preview</Text>
          {cameraError ? (
            <View style={styles.cameraError}>
              <MaterialIcons name="videocam-off" size={48} color={theme.colors.error} />
              <Text style={[styles.cameraErrorText, { color: theme.colors.error }]}>
                {cameraError}
                </Text>
              </View>
          ) : cameraStream ? (
            Platform.OS === 'web' ? (
              <video
                ref={cameraVideoRef}
                autoPlay
                playsInline
                muted
                style={styles.video}
              />
            ) : (
              <View style={styles.cameraPlaceholder}>
                <Text style={[styles.cameraPlaceholderText, { color: theme.colors.textDim }]}>
                  Camera preview not available on mobile
                </Text>
              </View>
            )
          ) : (
            <View style={styles.cameraLoading}>
              <ActivityIndicator size="large" color={theme.colors.tint} />
              <Text style={[styles.cameraLoadingText, { color: theme.colors.text }]}>
                Loading camera...
                </Text>
              </View>
            )}
        </View>
      </View>
    )
  }

  const renderControls = () => {
    return (
      <View style={[styles.controlsContainer, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
                <TouchableOpacity 
          style={[styles.controlButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
          onPress={handleBackPress}
                >
          <MaterialIcons name="close" size={24} color={theme.colors.text} />
          <Text style={[styles.controlButtonText, { color: theme.colors.text }]}>Cancel</Text>
                </TouchableOpacity>

        {/* Speed Control Button - Only show in PREVIEW state */}
        {recordingState === RecordingState.PREVIEW && (
          <TouchableOpacity 
            style={[styles.controlButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
            onPress={handleSpeedChange}
          >
            <MaterialIcons name="speed" size={24} color={showSpeedSlider ? theme.colors.tint : theme.colors.text} />
            <Text style={[styles.controlButtonText, { color: showSpeedSlider ? theme.colors.tint : theme.colors.text }]}>
              {playbackRate.toFixed(1)}x
            </Text>
          </TouchableOpacity>
        )}

        {recordingState === RecordingState.PREVIEW && (
                <TouchableOpacity 
            style={[styles.controlButton, { backgroundColor: theme.colors.tint, borderColor: theme.colors.tint }]}
            onPress={startCountdown}
            disabled={!cameraAllowed}
                >
            <MaterialIcons name="fiber-manual-record" size={24} color={theme.colors.palette.neutral100} />
            <Text style={[styles.controlButtonText, { color: theme.colors.palette.neutral100 }]}>Start</Text>
                </TouchableOpacity>
        )}

        {recordingState === RecordingState.RECORDING && (
            <TouchableOpacity 
            style={[styles.controlButton, { backgroundColor: theme.colors.error, borderColor: theme.colors.error }]}
            onPress={stopRecording}
          >
            <MaterialIcons name="stop" size={24} color={theme.colors.palette.neutral100} />
            <Text style={[styles.controlButtonText, { color: theme.colors.palette.neutral100 }]}>Stop</Text>
            </TouchableOpacity>
        )}



        {recordingState === RecordingState.SUBMITTING && (
          <View style={styles.submittingContainer}>
            <ActivityIndicator size="small" color={theme.colors.tint} />
            <Text style={[styles.submittingText, { color: theme.colors.text }]}>Submitting...</Text>
          </View>
        )}
        </View>
    )
  }

  return (
    <Screen preset="fixed" safeAreaEdges={["top"]}>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.colors.background }}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: theme.colors.background, borderBottomColor: theme.colors.border }]}>
          <TouchableOpacity onPress={handleBackPress} style={[styles.backButton, { backgroundColor: theme.colors.tint, borderColor: theme.colors.tint }]}>
            <MaterialIcons name="arrow-back" size={24} color={theme.colors.palette.neutral100} />
            <Text style={[styles.backButtonText, { color: theme.colors.palette.neutral100 }]}>Back</Text>
          </TouchableOpacity>
          <Text style={[styles.title, { color: theme.colors.text }]}>{challengeData.title}</Text>
          
          {/* Recording Timer */}
          {recordingState === RecordingState.RECORDING && (
            <View style={[styles.timerContainer, { backgroundColor: theme.colors.error }]}>
              <MaterialIcons name="fiber-manual-record" size={16} color={theme.colors.palette.neutral100} />
              <Text style={[styles.timerText, { color: theme.colors.palette.neutral100 }]}>
                {formatTime(recordingTime)}
              </Text>
            </View>
          )}
        </View>

        {/* Main Content */}
        <View style={styles.mainContainer}>
          {renderVideoPreview()}
          {renderCountdown()}
        </View>

        {/* Controls - Sticky on mobile */}
        <View style={[styles.controlsWrapper, { backgroundColor: theme.colors.background }]}>
          {renderControls()}
        </View>

        {/* Speed Slider Overlay */}
        {showSpeedSlider && (
          <View style={styles.speedSliderOverlay}>
            <View style={[styles.speedSliderContainer, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
              <View style={styles.speedSliderHeader}>
                <Text style={[styles.speedSliderTitle, { color: theme.colors.text }]}>
                  Playback Speed
                </Text>
                <TouchableOpacity onPress={() => setShowSpeedSlider(false)}>
                  <MaterialIcons name="close" size={24} color={theme.colors.text} />
                </TouchableOpacity>
              </View>
              
              <View style={styles.speedSliderContent}>
                <Text style={[styles.speedSliderLabel, { color: theme.colors.textDim }]}>
                  0.5x
                </Text>
                <Slider
                  style={{ flex: 1, height: 40 }}
                  minimumValue={0.5}
                  maximumValue={2.0}
                  value={playbackRate}
                  onValueChange={handleSpeedSliderChange}
                  minimumTrackTintColor={theme.colors.tint}
                  maximumTrackTintColor={theme.colors.border}
                  thumbTintColor={theme.colors.tint}
                />
                <Text style={[styles.speedSliderLabel, { color: theme.colors.textDim }]}>
                  2.0x
                </Text>
              </View>
              
              <Text style={[styles.speedSliderValue, { color: theme.colors.text }]}>
                {playbackRate.toFixed(2)}x
              </Text>
            </View>
          </View>
        )}

        {/* Loading Overlay */}
        {(uploading || analyzing) && (
          <View style={styles.loadingOverlay}>
            <View style={[styles.loadingContainer, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
              <ActivityIndicator size="large" color={theme.colors.tint} />
              <Text style={[styles.loadingTitle, { color: theme.colors.text }]}>
                {uploading ? 'Uploading Video...' : 'Analyzing Your Performance...'}
              </Text>
              <Text style={[styles.loadingSubtitle, { color: theme.colors.textDim }]}>
                {uploading ? 'Please wait while we upload your recording' : 'This may take 2-5 minutes'}
              </Text>
            </View>
          </View>
        )}

        {/* Results Screen Modal */}
        <ChallengeResultsScreen
          visible={showResults && !!analysisResult}
          analysisResult={analysisResult}
          challengeData={challengeData}
          userVideo={uploadedVideoUrl}
          challengeVideo={challengeData.demoVideoURL}
          onClose={handleCloseResults}
          onShare={handleShareResults}
          onNewChallenge={handleNewChallenge}
        />

        {/* Video Comparison Modal */}
        {showComparisonModal && comparisonData && (
          <View style={styles.modalOverlay}>
            <View style={[styles.comparisonModal, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
              {/* Modal Header */}
              <View style={[styles.modalHeader, { borderBottomColor: theme.colors.border }]}>
                <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                  Review Your Recording
                </Text>
                <TouchableOpacity onPress={() => {
                  setShowComparisonModal(false)
                  setIsPlayingComparison(false)
                  setComparisonCurrentTime(0)
                  handleSyncPause()
                  // Cleanup camera and go back
                  cleanupCamera()
                  navigation.goBack()
                }}>
                  <MaterialIcons name="close" size={24} color={theme.colors.text} />
                </TouchableOpacity>
              </View>

                            {/* Video Comparison */}
              <View style={[styles.comparisonContainer, { flexDirection: isDesktop ? 'row' : 'column' }]}>
                {/* Demo Video */}
                <View style={styles.videoComparisonPanel}>
                  <Text style={[styles.videoComparisonLabel, { color: theme.colors.text }]}>
                    Demo Video
                  </Text>
              <Video
                    ref={comparisonDemoVideoRef}
                    source={{ uri: comparisonData.demoVideoUrl }}
                style={styles.comparisonVideo}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={false}
                    useNativeControls={false}
                    rate={playbackRate}
                    onPlaybackStatusUpdate={(status: any) => {
                      if (status.isLoaded && status.positionMillis) {
                        setComparisonCurrentTime(status.positionMillis / 1000)
                      }
                    }}
              />
            </View>

                {/* Recorded Video */}
                <View style={styles.videoComparisonPanel}>
                  <Text style={[styles.videoComparisonLabel, { color: theme.colors.text }]}>
                    Your Recording
                  </Text>
                  {Platform.OS === 'web' ? (
                    <video
                      ref={comparisonRecordedVideoRef}
                      src={comparisonData.recordedVideoUrl}
                      style={styles.comparisonVideo}
                      playsInline
                      onTimeUpdate={(e) => {
                        const currentTime = (e.target as HTMLVideoElement).currentTime
                        setComparisonCurrentTime(currentTime)
                      }}
                    />
                  ) : (
              <Video
                      source={{ uri: comparisonData.recordedVideoUrl }}
                style={styles.comparisonVideo}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={false}
                      useNativeControls={false}
              />
                  )}
            </View>
          </View>

              {/* Central Playback Controls */}
              <View style={[styles.centralControls, { backgroundColor: theme.colors.background, borderTopColor: theme.colors.border }]}>
            <TouchableOpacity 
                  style={[styles.syncPlayButton, { backgroundColor: theme.colors.tint }]}
                  onPress={handleSyncToggle}
                >
                  <MaterialIcons 
                    name={isPlayingComparison ? "pause" : "play-arrow"} 
                    size={32} 
                    color={theme.colors.palette.neutral100} 
                  />
                </TouchableOpacity>
                
                <View style={styles.timeDisplay}>
                  <Text style={[styles.timeText, { color: theme.colors.text }]}>
                    {formatTime(Math.floor(comparisonCurrentTime))}
                  </Text>
                </View>

                <Text style={[styles.syncLabel, { color: theme.colors.textDim }]}>
                  Synchronized Playback
                </Text>
              </View>

              {/* Modal Actions */}
              <View style={[styles.modalActions, { flexDirection: isDesktop ? 'row' : 'column' }]}>
            <TouchableOpacity 
                  style={[styles.modalButton, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
              onPress={handleRetake}
            >
                  <MaterialIcons name="replay" size={20} color={theme.colors.text} />
                  <Text style={[styles.modalButtonText, { color: theme.colors.text }]}>Retake</Text>
            </TouchableOpacity>

            <TouchableOpacity 
                  style={[styles.modalButton, { backgroundColor: theme.colors.success, borderColor: theme.colors.success }]}
              onPress={handleSubmit}
                  disabled={recordingState === RecordingState.SUBMITTING}
                >
                  <MaterialIcons name="check" size={20} color={theme.colors.palette.neutral100} />
                  <Text style={[styles.modalButtonText, { color: theme.colors.palette.neutral100 }]}>
                    {recordingState === RecordingState.SUBMITTING ? 'Submitting...' : 'Submit'}
                  </Text>
            </TouchableOpacity>
              </View>
          </View>
        </View>
      )}
      </GestureHandlerRootView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 16,
  },
  backButtonText: {
    marginLeft: 8,
    fontWeight: '600',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    flex: 1,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  timerText: {
    fontSize: 16,
    fontWeight: '600',
  },
  mainContainer: {
    flex: 1,
    position: 'relative',
  },
  desktopVideoContainer: {
    flex: 1,
    flexDirection: 'row',
    padding: 20,
    gap: 20,
  },
  mobileVideoContainer: {
    flex: 1,
    flexDirection: 'column',
    padding: 16,
    gap: 16,
  },
  videoPanel: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  videoLabel: {
    position: 'absolute',
    top: 12,
    left: 12,
    zIndex: 10,
    fontSize: 16,
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  video: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
  },
  cameraError: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  cameraErrorText: {
    marginTop: 12,
    textAlign: 'center',
    fontSize: 14,
  },
  cameraLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  cameraLoadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  cameraPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  cameraPlaceholderText: {
    textAlign: 'center',
    fontSize: 14,
  },
  countdownOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  countdownContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  countdownNumber: {
    fontSize: 48,
    fontWeight: 'bold',
  },
  controlsWrapper: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  controlsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    gap: 16,
  },
  controlButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 8,
    minHeight: 48,
  },
  controlButtonText: {
    fontWeight: '600',
    fontSize: 16,
  },
  submittingContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submittingText: {
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  comparisonModal: {
    width: '90%',
    maxWidth: 1200,
    maxHeight: '90%',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  comparisonContainer: {
    flex: 1,
    flexDirection: 'row',
    padding: 20,
    gap: 20,
  },
  videoComparisonPanel: {
    flex: 1,
    minHeight: 300,
  },
  videoComparisonLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  comparisonVideo: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: '#000',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 24,
    paddingVertical: 16,
    gap: 16,
  },
  modalButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 8,
    minHeight: 48,
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  centralControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    paddingHorizontal: 24,
    borderTopWidth: 1,
    gap: 16,
  },
  syncPlayButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  timeDisplay: {
    minWidth: 60,
    alignItems: 'center',
  },
  timeText: {
    fontSize: 18,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  syncLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2000,
  },
  loadingContainer: {
    padding: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    maxWidth: 300,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  loadingTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  loadingSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  speedSliderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1500,
  },
  speedSliderContainer: {
    width: '90%',
    maxWidth: 400,
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  speedSliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  speedSliderTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  speedSliderContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  speedSliderLabel: {
    fontSize: 14,
    fontWeight: '600',
    minWidth: 30,
  },
  speedSliderValue: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
}) 

