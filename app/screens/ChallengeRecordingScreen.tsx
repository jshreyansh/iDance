import React, { useState, useRef, useEffect } from 'react'
import { View, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, Dimensions, Platform } from 'react-native'
import { Screen } from '@/components/Screen'
import { Text } from '@/components/Text'
import { Icon } from '@/components/Icon'
import { useAppTheme } from '@/theme/context'
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Camera, CameraType, FlashMode } from 'expo-camera'
import { Video, ResizeMode } from 'expo-av'
import { MaterialIcons } from '@expo/vector-icons'
import { api } from '@/infra/api/api'
import * as tokenStorage from '@/infra/storage/tokenStorage'

type ChallengeRecordingRouteProp = RouteProp<{
  ChallengeRecording: { challenge?: any }
}, 'ChallengeRecording'>

interface RecordingState {
  isRecording: boolean
  isCountingDown: boolean
  countdownValue: number
  recordingDuration: number
  ghostOpacity: number
  challengeVideoDuration: number
}

export const ChallengeRecordingScreen: React.FC = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const route = useRoute<ChallengeRecordingRouteProp>()
  const insets = useSafeAreaInsets()
  
  // Camera and recording refs
  const cameraRef = useRef<Camera>(null)
  const challengeVideoRef = useRef<Video>(null)
  
  // State management
  const [hasPermission, setHasPermission] = useState<boolean | null>(null)
  const [recordingState, setRecordingState] = useState<RecordingState>({
    isRecording: false,
    isCountingDown: false,
    countdownValue: 8,
    recordingDuration: 0,
    ghostOpacity: 0.3,
    challengeVideoDuration: 0
  })
  
  // Video comparison state
  const [showComparison, setShowComparison] = useState(false)
  const [recordedVideoUri, setRecordedVideoUri] = useState<string | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<any>(null)
  
  // Get challenge data from route params
  const challengeData = route.params?.challenge || {
    _id: "688b1d4b0530c43b55cb76e5",
    title: "Salsa Challenge 2024",
    description: "Show off your salsa moves!",
    demoVideoURL: "https://example.com/challenge-video.mp4"
  }

  // Request camera permissions on mount
  useEffect(() => {
    const requestPermissions = async () => {
      const { status } = await Camera.requestCameraPermissionsAsync()
      const audioStatus = await Camera.requestMicrophonePermissionsAsync()
      setHasPermission(status === 'granted' && audioStatus.status === 'granted')
    }
    requestPermissions()
  }, [])

  // Handle ghost opacity change
  const handleOpacityChange = (opacity: number) => {
    setRecordingState(prev => ({ ...prev, ghostOpacity: opacity }))
  }

  // Start countdown and recording
  const startRecording = async () => {
    if (!cameraRef.current) return

    try {
      setRecordingState(prev => ({ ...prev, isCountingDown: true, countdownValue: 8 }))
      
      // Countdown: 8, 7, 6, 5, 4, 3, 2, 1
      for (let i = 8; i >= 1; i--) {
        await new Promise(resolve => setTimeout(resolve, 1000))
        setRecordingState(prev => ({ ...prev, countdownValue: i }))
      }
      
      setRecordingState(prev => ({ ...prev, isCountingDown: false, isRecording: true }))
      
      // Start recording
      const recording = await cameraRef.current.recordAsync({
        quality: Camera.Constants.VideoQuality['1080p'],
        maxDuration: challengeData.duration || 60,
        mute: false
      })
      
      setRecordedVideoUri(recording.uri)
      setRecordingState(prev => ({ ...prev, isRecording: false }))
      setShowComparison(true)
      
    } catch (error) {
      console.error('Recording error:', error)
      Alert.alert('Error', 'Failed to start recording')
      setRecordingState(prev => ({ ...prev, isCountingDown: false, isRecording: false }))
    }
  }

  // Retake recording
  const handleRetake = () => {
    setRecordedVideoUri(null)
    setShowComparison(false)
    setAnalysisResult(null)
  }

  // Submit recording for analysis
  const handleSubmit = async () => {
    if (!recordedVideoUri) return
    
    setIsProcessing(true)
    
    try {
      const token = await tokenStorage.getToken()
      if (!token) {
        Alert.alert('Error', 'Authentication required')
        return
      }

      // Upload and analyze video
      const formData = new FormData()
      formData.append('video', {
        uri: recordedVideoUri,
        type: 'video/mp4',
        name: 'challenge_recording.mp4'
      } as any)
      formData.append('challenge_id', challengeData._id)

      const response = await api.post(`/api/challenges/${challengeData._id}/submit-recording`, formData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      })

      setAnalysisResult(response.data)
      
      // Navigate to results screen
      (navigation as any).navigate('ChallengeResults', {
        challengeData,
        analysisResult: response.data,
        recordedVideoUri
      })
      
    } catch (error: any) {
      console.error('Submit error:', error)
      Alert.alert('Error', 'Failed to submit recording')
    } finally {
      setIsProcessing(false)
    }
  }

  // Generate downloadable comparison video
  const generateComparisonVideo = async () => {
    if (!recordedVideoUri || !analysisResult) return
    
    try {
      const token = await tokenStorage.getToken()
      if (!token) return

      const response = await api.post('/api/videos/generate-comparison', {
        user_video_url: recordedVideoUri,
        challenge_video_url: challengeData.demoVideoURL,
        score: analysisResult.score,
        breakdown: analysisResult.breakdown
      }, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      // Handle download link
      if (response.data.download_url) {
        // Open download link or save to device
        console.log('Download URL:', response.data.download_url)
      }
      
    } catch (error) {
      console.error('Generate comparison error:', error)
    }
  }

  if (hasPermission === null) {
    return (
      <Screen preset="fixed" safeAreaEdges={["top"]}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.colors.tint} />
          <Text text="Requesting camera permissions..." style={styles.loadingText} />
        </View>
      </Screen>
    )
  }

  if (hasPermission === false) {
    return (
      <Screen preset="fixed" safeAreaEdges={["top"]}>
        <View style={styles.centerContainer}>
          <Icon icon="lock" size={64} color={theme.colors.error} />
          <Text text="Camera access required" style={styles.errorTitle} />
          <Text text="Please enable camera permissions in settings" style={styles.errorSubtitle} />
        </View>
      </Screen>
    )
  }

  return (
    <Screen preset="fixed" safeAreaEdges={["top"]} style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <MaterialIcons name="arrow-back" size={28} color={theme.colors.text} />
        </TouchableOpacity>
        <Text text={challengeData.title} style={[styles.headerTitle, { color: theme.colors.text }]} />
        <View style={{ width: 28 }} />
      </View>

      {!showComparison ? (
        /* Camera Recording View */
        <View style={styles.cameraContainer}>
          {/* Camera Feed */}
          <Camera
            ref={cameraRef}
            style={styles.camera}
            type={CameraType.front}
            flashMode={FlashMode.off}
          >
            {/* Ghost Overlay */}
            <View style={[styles.ghostOverlay, { opacity: recordingState.ghostOpacity }]}>
              <Video
                ref={challengeVideoRef}
                source={{ uri: challengeData.demoVideoURL }}
                style={styles.ghostVideo}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={recordingState.isRecording}
                isLooping={false}
                onLoad={(data) => {
                  setRecordingState(prev => ({ 
                    ...prev, 
                    challengeVideoDuration: data.durationMillis || 0 
                  }))
                }}
              />
            </View>

            {/* Countdown Overlay */}
            {recordingState.isCountingDown && (
              <View style={styles.countdownOverlay}>
                <Text style={[styles.countdownText, { color: theme.colors.palette.neutral100 }]}>
                  {recordingState.countdownValue}
                </Text>
              </View>
            )}

            {/* Recording Indicator */}
            {recordingState.isRecording && (
              <View style={styles.recordingIndicator}>
                <View style={[styles.recordingDot, { backgroundColor: theme.colors.error }]} />
                <Text style={[styles.recordingText, { color: theme.colors.palette.neutral100 }]}>
                  Recording...
                </Text>
              </View>
            )}
          </Camera>

          {/* Controls Overlay */}
          <View style={styles.controlsOverlay}>
            {/* Opacity Control */}
            <View style={styles.opacityControl}>
              <Text style={[styles.controlLabel, { color: theme.colors.palette.neutral100 }]}>
                Ghost Opacity
              </Text>
              <View style={styles.opacitySlider}>
                <TouchableOpacity 
                  style={[styles.opacityButton, { backgroundColor: theme.colors.palette.neutral100 }]}
                  onPress={() => handleOpacityChange(Math.max(0, recordingState.ghostOpacity - 0.1))}
                >
                  <MaterialIcons name="remove" size={20} color={theme.colors.text} />
                </TouchableOpacity>
                <Text style={[styles.opacityValue, { color: theme.colors.palette.neutral100 }]}>
                  {Math.round(recordingState.ghostOpacity * 100)}%
                </Text>
                <TouchableOpacity 
                  style={[styles.opacityButton, { backgroundColor: theme.colors.palette.neutral100 }]}
                  onPress={() => handleOpacityChange(Math.min(1, recordingState.ghostOpacity + 0.1))}
                >
                  <MaterialIcons name="add" size={20} color={theme.colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Record Button */}
            <TouchableOpacity 
              style={[styles.recordButton, { backgroundColor: theme.colors.tint }]}
              onPress={startRecording}
              disabled={recordingState.isRecording || recordingState.isCountingDown}
            >
              <MaterialIcons 
                name={recordingState.isRecording ? "stop" : "fiber-manual-record"} 
                size={32} 
                color={theme.colors.palette.neutral100} 
              />
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        /* Video Comparison View */
        <View style={styles.comparisonContainer}>
          <Text text="Review Your Recording" style={[styles.comparisonTitle, { color: theme.colors.text }]} />
          
          {/* Side-by-side videos */}
          <View style={styles.videoComparison}>
            {/* User Video (Top) */}
            <View style={styles.videoContainer}>
              <Text text="Your Recording" style={[styles.videoLabel, { color: theme.colors.text }]} />
              <Video
                source={{ uri: recordedVideoUri! }}
                style={styles.comparisonVideo}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={false}
                useNativeControls={true}
              />
            </View>

            {/* Challenge Video (Bottom) */}
            <View style={styles.videoContainer}>
              <Text text="Challenge Reference" style={[styles.videoLabel, { color: theme.colors.text }]} />
              <Video
                source={{ uri: challengeData.demoVideoURL }}
                style={styles.comparisonVideo}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={false}
                useNativeControls={true}
              />
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            <TouchableOpacity 
              style={[styles.actionButton, styles.retakeButton, { borderColor: theme.colors.tint }]}
              onPress={handleRetake}
            >
              <MaterialIcons name="replay" size={24} color={theme.colors.tint} />
              <Text text="Retake" style={[styles.actionButtonText, { color: theme.colors.tint }]} />
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.actionButton, styles.submitButton, { backgroundColor: theme.colors.tint }]}
              onPress={handleSubmit}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <ActivityIndicator size="small" color={theme.colors.palette.neutral100} />
              ) : (
                <MaterialIcons name="send" size={24} color={theme.colors.palette.neutral100} />
              )}
              <Text text="Submit" style={[styles.actionButtonText, { color: theme.colors.palette.neutral100 }]} />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
    textAlign: 'center',
  },
  errorSubtitle: {
    fontSize: 16,
    marginTop: 8,
    textAlign: 'center',
    opacity: 0.7,
  },
  cameraContainer: {
    flex: 1,
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  ghostOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ghostVideo: {
    width: '80%',
    height: '80%',
  },
  countdownOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  countdownText: {
    fontSize: 120,
    fontWeight: 'bold',
  },
  recordingIndicator: {
    position: 'absolute',
    top: 50,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  recordingText: {
    fontSize: 14,
    fontWeight: '600',
  },
  controlsOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  opacityControl: {
    marginBottom: 20,
  },
  controlLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  opacitySlider: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  opacityButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  opacityValue: {
    fontSize: 18,
    fontWeight: 'bold',
    minWidth: 50,
    textAlign: 'center',
  },
  recordButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
  },
  comparisonContainer: {
    flex: 1,
    padding: 16,
  },
  comparisonTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
  },
  videoComparison: {
    flex: 1,
    gap: 16,
  },
  videoContainer: {
    flex: 1,
  },
  videoLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  comparisonVideo: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: '#000',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    gap: 16,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 8,
    gap: 8,
  },
  retakeButton: {
    borderWidth: 2,
    backgroundColor: 'transparent',
  },
  submitButton: {
    borderWidth: 0,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
}) 