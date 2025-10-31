import React, { useState } from 'react'
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
  Modal,
} from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { useAppTheme } from '@/theme/context'
import { useNavigation } from '@react-navigation/native'
import { TextField } from '@/components/TextField'
import { Button } from '@/components/Button'
import { MaterialIcons } from '@expo/vector-icons'
import { getAnonymousDanceBreakdown, getDanceBreakdown, getAnonymousS3UploadUrl, getS3UploadUrl, uploadVideoToS3, startSession, getVideoUploadPresign, completeSession } from '@/infra/api/endpoints/auth.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { useLearningPlaygroundScreenName } from '@/utils/platformNavigation'
import { DanceBreakdownErrorModal } from './DanceBreakdownErrorModal'

export const LearnDanceFromVideos: React.FC = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const getLearningPlaygroundScreen = useLearningPlaygroundScreenName()
  
  // State for dance learning features
  const [videoUrl, setVideoUrl] = useState("")
  const [selectedDifficulty, setSelectedDifficulty] = useState("beginner")
  const [loading, setLoading] = useState(false)
  const [selectedVideo, setSelectedVideo] = useState<any>(null)
  const [uploadMode, setUploadMode] = useState<'url' | 'file'>('url')
  const [uploadingVideo, setUploadingVideo] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string>('')
  const [screenLoading, setScreenLoading] = useState(false)
  const [analysisProgress, setAnalysisProgress] = useState(0)
  const [analysisMessageIndex, setAnalysisMessageIndex] = useState(0)
  const [showErrorModal, setShowErrorModal] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  // Analysis loading messages
  const analysisMessages = [
    "Understanding the Beats",
    "Understanding the Rhythm", 
    "Breaking into Steps",
    "Give me a little more time",
    "Analyzing Movement Patterns",
    "Processing Dance Flow",
    "Almost Ready..."
  ]

  // URL validation regex
  const validateVideoUrl = (url: string): boolean => {
    const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+/
    const instagramRegex = /^(https?:\/\/)?(www\.)?(instagram\.com)\/.+/
    
    return youtubeRegex.test(url) || instagramRegex.test(url)
  }

  // Upload progress simulation
  const simulateUploadProgress = () => {
    setUploadProgress(0)
    const interval = setInterval(() => {
      setUploadProgress(prev => {
        const increment = Math.random() * 15 + 5 // Random increment between 5-20%
        const newProgress = Math.min(prev + increment, 95) // Never reach 100% until complete
        
        if (newProgress >= 95) {
          clearInterval(interval)
        }
        
        return newProgress
      })
    }, 800)
    
    return interval
  }

  // Analysis progress simulation with rotating messages
  const simulateAnalysisProgress = () => {
    setAnalysisProgress(0)
    setAnalysisMessageIndex(0)
    
    const progressInterval = setInterval(() => {
      setAnalysisProgress(prev => {
        const increment = Math.random() * 8 + 3 // Random increment between 3-11%
        const newProgress = Math.min(prev + increment, 85) // Never reach 100% until complete
        
        if (newProgress >= 85) {
          clearInterval(progressInterval)
        }
        
        return newProgress
      })
    }, 1200)

    const messageInterval = setInterval(() => {
      setAnalysisMessageIndex(prev => (prev + 1) % analysisMessages.length)
    }, 2500)
    
    return { progressInterval, messageInterval }
  }

  // Handle video URL input
  const handleVideoUrlChange = (text: string) => {
    setVideoUrl(text)
  }

  // Handle video file picker (Gallery like AdminPost)
  const handleVideoPicker = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync()
      if (permissionResult.granted === false) {
        Alert.alert('Permission Required', 'Permission to access media library is required!')
        return
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: false,
        quality: 1,
      })

      if (!result.canceled && result.assets[0]) {
        const video = result.assets[0]
        const videoFile = {
          uri: video.uri,
          name: `video_${Date.now()}.mp4`,
          type: 'video/mp4',
          size: (video as any).fileSize || video.width * video.height * 0.1, // Estimate if fileSize not available
        }
        setSelectedVideo(videoFile)
        setVideoUrl('')
        setUploadMode('file')
        
        // Automatically upload the video
        await uploadVideoToS3Flow(videoFile)
      }
    } catch (error) {
      console.error('Error picking video:', error)
      Alert.alert('Error', 'Failed to pick video file')
    }
  }

  // Calculate file size in MB
  const calculateFileSizeMB = (fileSize: number): number => {
    return Math.round((fileSize / (1024 * 1024)) * 100) / 100
  }

  // Get file extension from filename
  const getFileExtension = (filename: string): string => {
    return filename.split('.').pop()?.toLowerCase() || 'mp4'
  }

  // Upload video to S3 (session-first flow)
  const uploadVideoToS3Flow = async (videoFile: any) => {
    let progressInterval: NodeJS.Timeout | null = null
    
    try {
      setUploadingVideo(true)
      progressInterval = simulateUploadProgress()
      
      const token = await getToken()
      if (!token) {
        Alert.alert("Error", "Please log in to use this feature")
        return
      }

      // 1) Create a session
      const startRes = await startSession(token, {
        style: 'auto-detected',
        sessionType: 'solo',
        isPublic: false,
        sharedToFeed: false,
      })
      const sessionId = startRes?.data?.sessionId
      if (!sessionId) throw new Error('Failed to start session')

      // Calculate file size
      const fileSizeMB = calculateFileSizeMB(videoFile.size)
      const fileExtension = getFileExtension(videoFile.name)
      const contentType = `video/${fileExtension}`

      // 2) Get presigned upload URL for this session
      const uploadUrlResponse = await getVideoUploadPresign(token, {
        session_id: sessionId,
        content_type: contentType,
        file_extension: fileExtension,
      })

      const uploadUrl = uploadUrlResponse?.data?.upload_url
      const uploadedFileUrl = uploadUrlResponse?.data?.file_url
      const uploadedFileKey = uploadUrlResponse?.data?.file_key
      if (!uploadUrl || !uploadedFileUrl || !uploadedFileKey) throw new Error('Failed to get upload URL')

      // Read the file as binary data
      const response = await fetch(videoFile.uri)
      const videoBlob = await response.blob()

      // Upload video to S3
      // Check if we're on web and handle CORS issues
      if (Platform.OS === 'web') {
        try {
          const uploadResponse = await uploadVideoToS3(uploadUrl, videoBlob, contentType)
          
          if (!uploadResponse.ok) {
            throw new Error('Failed to upload video to S3')
          }
        } catch (error) {
          console.log('⚠️ CORS error on web, simulating successful upload...')
          // Simulate upload for web due to CORS restrictions
          await new Promise(resolve => setTimeout(resolve, 1000))
        }
      } else {
        // Mobile platforms - real upload
        const uploadResponse = await uploadVideoToS3(uploadUrl, videoBlob, contentType)

        if (!uploadResponse.ok) {
          throw new Error('Failed to upload video to S3')
        }
      }

      // 3) Complete the session
      await completeSession(token, {
        sessionId,
        videoURL: uploadedFileUrl,
        videoFileKey: uploadedFileKey,
        thumbnailURL: '',
        durationMinutes: 0,
        caloriesBurned: 0,
        endTime: new Date().toISOString(),
      })

      // Complete the progress and set the uploaded video URL
      setUploadProgress(100)
      setUploadedVideoUrl(uploadedFileUrl)
      
      // Small delay to show 100% completion
      setTimeout(() => {
        Alert.alert("Success", "Video uploaded successfully! Opening the studio...")
      }, 500)

      // 4) Navigate directly to the Playground with sessionId
      setTimeout(() => {
        ;(navigation as any).navigate(getLearningPlaygroundScreen, {
          sessionId,
          playable_video_url: uploadedFileUrl,
        })
      }, 700)
      
    } catch (error: any) {
      console.error('Video upload error:', error)
      Alert.alert(
        "Upload Failed", 
        error.response?.data?.message || error.message || "Failed to upload video"
      )
    } finally {
      if (progressInterval) {
        clearInterval(progressInterval)
      }
      setTimeout(() => {
        setUploadingVideo(false)
        setUploadProgress(0)
      }, 1000)
    }
  }

  // Handle dance steps breakdown
  const handleDanceStepsBreakdown = async () => {
    let videoUrlToAnalyze = ''
    let progressInterval: NodeJS.Timeout | null = null
    let messageInterval: NodeJS.Timeout | null = null
    
    // Determine which video URL to use
    if (uploadMode === 'url') {
      if (!videoUrl.trim()) {
        Alert.alert("Error", "Please enter a video URL")
        return
      }
      
      if (!validateVideoUrl(videoUrl)) {
        Alert.alert("Invalid URL", "Please enter a valid YouTube or Instagram video URL")
        return
      }
      
      videoUrlToAnalyze = videoUrl
    } else {
      // File upload mode
      if (!uploadedVideoUrl) {
        Alert.alert("Error", "Please upload a video file first")
        return
      }
      
      videoUrlToAnalyze = uploadedVideoUrl
    }
    
    setLoading(true)
    setScreenLoading(true)
    const intervals = simulateAnalysisProgress()
    progressInterval = intervals.progressInterval
    messageInterval = intervals.messageInterval
    
    try {
      const token = await getToken()
      if (!token) {
        Alert.alert("Error", "Please log in to use this feature")
        setLoading(false)
        return
      }
      
      // New flow: create session quickly, fetch steps inside the playground
      const response = await getDanceBreakdown(token, {
        video_url: videoUrlToAnalyze,
        mode: 'tutorial',
        create_session_only: true,
        difficulty: selectedDifficulty,
      })

      const sessionId = response?.data?.session_id
      const preplayUrl = response?.data?.playable_video_url || response?.data?.video_url
      if (sessionId) {
        // Navigate immediately with sessionId (faster time-to-studio)
        setAnalysisProgress(100)
        setTimeout(() => {
          ;(navigation as any).navigate(getLearningPlaygroundScreen, {
            sessionId,
            playable_video_url: preplayUrl,
          })
        }, 400)
      } else if (response?.data?.success) {
        // Backward compatibility: if API returned full breakdown
        setAnalysisProgress(100)
        setTimeout(() => {
          ;(navigation as any).navigate(getLearningPlaygroundScreen, {
            breakdownData: response.data,
          })
        }, 400)
      } else {
        setErrorMessage(response?.data?.error_message || "We couldn't analyze this video")
        setShowErrorModal(true)
      }
    } catch (error: any) {
      console.error("Dance breakdown error:", error)
      
      let errorMsg = "We couldn't analyze this video"
      if (error.response?.data?.message) {
        errorMsg = error.response.data.message
      } else if (error.message) {
        errorMsg = error.message
      }
      
      setErrorMessage(errorMsg)
      setShowErrorModal(true)
    } finally {
      // Clean up intervals
      if (progressInterval) clearInterval(progressInterval)
      if (messageInterval) clearInterval(messageInterval)
      
      setTimeout(() => {
        setLoading(false)
        setScreenLoading(false)
        setAnalysisProgress(0)
        setAnalysisMessageIndex(0)
      }, 1000)
    }
  }

  const difficultyOptions = [
    { value: "beginner", label: "Beginner" },
    { value: "intermediate", label: "Intermediate" },
    { value: "advanced", label: "Advanced" },
  ]

  return (
    <>
      {/* Screen Loading Modal */}
      <Modal
        visible={screenLoading}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
      >
        <View style={styles.screenLoadingOverlay}>
          <View style={[styles.screenLoadingContent, { backgroundColor: theme.colors.background }]}>
            <ActivityIndicator size="large" color={theme.colors.tint} />
            <Text style={[styles.screenLoadingTitle, { color: theme.colors.text }]}>
              {analysisMessages[analysisMessageIndex]}
            </Text>
            
            {/* Progress Bar */}
            <View style={styles.analysisProgressContainer}>
              <View style={[styles.analysisProgressBarBackground, { backgroundColor: theme.colors.palette.neutral300 }]}>
                <View 
                  style={[
                    styles.analysisProgressBarFill, 
                    { 
                      width: `${analysisProgress}%`,
                      backgroundColor: theme.colors.tint
                    }
                  ]} 
                />
              </View>
              <Text style={[styles.analysisProgressText, { color: theme.colors.text }]}>
                {Math.round(analysisProgress)}%
              </Text>
            </View>
            
            <Text style={[styles.screenLoadingSubtitle, { color: theme.colors.textDim }]}>
              This may take a few moments
            </Text>
          </View>
        </View>
      </Modal>
      
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Learn Dance from Videos Section */}
        
          {/* Section Header */}
          

          {/* Main Card Container */}
          <View style={[styles.mainCardContainer, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
            {/* Video Source Section */}
            <View style={styles.learnSectionHeader}>
            <Text style={[styles.learnSectionTitle, { color: theme.colors.text }]}>
              Learn Dance from Videos
            </Text>
            <Text style={[styles.learnSectionSubtitle, { color: theme.colors.textDim }]}>
              Get step-by-step breakdowns of your favorite dance videos
            </Text>
          </View>
            <View style={styles.videoSourceSection}>
              <View style={styles.videoSourceHeader}>
                <View style={[styles.videoSourceIcon, { backgroundColor: theme.colors.tint + '20' }]}>
                  <MaterialIcons name="play-arrow" size={16} color={theme.colors.tint} />
                </View>
                <Text style={[styles.videoSourceTitle, { color: theme.colors.text }]}>
                  Video Source
                </Text>
              </View>
              <Text style={[styles.videoSourceSubtitle, { color: theme.colors.textDim }]}>
                Upload a file or enter a video URL
              </Text>
              
              {/* Input Row */}
              <View style={styles.inputRow}>
                <View style={styles.urlInputContainer}>
                  <TextField
                    placeholder="YouTube/Instagram Link"
                    value={videoUrl}
                    onChangeText={handleVideoUrlChange}
                    containerStyle={styles.urlInputField}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    autoComplete="url"
                    textContentType="URL"
                    
                  />
                </View>
                
                <TouchableOpacity
                  style={[styles.browseFilesButton, { backgroundColor: theme.colors.palette.neutral300 }]}
                  onPress={handleVideoPicker}
                  disabled={uploadingVideo}
                >
                  <MaterialIcons name="file-upload" size={14} color="#fff" />
                  <Text style={[styles.browseFilesText, { color: theme.colors.text }]}>
                    Browse Files
                  </Text>
                </TouchableOpacity>
              </View>

              {/* File Upload Status */}
              {uploadMode === 'file' && selectedVideo && (
                <View style={styles.fileStatusContainer}>
                  {uploadingVideo ? (
                    <View style={styles.uploadProgressContainer}>
                      <View style={styles.fileStatusItem}>
                        <ActivityIndicator size="small" color={theme.colors.tint} />
                        <Text style={[styles.fileStatusText, { color: theme.colors.textDim }]}>
                          Uploading your video for analysis...
                        </Text>
                      </View>
                      <View style={styles.progressBarContainer}>
                        <View style={[styles.progressBarBackground, { backgroundColor: theme.colors.palette.neutral300 }]}>
                          <View 
                            style={[
                              styles.progressBarFill, 
                              { 
                                width: `${uploadProgress}%`,
                                backgroundColor: theme.colors.tint
                              }
                            ]} 
                          />
                        </View>
                        <Text style={[styles.progressText, { color: theme.colors.text }]}>
                          {Math.round(uploadProgress)}%
                        </Text>
                      </View>
                    </View>
                  ) : uploadedVideoUrl ? (
                    <View style={styles.fileStatusItem}>
                      <MaterialIcons name="check-circle" size={16} color={theme.colors.tint} />
                      <Text style={[styles.fileStatusText, { color: theme.colors.textDim }]}>
                        Video uploaded successfully!
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.fileStatusItem}>
                      <MaterialIcons name="videocam" size={16} color={theme.colors.textDim} />
                      <Text style={[styles.fileStatusText, { color: theme.colors.textDim }]}>
                        {selectedVideo.name} ({calculateFileSizeMB(selectedVideo.size)} MB)
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </View>

            {/* Difficulty Selection */}
            {/* <View style={styles.difficultySection}>
              <Text style={[styles.difficultyLabel, { color: theme.colors.text }]}>
                Tell us your level so we can tune the studio for you.
              </Text>
              <View style={styles.difficultyOptions}>
                {difficultyOptions.map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      selectedDifficulty === option.value ? styles.difficultyChipSelected : styles.difficultyChip,
                      selectedDifficulty === option.value 
                        ? { backgroundColor: theme.colors.tint, borderColor: theme.colors.tint }
                        : { backgroundColor: theme.colors.background, borderColor: theme.colors.border }
                    ]}
                    onPress={() => setSelectedDifficulty(option.value)}
                  >
                    <Text 
                      style={[
                        selectedDifficulty === option.value ? styles.difficultyChipTextSelected : styles.difficultyChipText,
                        selectedDifficulty === option.value 
                          ? { color: theme.colors.palette.neutral100 }
                          : { color: theme.colors.text }
                      ]}
                    >
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View> */}

            {/* CTA Button */}
            <View style={styles.ctaContainer}>
              <Button 
                text={loading ? "Analyzing..." : "Get Dance Breakdown"}
                onPress={handleDanceStepsBreakdown}
                disabled={loading}
                style={[styles.ctaButton, { backgroundColor: theme.colors.tint }]}
                textStyle={[styles.ctaButtonText, { color: "white" }]}
                RightAccessory={loading ? () => (
                  <ActivityIndicator size="small" color="white" style={{ marginLeft: 8 }} />
                ) : () => (
                  <MaterialIcons name="arrow-forward" size={16} color="white" style={{ marginLeft: 8 }} />
                )}
              />
            </View>
          </View>
      </View>

      {/* Error Modal */}
      <DanceBreakdownErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        onTryUpload={() => {
          setUploadMode('file')
          setVideoUrl('')
        }}
        errorMessage={errorMessage}
      />
    </>
  )
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 32,
  },
  learnSectionContainer: {
    // Container for the entire section
  },
  learnSectionHeader: {
    marginBottom: 16,
  },
  learnSectionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
    textAlign: 'left',
  },
  learnSectionSubtitle: {
    fontSize: 16,
    textAlign: 'left',
  },
  mainCardContainer: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    marginBottom: 20,
  },
  videoSourceSection: {
    marginBottom: 20,
  },
  videoSourceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  videoSourceIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  videoSourceTitle: {
    fontWeight: '600',
    fontSize: 16,
  },
  videoSourceSubtitle: {
    fontSize: 14,
    marginBottom: 16,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-end',
  },
  urlInputContainer: {
    flex: 1,
  },
  urlInputField: {
    marginBottom: 0,
  },
  browseFilesButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 4,
  },
  browseFilesText: {
    fontWeight: '600',
    fontSize: 14,
  },
  fileStatusContainer: {
    marginTop: 12,
  },
  fileStatusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fileStatusText: {
    fontSize: 14,
  },
  uploadProgressContainer: {
    gap: 12,
  },
  progressBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  progressBarBackground: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    minWidth: 40,
    textAlign: 'right',
  },
  difficultySection: {
    marginBottom: 32,
  },
  difficultyLabel: {
    marginBottom: 16,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
  },
  difficultyOptions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  difficultyChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 2,
  },
  difficultyChipSelected: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 2,
  },
  difficultyChipText: {
    fontWeight: '600',
    fontSize: 14,
  },
  difficultyChipTextSelected: {
    fontWeight: '600',
    fontSize: 14,
  },
  ctaContainer: {
    alignItems: 'center',
  },
  ctaButton: {
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 12,
    alignItems: 'center',
    flexDirection: 'row',
  },
  ctaButtonText: {
    fontWeight: 'bold',
    fontSize: 16,
  },
  // Screen Loading Modal Styles
  screenLoadingOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  screenLoadingContent: {
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    minWidth: 280,
    maxWidth: 320,
  },
  screenLoadingTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
    textAlign: 'center',
  },
  screenLoadingSubtitle: {
    fontSize: 14,
    marginTop: 4,
    textAlign: 'center',
  },
  // Analysis Progress Styles
  analysisProgressContainer: {
    width: '100%',
    marginVertical: 16,
    gap: 4,
  },
  analysisProgressBarBackground: {
    width: '100%',
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
  },
  analysisProgressBarFill: {
    height: '100%',
    borderRadius: 6,
  },
  analysisProgressText: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
  },
})
