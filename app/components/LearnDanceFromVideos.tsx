import React, { useCallback, useState } from 'react'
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
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { TextField } from '@/components/TextField'
import { Button } from '@/components/Button'
import { MaterialIcons, FontAwesome } from '@expo/vector-icons'
import { getAnonymousDanceBreakdown, getDanceBreakdown, getAnonymousS3UploadUrl, getS3UploadUrl, uploadVideoToS3 } from '@/infra/api/endpoints/auth.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { getUserSessions } from '@/infra/api/endpoints/feed.api'
import { useLearningPlaygroundScreenName } from '@/utils/platformNavigation'
import { DanceBreakdownErrorModal } from './DanceBreakdownErrorModal'
import { useGuestAuth } from '@/hooks/useGuestAuth'
import { GuestSignupModal } from './GuestSignupModal'
import { Analytics } from '@/services/analytics'
import { getAsyncJobProgress, getAsyncJobStatusText } from '@/utils/asyncJobStatus'
import { delay } from '@/utils/delay'
import { clearPendingLinkImport, getPendingLinkImport, savePendingLinkImport } from '@/utils/pendingAsyncFlows'

const IMPORT_RECOVERY_INTERVAL_MS = 5_000
const IMPORT_RECOVERY_TIMEOUT_MS = 45_000
const PENDING_IMPORT_STALE_MS = 30 * 60 * 1000

const normalizeComparableVideoUrl = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed) return ''

  try {
    const url = new URL(trimmed)
    const hostname = url.hostname.replace(/^www\./, '').toLowerCase()
    const pathname = url.pathname.replace(/\/+$/, '').toLowerCase()

    if (hostname === 'youtu.be') {
      return `youtube:${pathname.replace(/^\/+/, '')}`
    }

    if (hostname.includes('youtube.com')) {
      const videoId = url.searchParams.get('v')
      if (videoId) return `youtube:${videoId}`

      const shortsMatch = pathname.match(/\/shorts\/([^/]+)/)
      if (shortsMatch?.[1]) return `youtube:${shortsMatch[1]}`
    }

    if (hostname.includes('instagram.com')) {
      return `instagram:${pathname}`
    }

    return `${hostname}${pathname}`
  } catch {
    return trimmed.toLowerCase()
  }
}

const extractSessionId = (session: any) => {
  const sessionId = session?._id || session?.id || session?.sessionId
  return typeof sessionId === 'string' && sessionId.trim() ? sessionId.trim() : null
}

const extractSessionSourceUrl = (session: any) => {
  const sourceUrl =
    session?.metadata?.original_url ||
    session?.metadata?.originalUrl ||
    session?.metadata?.video_url ||
    session?.metadata?.videoUrl ||
    session?.video_url ||
    session?.videoUrl
  return typeof sourceUrl === 'string' && sourceUrl.trim() ? sourceUrl.trim() : null
}

const extractSessionPlayableVideoUrl = (session: any) => {
  const playableUrl =
    session?.playable_video_url ||
    session?.playableVideoUrl ||
    session?.processed_video_url ||
    session?.processedVideoURL ||
    session?.processedVideoUrl ||
    session?.metadata?.playableUrl ||
    session?.metadata?.playable_url

  return typeof playableUrl === 'string' && playableUrl.trim() ? playableUrl.trim() : null
}

const findImportedSessionByUrl = (sessions: any[], sourceUrl: string) => {
  const normalizedSourceUrl = normalizeComparableVideoUrl(sourceUrl)
  if (!normalizedSourceUrl) return null

  const sortedSessions = [...sessions].sort((a, b) => {
    const aTime = new Date(a?.createdAt || a?.created_at || 0).getTime()
    const bTime = new Date(b?.createdAt || b?.created_at || 0).getTime()
    return bTime - aTime
  })

  return sortedSessions.find((session) => {
    const candidateUrl = extractSessionSourceUrl(session)
    if (!candidateUrl) return false
    return normalizeComparableVideoUrl(candidateUrl) === normalizedSourceUrl
  }) ?? null
}

export const LearnDanceFromVideos: React.FC = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const getLearningPlaygroundScreen = useLearningPlaygroundScreenName()
  const { isGuest } = useGuestAuth()
  
  // State for dance learning features
  const [videoUrl, setVideoUrl] = useState("")
  const [selectedDifficulty, setSelectedDifficulty] = useState("beginner")
  const [loading, setLoading] = useState(false)
  const [selectedVideo, setSelectedVideo] = useState<any>(null)
  const [uploadMode, setUploadMode] = useState<'url' | 'file' | 'instagram' | 'youtube'>('url')
  const [uploadingVideo, setUploadingVideo] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string>('')
  const [screenLoading, setScreenLoading] = useState(false)
  const [analysisProgress, setAnalysisProgress] = useState(0)
  const [analysisMessageIndex, setAnalysisMessageIndex] = useState(0)
  const [jobStatusText, setJobStatusText] = useState('')
  const [showErrorModal, setShowErrorModal] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [showGuestModal, setShowGuestModal] = useState(false)
  
  // Modal state for URL input
  const [showUrlModal, setShowUrlModal] = useState(false)
  const [modalPlatform, setModalPlatform] = useState<'instagram' | 'youtube'>('youtube')
  const [modalUrl, setModalUrl] = useState('')

  const navigateToImportedSession = useCallback((sessionId: string, playableVideoUrl: string) => {
    ;(navigation as any).navigate('VideoReel', {
      sessionId,
      enablePracticeMode: true,
      analyzedVideoUrl: playableVideoUrl,
      fromScreen: 'LearnDanceFromVideos',
    })
  }, [navigation])

  const recoverImportedSession = useCallback(async (
    token: string,
    sourceUrl: string,
    options?: {
      maxWaitMs?: number
      onProgress?: (message: string) => void
    },
  ) => {
    const deadline = Date.now() + (options?.maxWaitMs ?? IMPORT_RECOVERY_TIMEOUT_MS)

    while (Date.now() <= deadline) {
      const response = await getUserSessions(token)
      const sessions = Array.isArray(response.data) ? response.data : []
      const matchedSession = findImportedSessionByUrl(sessions, sourceUrl)
      const sessionId = extractSessionId(matchedSession)
      const playableVideoUrl = extractSessionPlayableVideoUrl(matchedSession)

      if (sessionId && playableVideoUrl) {
        return {
          sessionId,
          playableVideoUrl,
        }
      }

      if (Date.now() + IMPORT_RECOVERY_INTERVAL_MS > deadline) {
        break
      }

      options?.onProgress?.('Import still processing. Checking for your new session...')
      await delay(IMPORT_RECOVERY_INTERVAL_MS)
    }

    return null
  }, [])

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

  const getErrorMessageFromResponse = (errorData: any): string => {
    if (!errorData) return "We couldn't analyze this video"
    if (typeof errorData.detail === 'string' && errorData.detail.trim()) return errorData.detail
    if (typeof errorData.message === 'string' && errorData.message.trim()) return errorData.message
    if (typeof errorData.error_message === 'string' && errorData.error_message.trim()) return errorData.error_message
    return "We couldn't analyze this video"
  }

  useFocusEffect(
    useCallback(() => {
      let isActive = true

      const restorePendingImport = async () => {
        const pendingImport = getPendingLinkImport()
        if (!pendingImport) return

        if (Date.now() - pendingImport.updatedAt > PENDING_IMPORT_STALE_MS) {
          clearPendingLinkImport()
          return
        }

        const token = await getToken()
        if (!token) return

        try {
          setLoading(true)
          setScreenLoading(true)
          setAnalysisProgress((current) => Math.max(current, 25))
          setJobStatusText('Checking whether your imported video is ready...')

          const recoveredSession = await recoverImportedSession(token, pendingImport.sourceUrl, {
            maxWaitMs: 12_000,
            onProgress: (message) => {
              if (!isActive) return
              setAnalysisProgress((current) => Math.max(current, 40))
              setJobStatusText(message)
            },
          })

          if (!isActive || !recoveredSession) {
            return
          }

          clearPendingLinkImport()
          setAnalysisProgress(100)
          setJobStatusText('Import ready')
          navigateToImportedSession(recoveredSession.sessionId, recoveredSession.playableVideoUrl)
        } catch (error) {
          // best-effort recovery; the user can continue normally if this check fails
        } finally {
          if (!isActive) return

          setTimeout(() => {
            if (!isActive) return
            setLoading(false)
            setScreenLoading(false)
            setAnalysisProgress(0)
            setAnalysisMessageIndex(0)
            setJobStatusText('')
          }, 400)
        }
      }

      void restorePendingImport()

      return () => {
        isActive = false
      }
    }, [navigateToImportedSession, recoverImportedSession]),
  )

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

  // Handle guest navigation restrictions
  const handleGuestRestriction = () => {
    if (isGuest) {
      setShowGuestModal(true)
      return true
    }
    return false
  }

  // Handle platform selection
  const handlePlatformSelection = (platform: 'file' | 'instagram' | 'youtube') => {
    if (handleGuestRestriction()) return

    if (platform === 'file') {
      // Track video upload button click
      Analytics.videoUploadClick('learn_dance_gallery')
      handleVideoPicker()
    } else {
      // Track link upload button click
      Analytics.linkUploadClick(platform)
      setModalPlatform(platform)
      setShowUrlModal(true)
      setModalUrl('')
    }
  }

  // Handle modal URL submission
  const handleModalUrlSubmit = () => {
    if (!modalUrl.trim()) {
      Alert.alert("Error", "Please enter a video URL")
      return
    }

    if (!validateVideoUrl(modalUrl)) {
      Alert.alert("Invalid URL", `Please enter a valid ${modalPlatform} video URL`)
      return
    }

    setVideoUrl(modalUrl)
    setUploadMode(modalPlatform)
    setShowUrlModal(false)
    setModalUrl('')
  }

  // Handle modal close
  const handleModalClose = () => {
    setShowUrlModal(false)
    setModalUrl('')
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
        setSelectedVideo(video)
        setVideoUrl('')
        setUploadMode('file')

        await uploadVideoToS3Flow({
          uri: video.uri,
          name: `video_${Date.now()}.mp4`,
          type: 'video/mp4',
          size: (video as any).fileSize || 25 * 1024 * 1024,
        })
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

  // Upload video to S3
  const uploadVideoToS3Flow = async (videoFile: any) => {
    let progressInterval: NodeJS.Timeout | null = null
    const uploadStartTime = Date.now()

    try {
      setUploadingVideo(true)
      progressInterval = simulateUploadProgress()

      const token = await getToken()
      if (!token) {
        Alert.alert("Error", "Please log in to use this feature")
        return
      }

      // Calculate file size
      const fileSizeMB = calculateFileSizeMB(videoFile.size)
      const fileSizeBytes = videoFile.size
      const fileExtension = getFileExtension(videoFile.name)
      const contentType = `video/${fileExtension}`

      // Track video upload start
      console.log('🔍 [VideoUpload] Upload starting, fileSize:', fileSizeBytes)
      Analytics.videoUploadStart(fileSizeBytes)

      // Get S3 upload URL
      const uploadUrlResponse = await getS3UploadUrl(token, {
        file_extension: fileExtension,
        content_type: contentType,
        file_size_mb: fileSizeMB,
        original_filename: videoFile.name,
      })

      if (!uploadUrlResponse.data.upload_url) {
        throw new Error('Failed to get upload URL')
      }

      // Read the file as binary data
      const response = await fetch(videoFile.uri)
      const videoBlob = await response.blob()

      // Upload video to S3
      const uploadResponse = await uploadVideoToS3(
        uploadUrlResponse.data.upload_url,
        videoBlob,
        contentType
      )

      if (!uploadResponse.ok) {
        throw new Error('Failed to upload video to S3')
      }

      // Track upload success
      const uploadTimeMs = Date.now() - uploadStartTime
      console.log('🔍 [VideoUpload] Upload success, fileSize:', fileSizeBytes, 'uploadTime:', uploadTimeMs)
      Analytics.videoUploadSuccess(fileSizeBytes, uploadTimeMs)

      // Complete the progress and set the uploaded video URL
      setUploadProgress(100)
      setUploadedVideoUrl(uploadUrlResponse.data.file_url)
      
      // Small delay to show 100% completion
      setTimeout(() => {
        Alert.alert("Success", "Video uploaded successfully! You can now analyze it.")
      }, 500)
      
    } catch (error: any) {
      console.error('Video upload error:', error)
      // Track upload failure
      const fileSizeBytes = videoFile.size
      const errorMsg = error.response?.data?.message || error.message || "Failed to upload video"
      console.log('🔍 [VideoUpload] Upload failed, error:', errorMsg, 'fileSize:', fileSizeBytes)
      Analytics.videoUploadFailed(errorMsg, fileSizeBytes)

      Alert.alert(
        "Upload Failed",
        errorMsg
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
    if (handleGuestRestriction()) return
    
    let videoUrlToAnalyze = ''
    let progressInterval: NodeJS.Timeout | null = null
    let messageInterval: NodeJS.Timeout | null = null
    let isSessionImportFlow = false
    let authToken: string | null = null
    
    // Determine which video URL to use
    if (uploadMode === 'url' || uploadMode === 'instagram' || uploadMode === 'youtube') {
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
    setJobStatusText('')
    const intervals = simulateAnalysisProgress()
    progressInterval = intervals.progressInterval
    messageInterval = intervals.messageInterval

    // Track link upload start (only for URL mode, not file uploads)
    if (uploadMode === 'url' || uploadMode === 'instagram' || uploadMode === 'youtube') {
      console.log('🔍 [LinkUpload] calling Analytics.linkUploadStart:', videoUrlToAnalyze)
      Analytics.linkUploadStart(videoUrlToAnalyze)
    } else {
      console.log('🔍 [LinkUpload] skipping linkUploadStart - file mode')
    }

    try {
      authToken = await getToken()
      if (!authToken) {
        Alert.alert("Error", "Please log in to use this feature")
        setLoading(false)
        return
      }
      
      // Check if this is a YouTube/Instagram URL to determine API parameters
      const isYouTubeOrInstagram = uploadMode === 'youtube' || uploadMode === 'instagram'
      isSessionImportFlow = isYouTubeOrInstagram

      if (isYouTubeOrInstagram) {
        savePendingLinkImport({
          sourceUrl: videoUrlToAnalyze,
          platform: uploadMode,
          difficulty: selectedDifficulty,
        })
        setJobStatusText('Importing video and creating session...')
        setAnalysisProgress((current) => Math.max(current, 15))
      }
      
      const response = await getDanceBreakdown(authToken, {
        video_url: videoUrlToAnalyze,
        mode: isYouTubeOrInstagram ? "auto" : "manual",
        target_difficulty: selectedDifficulty,
        create_session_only: isYouTubeOrInstagram // NEW: Set to true for YouTube/Instagram URLs
      }, {
        onStatusChange: (job) => {
          setAnalysisProgress((current) => Math.max(current, getAsyncJobProgress(job.status)))
          setJobStatusText(getAsyncJobStatusText(job.status))
        },
        requestTimeoutMs: isYouTubeOrInstagram ? 90_000 : 30_000,
      })

      const responseData = response.data || {}
      const hasSessionId = typeof responseData.session_id === 'string' && responseData.session_id.trim().length > 0
      const hasPlayableVideoUrl = typeof responseData.playable_video_url === 'string' && responseData.playable_video_url.trim().length > 0

      // Defensive validation for create_session_only flow:
      // do not navigate unless both session_id and playable_video_url are present.
      const isValidSessionOnlyResponse = isYouTubeOrInstagram
        ? response.status === 200 && hasSessionId && hasPlayableVideoUrl
        : response.status === 200 && !!responseData.success

      if (isValidSessionOnlyResponse) {
        clearPendingLinkImport()

        // Track link upload success (only for URL mode)
        if (uploadMode === 'url' || uploadMode === 'instagram' || uploadMode === 'youtube') {
          Analytics.linkUploadSuccess(videoUrlToAnalyze)
        }

        // Complete the progress
        setAnalysisProgress(100)
        
        // Small delay to show completion before navigation
        setTimeout(() => {
          // Navigate to VideoReelScreen with appropriate parameters based on URL type
          if (isYouTubeOrInstagram) {
            navigateToImportedSession(responseData.session_id, responseData.playable_video_url)
          } else {
            // OLD: For file uploads - navigate with breakdown data (backward compatibility)
            ;(navigation as any).navigate('VideoReel', {
              breakdownData: responseData,
              enablePracticeMode: true,
              analyzedVideoUrl: responseData.playable_video_url,
              fromScreen: 'LearnDanceFromVideos'
            })
          }
        }, 800)
      } else {
        // Track link upload failure (only for URL mode)
        const parsedResponseError = getErrorMessageFromResponse(responseData)
        const invalidResponseError = isYouTubeOrInstagram && parsedResponseError === "We couldn't analyze this video"
          ? "Service is temporarily unavailable. Please try again."
          : parsedResponseError

        if (isYouTubeOrInstagram) {
          clearPendingLinkImport()
        }

        if (uploadMode === 'url' || uploadMode === 'instagram' || uploadMode === 'youtube') {
          Analytics.linkUploadFailed(invalidResponseError, videoUrlToAnalyze)
        }

        setErrorMessage(invalidResponseError)
        setShowErrorModal(true)
      }
    } catch (error: any) {
      console.error("Dance breakdown error:", error)

      const statusCode = error?.response?.status
      const responseErrorMessage = getErrorMessageFromResponse(error?.response?.data)

      let errorMsg = responseErrorMessage
      if (!errorMsg || errorMsg === "We couldn't analyze this video") {
        if (statusCode === 503) {
          errorMsg = "Service is temporarily unavailable. Please try again."
        } else if (isSessionImportFlow && error?.code === 'ECONNABORTED') {
          setAnalysisProgress((current) => Math.max(current, 35))
          setJobStatusText('Import still processing. Checking for your new session...')

          if (authToken) {
            try {
              const recoveredSession = await recoverImportedSession(authToken, videoUrlToAnalyze, {
                onProgress: (message) => {
                  setAnalysisProgress((current) => Math.max(current, 45))
                  setJobStatusText(message)
                },
              })

              if (recoveredSession) {
                clearPendingLinkImport()
                Analytics.linkUploadSuccess(videoUrlToAnalyze)
                setAnalysisProgress(100)

                setTimeout(() => {
                  navigateToImportedSession(recoveredSession.sessionId, recoveredSession.playableVideoUrl)
                }, 800)
                return
              }
            } catch (recoveryError) {
              console.error('Import recovery check failed:', recoveryError)
            }
          }

          errorMsg = "Import is still processing in the background. You can leave this screen and come back shortly to resume."
        } else if (error.message) {
          errorMsg = error.message
        }
      }

      if (isSessionImportFlow && error?.code !== 'ECONNABORTED') {
        clearPendingLinkImport()
      }

      // Track link upload failure (only for URL mode)
      if (uploadMode === 'url' || uploadMode === 'instagram' || uploadMode === 'youtube') {
        Analytics.linkUploadFailed(errorMsg, videoUrlToAnalyze)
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
        setJobStatusText('')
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
              {jobStatusText || analysisMessages[analysisMessageIndex]}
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

      {/* URL Input Modal */}
      <Modal
        visible={showUrlModal}
        transparent={true}
        animationType="slide"
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.colors.background }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                Enter {modalPlatform === 'instagram' ? 'Instagram' : 'YouTube'} URL
              </Text>
              <TouchableOpacity onPress={handleModalClose} style={styles.modalCloseButton}>
                <MaterialIcons name="close" size={24} color={theme.colors.text} />
              </TouchableOpacity>
            </View>
            
            <View style={styles.modalBody}>
              {/* <Text style={[styles.modalDescription, { color: theme.colors.textDim }]}>
                Paste the {modalPlatform === 'instagram' ? 'Instagram' : 'YouTube'} video URL below
              </Text>
               */}
              <TextField
                placeholder={`${modalPlatform === 'instagram' ? 'Instagram' : 'YouTube'} video URL...`}
                value={modalUrl}
                onChangeText={setModalUrl}
                containerStyle={styles.modalInput}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                autoComplete="url"
                textContentType="URL"
                multiline={false}
              />
            </View>
            
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.modalCancelButton, { backgroundColor: theme.colors.palette.neutral300 }]}
                onPress={handleModalClose}
              >
                <Text style={[styles.modalCancelText, { color: theme.colors.text }]}>
                  Cancel
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.modalSubmitButton, { backgroundColor: theme.colors.tint }]}
                onPress={handleModalUrlSubmit}
              >
                <Text style={[styles.modalSubmitText, { color: theme.colors.palette.neutral100 }]}>
                  Add Link
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Learn Dance from Videos Section */}
        
          {/* Section Header */}
          

          {/* Main Card Container */}
          <View style={[styles.mainCardContainer, { backgroundColor: theme.colors.background, borderColor: theme.colors.background }]}>
            {/* Video Source Section */}
          <View style={styles.learnSectionHeader}>
            <Text style={[styles.learnSectionTitle, { color: theme.colors.text }]}>
              Learn Dance from Videos
            </Text>
           
          </View>
            <View style={styles.videoSourceSection}>
              {/* <View style={styles.videoSourceHeader}>
                <View style={[styles.videoSourceIcon, { backgroundColor: theme.colors.tint + '20' }]}>
                  <MaterialIcons name="play-arrow" size={16} color={theme.colors.tint} />
                </View>
                <Text style={[styles.learnSectionSubtitle, { color: theme.colors.textDim }]}>
                   Get step-by-step breakdowns of your favorite dance videos
                </Text>
                
              </View> */}
              
              {/* Three Tile Layout */}
              <View style={styles.threeTileContainer}>
                {/* Add Video Tile */}
                {/* <TouchableOpacity
                  style={[styles.videoTile, { backgroundColor: theme.colors.background }]}
                  onPress={() => handlePlatformSelection('file')}
                  disabled={uploadingVideo}
                >
                  <MaterialIcons name="video-call" size={32} color={theme.colors.text} />
                  <Text style={[styles.tileTitle, { color: theme.colors.text }]}>
                    Add 
                  </Text>
                  <Text style={[styles.tileSubtitle, { color: theme.colors.textDim }]}>
                    from device
                  </Text>
                </TouchableOpacity> */}

                {/* Instagram Tile */}
                <TouchableOpacity
                  style={[styles.videoTile, { backgroundColor: theme.colors.background }]}
                  onPress={() => handlePlatformSelection('instagram')}
                >
                  <FontAwesome name="instagram" size={32} color={theme.colors.text} />
                  <Text style={[styles.tileTitle, { color: theme.colors.text }]}>
                    Instagram
                  </Text>
                  <Text style={[styles.tileSubtitle, { color: theme.colors.textDim }]}>
                    URL
                  </Text>
                </TouchableOpacity>

                {/* YouTube Tile */}
                <TouchableOpacity
                  style={[styles.videoTile, { backgroundColor: theme.colors.background }]}
                  onPress={() => handlePlatformSelection('youtube')}
                >
                  <FontAwesome name="youtube-play" size={32} color={theme.colors.text} />
                  <Text style={[styles.tileTitle, { color: theme.colors.text }]}>
                    YouTube
                  </Text>
                  <Text style={[styles.tileSubtitle, { color: theme.colors.textDim }]}>
                    URL
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Selected Video Status */}
              {(uploadMode === 'file' || uploadMode === 'instagram' || uploadMode === 'youtube') && (
                <View style={styles.fileStatusContainer}>
                  {uploadMode === 'file' && uploadingVideo ? (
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
                  ) : uploadMode === 'file' && uploadedVideoUrl ? (
                    <View style={styles.fileStatusItem}>
                      <MaterialIcons name="check-circle" size={16} color={theme.colors.tint} />
                      <Text style={[styles.fileStatusText, { color: theme.colors.textDim }]}>
                        Video uploaded successfully!
                      </Text>
                    </View>
                  ) : uploadMode === 'file' && selectedVideo ? (
                    <View style={styles.fileStatusItem}>
                      <MaterialIcons name="videocam" size={16} color={theme.colors.textDim} />
                      <Text style={[styles.fileStatusText, { color: theme.colors.textDim }]}>
                        {selectedVideo.name} ({calculateFileSizeMB(selectedVideo.size)} MB)
                      </Text>
                    </View>
                  ) : (uploadMode === 'instagram' || uploadMode === 'youtube') && videoUrl ? (
                    <View style={styles.fileStatusItem}>
                      <MaterialIcons name="check-circle" size={16} color={theme.colors.tint} />
                      <Text style={[styles.fileStatusText, { color: theme.colors.textDim }]}>
                        {uploadMode === 'instagram' ? 'Instagram' : 'YouTube'} URL ready for analysis
                      </Text>
                    </View>
                  ) : null}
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
                style={[styles.ctaButton, { backgroundColor: theme.colors.palette.neutral900 }]}
                textStyle={[styles.ctaButtonText, { color: theme.colors.palette.neutral100 }]}
                RightAccessory={loading ? () => (
                  <ActivityIndicator size="small" color="white" style={{ marginLeft: 8 }} />
                ) : () => (
                  <MaterialIcons name="arrow-forward" size={16} color={theme.colors.palette.neutral100} style={{ marginLeft: 8 }} />
                )}
              />
            </View>

            {/* Instructions Section */}
            <View style={[styles.instructionsContainer, { 
              borderColor: theme.colors.tint,
              backgroundColor: theme.isDark
                ? 'rgba(255, 255, 255, 0.05)' 
                : 'rgba(0, 0, 0, 0.03)',
            }]}>
              <Text style={[styles.instructionsTitle, { color: theme.colors.text }]}>
                How to use
              </Text>
              <View style={styles.instructionsList}>
                <View style={styles.instructionItem}>
                  <MaterialIcons name="check-circle" size={16} color={theme.colors.tint} style={styles.instructionIcon} />
                  <Text style={[styles.instructionText, { color: theme.colors.textDim }]}>
                    Add Instagram/YouTube link.
                  </Text>
                </View>
                <View style={styles.instructionItem}>
                  <MaterialIcons name="check-circle" size={16} color={theme.colors.tint} style={styles.instructionIcon} />
                  <Text style={[styles.instructionText, { color: theme.colors.textDim }]}>
                    Click Get Dance Breakdown.
                  </Text>
                </View>
                <View style={styles.instructionItem}>
                  <MaterialIcons name="check-circle" size={16} color={theme.colors.tint} style={styles.instructionIcon} />
                  <Text style={[styles.instructionText, { color: theme.colors.textDim }]}>
                    Get steps and magic tools to learn and practice
                  </Text>
                </View>
              </View>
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

      {/* Guest Signup Modal */}
      <GuestSignupModal
        visible={showGuestModal}
        onClose={() => setShowGuestModal(false)}
        message="Sign up or log in to learn dance from videos!"
      />
    </>
  )
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  learnSectionContainer: {
    // Container for the entire section
  },
  learnSectionHeader: {
    marginBottom: 4,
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
    padding: 10,
    marginBottom: 10,
  },
  videoSourceSection: {
    marginBottom: 20,
  },
  videoSourceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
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
  // Instructions Section Styles
  instructionsContainer: {
    marginTop: 24,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
    textAlign: 'center',
  },
  instructionsList: {
    gap: 12,
    alignItems: 'center',
    width: '100%',
  },
  instructionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    justifyContent: 'center',
    maxWidth: '90%',
  },
  instructionIcon: {
    marginTop: 2,
  },
  instructionText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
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
  // Three Tile Layout Styles
  threeTileContainer: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  videoTile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    minHeight: 100,
    gap: 4,
    // Shadow and elevation for iOS and Android
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3, // Android elevation
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)', // Subtle border for better definition
  },
  tileTitle: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  tileSubtitle: {
    fontSize: 12,
    textAlign: 'center',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalContent: {
    borderRadius: 16,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalCloseButton: {
    padding: 4,
  },
  modalBody: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 16,
  },
  modalDescription: {
    fontSize: 14,
    textAlign: 'center',
  },
  modalInput: {
    marginBottom: 0,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  modalCancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 16,
    fontWeight: '600',
  },
  modalSubmitButton: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubmitText: {
    fontSize: 16,
    fontWeight: '600',
  },
})
