import React, { useState, useRef, useEffect } from 'react'
import { View, StyleSheet, Alert, Text, TouchableOpacity, ActivityIndicator, Platform, ScrollView, FlatList, Modal, ToastAndroid, useWindowDimensions, Dimensions } from 'react-native'
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native'
import { Screen } from '@/components/Screen'
import { useAppTheme } from '@/theme/context'
import { Icon } from '@/components/Icon'
import { MaterialIcons } from '@expo/vector-icons'
import { Video, ResizeMode } from 'expo-av'
import * as ImagePicker from 'expo-image-picker'
import { Button } from '@/components/Button'
import * as tokenStorage from '@/infra/storage/tokenStorage'
import { ChallengeResultsScreen } from './ChallengeResultsScreen'
import { AnimatedLoadingScreen } from '@/components/AnimatedLoadingScreen'
import { getDanceBreakdown } from '@/infra/api/endpoints/auth.api'
import { AsyncJobTimeoutError } from '@/infra/api/asyncJobs'
import { ChallengeSubmissionResponse, challengeAPI, isChallengeAnalysisPending } from '@/infra/api/endpoints/challenge.api'
import { VideoDimensions } from '@/utils/videoHelpers'
import { VideoPlayer } from '@/components/VideoPlayer.native'
import { useLearningPlaygroundScreenName } from '@/utils/platformNavigation'
import { getAsyncJobProgress, getAsyncJobStatusText } from '@/utils/asyncJobStatus'
import { buildChallengeAnalysisResult, mergeChallengeSubmissionAnalysis } from '@/utils/challengeSubmission'

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window')

// Helper function to get optimal modal size for challenge record screen videos
const getChallengeRecordVideoModalStyle = (videoDimensions?: VideoDimensions) => {
  if (!videoDimensions) {
    // Fallback to default modal sizing
    return {
      width: SCREEN_WIDTH * 0.9,
      height: SCREEN_HEIGHT * 0.7,
    }
  }

  const { width: videoWidth, height: videoHeight, orientation } = videoDimensions
  const aspectRatio = videoWidth / videoHeight
  
  // Calculate modal size based on screen dimensions
  const maxModalWidth = SCREEN_WIDTH * 0.9
  const maxModalHeight = SCREEN_HEIGHT * 0.8
  
  let modalWidth: number
  let modalHeight: number
  
  if (orientation === 'portrait') {
    // For portrait challenge videos, prioritize fitting within screen height
    modalHeight = Math.min(maxModalHeight, SCREEN_HEIGHT * 0.75)
    modalWidth = modalHeight * aspectRatio
    
    // Ensure width doesn't exceed screen bounds
    if (modalWidth > maxModalWidth) {
      modalWidth = maxModalWidth
      modalHeight = modalWidth / aspectRatio
    }
  } else if (orientation === 'landscape') {
    // For landscape challenge videos, prioritize fitting within screen width
    modalWidth = Math.min(maxModalWidth, SCREEN_WIDTH * 0.85)
    modalHeight = modalWidth / aspectRatio
    
    // Ensure height doesn't exceed screen bounds
    if (modalHeight > maxModalHeight) {
      modalHeight = maxModalHeight
      modalWidth = modalHeight * aspectRatio
    }
  } else {
    // Square challenge videos - use balanced sizing
    const size = Math.min(maxModalWidth, maxModalHeight, SCREEN_WIDTH * 0.8)
    modalWidth = size
    modalHeight = size
  }
  
  return {
    width: Math.round(modalWidth),
    height: Math.round(modalHeight),
  }
}

interface Challenge {
  _id: string
  title: string
  description: string
  demoVideoURL?: string
  demoDimensions?: VideoDimensions
  totalSubmissions?: number
  averageScore?: number
  endTime?: string
  difficulty?: string
  scoringCriteria?: {
    balance?: number
    rhythm?: number
    smoothness?: number
    creativity?: number
  }
  stats?: {
    participants: number
    averageScore: number
    timeRemaining: string
  }
}

type Submission = ChallengeSubmissionResponse

type ChallengeRecordRouteProp = RouteProp<{
  ChallengeRecord: { challenge?: Challenge }
}, 'ChallengeRecord'>

// Helper function to calculate time remaining
const getTimeRemaining = (endTime: string) => {
  try {
    const endDate = new Date(endTime)
    const now = new Date()
    const diffTime = endDate.getTime() - now.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    
    if (diffDays <= 0) {
      return "Expired"
    } else if (diffDays === 1) {
      return "1 day left"
    } else {
      return `${diffDays} days left`
    }
  } catch (error) {
    return "Unknown"
  }
}

// Toast function
const showToast = (message: string) => {
  if (Platform.OS === 'android') {
    ToastAndroid.show(message, ToastAndroid.SHORT)
  } else {
    Alert.alert('Info', message)
  }
}

export const ChallengeRecordScreen = () => {
  const { theme, themed } = useAppTheme()
  const navigation = useNavigation()
  const getLearningPlaygroundScreen = useLearningPlaygroundScreenName()
  const route = useRoute<ChallengeRecordRouteProp>()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  const isMobile = width < 768
  const isTablet = width >= 768 && width < 1024
  const [selectedVideo, setSelectedVideo] = useState<any>(null)
  const [uploading, setUploading] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<any>(null)
  const [showResults, setShowResults] = useState(false)
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | null>(null)
  const videoRef = useRef<Video>(null)

  // Submissions state
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [loadingSubmissions, setLoadingSubmissions] = useState(false)
  const [submissionsError, setSubmissionsError] = useState<string | null>(null)

  // Video preview modal state - Simplified with VideoPlayer component
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null)
  const [previewVideoTitle, setPreviewVideoTitle] = useState<string>('')
  const [previewVideoDimensions, setPreviewVideoDimensions] = useState<VideoDimensions | undefined>(undefined)
  const [modalVideoError, setModalVideoError] = useState(false)
  const [modalVideoLoading, setModalVideoLoading] = useState(true)
  const [videoError, setVideoError] = useState(false)
  const [videoLoading, setVideoLoading] = useState(true)
  const previewVideoRef = useRef<Video>(null)
  const [showAlreadySubmittedModal, setShowAlreadySubmittedModal] = useState(false)

  // Breakdown functionality state
  const [breakdownLoading, setBreakdownLoading] = useState(false)
  const [screenLoading, setScreenLoading] = useState(false)
  const [analysisProgress, setAnalysisProgress] = useState(0)
  const [analysisMessageIndex, setAnalysisMessageIndex] = useState(0)
  const [jobStatusText, setJobStatusText] = useState('')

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

  // Get challenge data from route params
  const challengeData = route.params?.challenge || {
    _id: "688b1d4b0530c43b55cb76e5",
    title: "Salsa Challenge 2024",
    description: "Show off your salsa moves!",
    stats: {
      participants: 1247,
      averageScore: 78,
      timeRemaining: "2 days left"
    }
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

  // Handle breakdown functionality
  const handleBreakdown = async () => {
    if (!challengeData.demoVideoURL) {
      Alert.alert('Error', 'No challenge video available for breakdown')
      return
    }

    let progressInterval: NodeJS.Timeout | null = null
    let messageInterval: NodeJS.Timeout | null = null
    
    setBreakdownLoading(true)
    setScreenLoading(true)
    setJobStatusText('')
    const intervals = simulateAnalysisProgress()
    progressInterval = intervals.progressInterval
    messageInterval = intervals.messageInterval
    
    try {
      const token = await tokenStorage.getToken()
      if (!token) {
        Alert.alert("Error", "Please log in to use this feature")
        setBreakdownLoading(false)
        return
      }
      
      const response = await getDanceBreakdown(token, {
        video_url: challengeData.demoVideoURL,
        mode: "manual",
        target_difficulty: "beginner"
      }, {
        onStatusChange: (job) => {
          setAnalysisProgress((current) => Math.max(current, getAsyncJobProgress(job.status)))
          setJobStatusText(getAsyncJobStatusText(job.status))
        },
      })
      
      if (response.data.success) {
        // Complete the progress
        setAnalysisProgress(100)
        
        // Small delay to show completion before navigation
        setTimeout(() => {
          // Navigate to VideoReelScreen with breakdown data and practice mode enabled
          ;(navigation as any).navigate('VideoReel', { 
            breakdownData: response.data, 
            enablePracticeMode: true,
            analyzedVideoUrl: challengeData.demoVideoURL,
            fromScreen: 'ChallengeRecord'
          })
        }, 800)
      } else {
        Alert.alert("Analysis Failed", response.data.error_message || "Failed to analyze the video")
      }
    } catch (error: any) {
      console.error("Dance breakdown error:", error)
      setJobStatusText('')
      Alert.alert(
        "Analysis Failed", 
        error.response?.data?.message || error.message || "Failed to analyze the video"
      )
    } finally {
      // Clean up intervals
      if (progressInterval) clearInterval(progressInterval)
      if (messageInterval) clearInterval(messageInterval)
      
      setTimeout(() => {
        setBreakdownLoading(false)
        setScreenLoading(false)
        setAnalysisProgress(0)
        setAnalysisMessageIndex(0)
        setJobStatusText('')
      }, 1000)
    }
  }

  // Transform API challenge data to match expected format
  const transformedChallengeData = {
    _id: challengeData._id,
    title: challengeData.title,
    description: challengeData.description,
    stats: {
      participants: challengeData.totalSubmissions || 0,
      averageScore: challengeData.averageScore || 0,
      timeRemaining: challengeData.endTime ? getTimeRemaining(challengeData.endTime) : "Unknown"
    }
  }

  // Fetch public submissions
  const fetchSubmissions = async () => {
    try {
      setLoadingSubmissions(true)
      setSubmissionsError(null)
      
      const token = await tokenStorage.getToken()
      if (!token) {
        throw new Error('No authentication token found')
      }

      const response = await challengeAPI.getPublicSubmissions(token, challengeData._id)
      setSubmissions(response.submissions || [])
    } catch (error: any) {
      console.error('❌ Error fetching submissions:', error)
      console.error('❌ Error details:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
        url: error.config?.url
      })
      setSubmissionsError(error.message || 'Failed to load submissions')
    } finally {
      setLoadingSubmissions(false)
    }
  }

  // Load submissions on component mount
  useEffect(() => {
    fetchSubmissions()
  }, [challengeData._id])

  // Step 1: Get upload URL
  const getUploadUrl = async () => {
    try {
      const token = await tokenStorage.getToken()
      if (!token) {
        throw new Error('No authentication token found')
      }

      const fileSizeMB = selectedVideo.size / (1024 * 1024)
      const fileExtension = selectedVideo.name.split('.').pop() || 'mp4'

      return await challengeAPI.getChallengeUploadUrl(token, challengeData._id, {
        file_extension: fileExtension,
        content_type: selectedVideo.type,
        file_size_mb: fileSizeMB,
      })
    } catch (error) {
      console.error('Get upload URL error:', error)
      throw error
    }
  }

  // Step 2: Upload video to S3
  const uploadVideoToS3 = async (uploadUrl: string) => {
    try {
      // Fetch the video file as blob
      const response = await fetch(selectedVideo.uri)
      const blob = await response.blob()

      const uploadResponse = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': selectedVideo.type,
        },
        body: blob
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

      return await challengeAPI.submitUnifiedChallenge(token, challengeData._id, {
        video_file: fileUrl,
        metadata: {
          caption: "My dance challenge attempt!",
          tags: ["freestyle", "challenge", "dance"],
          location: "Unknown",
          isPublic: false,
          sharedToFeed: false,
          highlightText: "Check out my moves!"
        }
      })
    } catch (error: any) {
      console.error('Submit challenge error:', error)
      
      // Handle 400 response - already submitted
      if (error.response?.status === 400) {
        setShowAlreadySubmittedModal(true)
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

  const syncChallengeAnalysis = async (token: string, submission: ChallengeSubmissionResponse) => {
    const baseOptions = {
      totalTime: selectedVideo?.duration || 120,
      caloriesBurned: Math.floor(Math.random() * 200) + 50,
    }

    setAnalysisResult(buildChallengeAnalysisResult(submission, baseOptions))
    setShowResults(true)

    if (!isChallengeAnalysisPending(submission)) {
      return
    }

    try {
      const job = await challengeAPI.pollChallengeAnalysis(token, submission.analysis.analysisJobId!, {
        onStatusChange: (jobState) => {
          const mergedSubmission = mergeChallengeSubmissionAnalysis(submission, jobState)
          setAnalysisResult(buildChallengeAnalysisResult(mergedSubmission, baseOptions))
        },
      })

      let resolvedSubmission: ChallengeSubmissionResponse = mergeChallengeSubmissionAnalysis(submission, job)
      const scoreMissing = typeof resolvedSubmission.analysis?.score !== 'number'

      if (scoreMissing) {
        const refreshed = await challengeAPI.getPublicSubmissions(token, challengeData._id)
        setSubmissions(refreshed.submissions || [])

        const matchingSubmission = refreshed.submissions.find((item) => item._id === submission._id)
        if (matchingSubmission) {
          resolvedSubmission = matchingSubmission
        }
      }

      setAnalysisResult(buildChallengeAnalysisResult(resolvedSubmission, baseOptions))
    } catch (error: any) {
      if (error instanceof AsyncJobTimeoutError) {
        const timedOutSubmission = mergeChallengeSubmissionAnalysis(submission, error.job)
        setAnalysisResult(buildChallengeAnalysisResult(timedOutSubmission, baseOptions))
        return
      }

      const failedSubmission = {
        ...submission,
        analysis: {
          ...submission.analysis,
          status: 'failed',
          error: error.message || 'Failed to process submission analysis.',
        },
      } as ChallengeSubmissionResponse

      setAnalysisResult(buildChallengeAnalysisResult(failedSubmission, baseOptions))
    }
  }

  // Complete upload and analysis flow
  const uploadVideoForAnalysis = async () => {
    if (!selectedVideo) {
      Alert.alert('Error', 'Please select a video first')
      return
    }

    setUploading(true)
    setAnalyzing(false)
    setAnalysisResult(null)

    try {
      // Step 1: Get upload URL
      console.log('Step 1: Getting upload URL...')
      const uploadData = await getUploadUrl()
      console.log('Upload URL received:', uploadData.upload_url)

      // Step 2: Upload video to S3
      console.log('Step 2: Uploading video to S3...')
      await uploadVideoToS3(uploadData.upload_url)
      console.log('Video uploaded successfully')
      
      // Store the uploaded video URL for display in results
      setUploadedVideoUrl(uploadData.file_url)

      setUploading(false)
      setAnalyzing(true)

      const token = await tokenStorage.getToken()
      if (!token) {
        throw new Error('No authentication token found')
      }

      const submission = await submitChallengeForAnalysis(uploadData.file_url)
      setAnalyzing(false)

      await syncChallengeAnalysis(token, submission)
      
    } catch (error: any) {
      console.error('Upload/Analysis error:', error)
      
      let errorMessage = 'Failed to upload or analyze video'
      
      // Handle already submitted case
      if (error.message?.includes('Already submitted the entry')) {
        // Don't show alert for this case, modal is already shown
        setUploading(false)
        setAnalyzing(false)
        return
      }
      
      if (error.message?.includes('timeout') || error.message?.includes('longer than expected')) {
        errorMessage = 'Analysis is taking longer than expected. Your video has been uploaded and is being processed. You can check back later for results.'
      } else if (error.message?.includes('Network')) {
        errorMessage = 'Network connection lost. Please check your internet and try again.'
      } else {
        errorMessage = `Failed to upload or analyze video: ${error.message}`
      }
      
      Alert.alert('Error', errorMessage)
      setUploading(false)
      setAnalyzing(false)
    }
  }

  // Pick video from gallery
  const pickVideo = async () => {
    try {
      // Request permissions
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync()
      
      if (permissionResult.granted === false) {
        Alert.alert('Permission Required', 'Permission to access media library is required!')
        return
      }

      // Launch video picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: true,
        quality: 1,
        videoMaxDuration: 300, // 5 minutes max
      })

      if (!result.canceled && result.assets[0]) {
        const video = result.assets[0]
        setSelectedVideo({
          uri: video.uri,
          name: video.fileName || `challenge_${Date.now()}.mp4`,
          type: video.type || 'video/mp4',
          size: video.fileSize || 0,
          duration: video.duration || 0,
        })
        console.log('Video selected:', video)
      }
    } catch (error) {
      console.error('Video picker error:', error)
      Alert.alert('Error', 'Failed to pick video')
    }
  }

  // Reset everything
  const resetChallenge = () => {
    setSelectedVideo(null)
    setAnalysisResult(null)
    setShowResults(false)
    setUploadedVideoUrl(null)
  }

  // Share results
  const shareResults = () => {
    if (!analysisResult) return
    
    console.log('🔍 ShareResults - Data being passed:', {
      challengeData: transformedChallengeData,
      analysisResult,
      score: analysisResult.score,
      breakdown: analysisResult.breakdown
    })
    
    // Close the results modal first
    setShowResults(false)
    
    // Navigate to AddChallengeDetails screen
    setTimeout(() => {
      (navigation as any).navigate('AddChallengeDetails', {
        challengeData: transformedChallengeData,
        analysisResult
      })
    }, 100)
  }

  const handleCloseResults = () => {
    setShowResults(false)
    setAnalysisResult(null)
    setUploadedVideoUrl(null)
  }

  const handleVideoPreview = (videoUrl: string, title: string, videoDimensions?: VideoDimensions) => {
    setPreviewVideoUrl(videoUrl)
    setPreviewVideoTitle(title)
    setPreviewVideoDimensions(videoDimensions)
    setShowVideoModal(true)
    setModalVideoError(false)
    setModalVideoLoading(true)
  }

  const closeVideoModal = () => {
    setShowVideoModal(false)
    setPreviewVideoUrl(null)
    setPreviewVideoTitle('')
  }

  // Render submission card
  const renderSubmissionCard = ({ item }: { item: Submission }) => {
    const submissionPending = item.analysis?.status === 'queued' || item.analysis?.status === 'processing'
    const submissionVideoUrl = item.video?.url || ''

    return (
    <View style={[styles.submissionCard, {
      backgroundColor: theme.colors.palette.neutral200,
      width: isDesktop ? '31%' : '48%',
    }]}>
      <TouchableOpacity 
        style={styles.submissionVideoContainer}
        onPress={() => handleVideoPreview(submissionVideoUrl, `${item.userProfile.displayName}'s Submission`)}
      >
        {submissionVideoUrl && (submissionVideoUrl.includes('.mp4') || submissionVideoUrl.includes('.mov') || submissionVideoUrl.includes('.webm')) ? (
          <>
        <Video
              ref={previewVideoRef}
          source={{ uri: submissionVideoUrl }}
          style={styles.submissionVideo}
          resizeMode={ResizeMode.COVER}
          shouldPlay={false}
              isMuted={true}
              isLooping={false}
          useNativeControls={false}
              // iOS Safari compatibility
              shouldCorrectPitch={true}
              onError={() => setVideoError(true)}
              onLoadStart={() => setVideoLoading(true)}
              onLoad={() => setVideoLoading(false)}
            />
            {videoLoading && (
              <View style={styles.videoLoadingContainer}>
                <ActivityIndicator size="small" color={theme.colors.tint} />
              </View>
            )}
          </>
        ) : (
          <View style={[styles.videoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
            <Icon icon="view" size={20} color={theme.colors.textDim} />
            <Text style={[styles.placeholderText, { color: theme.colors.textDim }]}>Video Preview</Text>
          </View>
        )}
        <View style={styles.submissionVideoOverlay}>
          <Icon icon="view" size={20} color="#fff" />
        </View>
      </TouchableOpacity>
      
      <View style={styles.submissionInfo}>
        <View style={styles.submissionHeader}>
          <Text style={[styles.submissionUserName, { color: theme.colors.text }]}>
            {item.userProfile.displayName}
          </Text>
          <Text style={[styles.submissionScore, { color: theme.colors.tint }]}>
            {submissionPending ? getAsyncJobStatusText(item.analysis.status as any) : `${item.analysis?.score ?? '--'}/100`}
          </Text>
        </View>
        
        {submissionPending ? (
          <Text style={[styles.submissionStatLabel, { color: theme.colors.textDim, marginTop: 8 }]}>
            Analysis is running in the background.
          </Text>
        ) : (
          <View style={styles.submissionStats}>
            <View style={styles.submissionStat}>
              <Text style={[styles.submissionStatLabel, { color: theme.colors.textDim }]}>Balance</Text>
              <Text style={[styles.submissionStatValue, { color: theme.colors.text }]}>
                {item.analysis?.breakdown?.balance ?? '--'}%
              </Text>
            </View>
            <View style={styles.submissionStat}>
              <Text style={[styles.submissionStatLabel, { color: theme.colors.textDim }]}>Rhythm</Text>
              <Text style={[styles.submissionStatValue, { color: theme.colors.text }]}>
                {item.analysis?.breakdown?.rhythm ?? '--'}%
              </Text>
            </View>
            <View style={styles.submissionStat}>
              <Text style={[styles.submissionStatLabel, { color: theme.colors.textDim }]}>Smooth</Text>
              <Text style={[styles.submissionStatValue, { color: theme.colors.text }]}>
                {item.analysis?.breakdown?.smoothness ?? '--'}%
              </Text>
            </View>
          </View>
        )}
      </View>
    </View>
  )
  }

  // Render challenge details and upload section
  const renderChallengeDetailsAndUpload = () => {
    if (isDesktop) {
      // Desktop: Two-panel layout (Video Left | Content Right)
    return (
        <View style={[styles.desktopTwoPanelContainer, {
          maxWidth: 1400,
          alignSelf: 'center',
          width: '100%',
        }]}>
          {/* Left Panel: Challenge Video */}
          {challengeData.demoVideoURL && (
            <View style={styles.desktopLeftPanel}>
              <Text style={[styles.desktopVideoTitle, { color: theme.colors.text }]}>
                Challenge Video
              </Text>
              <TouchableOpacity onPress={() => handleVideoPreview(challengeData.demoVideoURL!, 'Challenge Demo Video', challengeData.demoDimensions)} style={styles.desktopVideoContainer}>
                {challengeData.demoVideoURL && (challengeData.demoVideoURL.includes('.mp4') || challengeData.demoVideoURL.includes('.mov') || challengeData.demoVideoURL.includes('.webm')) ? (
                  <>
                    <Video
                      ref={previewVideoRef}
                      source={{ uri: challengeData.demoVideoURL }}
                      style={styles.challengeVideo}
                      resizeMode={ResizeMode.COVER}
                      shouldPlay={false}
                      isMuted={true}
                      isLooping={false}
                      useNativeControls={false}
                      // iOS Safari compatibility
                      shouldCorrectPitch={true}
                      onError={() => setVideoError(true)}
                      onLoadStart={() => setVideoLoading(true)}
                      onLoad={() => setVideoLoading(false)}
                    />
                    {videoLoading && (
                      <View style={styles.videoLoadingContainer}>
                        <ActivityIndicator size="small" color={theme.colors.tint} />
                      </View>
                    )}
                  </>
                ) : (
                  <View style={[styles.videoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
                    <Icon icon="view" size={40} color={theme.colors.textDim} />
                    <Text style={[styles.placeholderText, { color: theme.colors.textDim }]}>Video Preview</Text>
                  </View>
                )}
                <View style={styles.challengeVideoOverlay}>
                  <Icon icon="view" size={40} color="#fff" />
                </View>
              </TouchableOpacity>
            </View>
          )}

          {/* Right Panel: All Content */}
          <View style={styles.desktopRightPanel}>
            {/* Challenge Header Card */}
            <View style={[
              styles.headerCard,
              { backgroundColor: theme.colors.background, borderColor: theme.colors.border }
            ]}>
              <Text style={[styles.challengeTitle, { color: theme.colors.text }]}>
              {transformedChallengeData.title}
            </Text>
            
              {/* Stats Row */}
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Text style={[styles.statNumber, { color: theme.colors.tint }]}>
                  {transformedChallengeData.stats?.participants || 0}
                </Text>
                  <Text style={[styles.statText, { color: theme.colors.textDim }]}>
                  Participants
                </Text>
              </View>
              
                <View style={styles.statDivider} />
                
                <View style={styles.statItem}>
                  <Text style={[styles.statNumber, { color: theme.colors.tint }]}>
                  {transformedChallengeData.stats?.averageScore || 0}
                </Text>
                  <Text style={[styles.statText, { color: theme.colors.textDim }]}>
                  Avg Score
                </Text>
                </View>
              </View>
              </View>
              
            {/* Challenge Details Card */}
            <View style={[
              styles.detailsCard,
              { backgroundColor: theme.colors.background, borderColor: theme.colors.border }
            ]}>
              {/* Description */}
              {challengeData.description && (
                <View style={styles.detailSection}>
                  <Text style={[styles.detailLabel, { color: theme.colors.textDim }]}>
                    DESCRIPTION
                </Text>
                  <Text style={[styles.detailValue, { color: theme.colors.text }]}>
                    {challengeData.description}
                </Text>
            </View>
              )}

              {/* Difficulty */}
              {challengeData.difficulty && (
                <View style={styles.detailSection}>
                  <Text style={[styles.detailLabel, { color: theme.colors.textDim }]}>
                    DIFFICULTY
                  </Text>
                  <View style={[
                    styles.difficultyBadge, 
                    { 
                      backgroundColor: challengeData.difficulty === 'beginner' ? '#4CAF50' : 
                                      challengeData.difficulty === 'intermediate' ? '#FF9800' : '#F44336'
                    }
                  ]}>
                    <Text style={styles.difficultyText}>
                      {challengeData.difficulty.charAt(0).toUpperCase() + challengeData.difficulty.slice(1)}
                    </Text>
          </View>
                </View>
              )}

              {/* Judging Criteria */}
              {challengeData.scoringCriteria && (
                <View style={styles.detailSection}>
                  <Text style={[styles.detailLabel, { color: theme.colors.textDim }]}>
                    JUDGING CRITERIA
              </Text>
                  <View style={styles.criteriaGrid}>
                    {Object.entries(challengeData.scoringCriteria).map(([key, value]) => (
                      <View key={key} style={styles.criteriaChip}>
                        <Text style={[styles.criteriaName, { color: theme.colors.text }]}>
                          {key.charAt(0).toUpperCase() + key.slice(1)}
                        </Text>
                        <Text style={[styles.criteriaPercent, { color: theme.colors.tint }]}>
                          {value as number}%
                        </Text>
                      </View>
                    ))}
              </View>
            </View>
          )}
        </View>

            {/* Actions Card */}
            <View style={[
              styles.actionsCard, 
              {
            backgroundColor: theme.colors.background,
            borderColor: theme.colors.border,
              }
            ]}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Submit and get your score
            </Text>
            
              {/* Three Main Action Buttons */}
              <View style={styles.mainActionButtons}>
                {/* Record & Compare Button */}
            {/* <TouchableOpacity 
                  style={[
                    styles.actionButton, 
                    styles.recordCompareButton,
                    { backgroundColor: theme.colors.tint, borderColor: theme.colors.tint }
                  ]}
              onPress={() => (navigation as any).navigate('ChallengeRecording', { challenge: challengeData })}
            >
                  <Icon icon="view" size={20} color={theme.colors.palette.neutral100} />
                  <Text style={[
                    styles.actionButtonText, 
                    { color: theme.colors.palette.neutral100 }
                  ]}>
                    Practice
              </Text>
            </TouchableOpacity> */}
            
                {/* Add Submission Video Button */}
              <TouchableOpacity 
                  style={[
                    styles.actionButton, 
                    styles.uploadVideoButton,
                    { borderColor: theme.colors.tint, backgroundColor: theme.colors.background }
                  ]}
                onPress={pickVideo}
              >
                  <Icon icon="view" size={20} color={theme.colors.tint} />
                  <Text style={[
                    styles.actionButtonText, 
                    { color: theme.colors.tint }
                  ]}>
                    Add Submission Video
                </Text>
              </TouchableOpacity>

                {/* BreakDown Button */}
              <TouchableOpacity 
                  style={[
                    styles.actionButton, 
                    styles.breakdownButton,
                    { borderColor: theme.colors.palette.neutral300, backgroundColor: theme.colors.palette.neutral200 }
                  ]}
                onPress={handleBreakdown}
                disabled={breakdownLoading}
              >
                  <MaterialIcons name="analytics" size={20} color={theme.colors.text} />
                  <Text style={[
                    styles.actionButtonText, 
                    { color: theme.colors.text }
                  ]}>
                    {breakdownLoading ? "Analyzing..." : "Dance Breakdown"}
                </Text>
              </TouchableOpacity>
              </View>

              {/* Video Preview and Submit Section - Only show after video is selected */}
              {selectedVideo && (
                <>
              <View style={styles.videoContainer}>
                <Video
                  ref={videoRef}
                  source={{ uri: selectedVideo.uri }}
                  style={styles.video}
                  resizeMode={ResizeMode.CONTAIN}
                  shouldPlay={false}
                  useNativeControls={true}
                      // iOS Safari compatibility
                      shouldCorrectPitch={true}
                />
                
                <View style={styles.videoInfo}>
                  <Text style={[styles.videoName, { color: theme.colors.text }]}>
                    {selectedVideo.name}
                  </Text>
                  <Text style={[styles.videoDetails, { color: theme.colors.textDim }]}>
                    Duration: {Math.floor(selectedVideo.duration / 60)}:{(selectedVideo.duration % 60).toString().padStart(2, '0')}
                  </Text>
                  
                  <TouchableOpacity 
                    style={[styles.changeVideoButton, { backgroundColor: theme.colors.tint }]}
                    onPress={pickVideo}
                  >
                    <Text style={[styles.changeVideoText, { color: theme.colors.palette.neutral100 }]}>
                      Change Video
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

                  {/* Submit Button - Only show after video is selected */}
            <View style={styles.actionButtons}>
              <Button
                      text={uploading ? "Uploading Video..." : analyzing ? "Analyzing Dance..." : "Submit for Analysis"}
                onPress={uploadVideoForAnalysis}
                      disabled={uploading || analyzing}
                style={styles.submitButton}
              />
            </View>
                </>
              )}
          </View>
        </View>
        </View>
      )
    }

    // Mobile: Original card-based layout
    return (
      <View style={[styles.mainContainer, styles.mobileMainContainer]}>
        {/* Challenge Header Card */}
        <View style={[
          styles.headerCard,
          { backgroundColor: theme.colors.background, borderColor: theme.colors.border },
          styles.mobileHeaderCard
        ]}>
          <Text style={[
            styles.challengeTitle, 
            { color: theme.colors.text },
            styles.mobileChallengeTitle
          ]}>
            {transformedChallengeData.title}
          </Text>
          
          {/* Stats Row */}
          <View style={[styles.statsRow, styles.mobileStatsRow]}>
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: theme.colors.tint }]}>
                {transformedChallengeData.stats?.participants || 0}
              </Text>
              <Text style={[styles.statText, { color: theme.colors.textDim }]}>
                Participants
              </Text>
            </View>
            
            <View style={styles.statDivider} />
            
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: theme.colors.tint }]}>
                {transformedChallengeData.stats?.averageScore || 0}
              </Text>
              <Text style={[styles.statText, { color: theme.colors.textDim }]}>
                Avg Score
              </Text>
            </View>
          </View>
        </View>

        {/* Challenge Details Card */}
        <View style={[
          styles.detailsCard,
          { backgroundColor: theme.colors.background, borderColor: theme.colors.border },
          styles.mobileDetailsCard
        ]}>
          {/* Description */}
          {challengeData.description && (
            <View style={styles.detailSection}>
              <Text style={[styles.detailLabel, { color: theme.colors.textDim }]}>
                DESCRIPTION
              </Text>
              <Text style={[styles.detailValue, { color: theme.colors.text }]}>
                {challengeData.description}
              </Text>
            </View>
          )}

          {/* Difficulty */}
          {challengeData.difficulty && (
            <View style={styles.detailSection}>
              <Text style={[styles.detailLabel, { color: theme.colors.textDim }]}>
                DIFFICULTY
              </Text>
              <View style={[
                styles.difficultyBadge, 
                { 
                  backgroundColor: challengeData.difficulty === 'beginner' ? '#4CAF50' : 
                                  challengeData.difficulty === 'intermediate' ? '#FF9800' : '#F44336'
                }
              ]}>
                <Text style={styles.difficultyText}>
                  {challengeData.difficulty.charAt(0).toUpperCase() + challengeData.difficulty.slice(1)}
                </Text>
              </View>
            </View>
          )}

          {/* Judging Criteria */}
          {challengeData.scoringCriteria && (
            <View style={styles.detailSection}>
              <Text style={[styles.detailLabel, { color: theme.colors.textDim }]}>
                JUDGING CRITERIA
              </Text>
              <View style={styles.criteriaGrid}>
                {Object.entries(challengeData.scoringCriteria).map(([key, value]) => (
                  <View key={key} style={styles.criteriaChip}>
                    <Text style={[styles.criteriaName, { color: theme.colors.text }]}>
                      {key.charAt(0).toUpperCase() + key.slice(1)}
                    </Text>
                    <Text style={[styles.criteriaPercent, { color: theme.colors.tint }]}>
                      {value as number}%
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* Mobile Video Section */}
          {challengeData.demoVideoURL && (
          <View style={[styles.videoSection, styles.mobileVideoSection]}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                Challenge Video
              </Text>
            <TouchableOpacity onPress={() => handleVideoPreview(challengeData.demoVideoURL!, 'Challenge Demo Video', challengeData.demoDimensions)} style={[
              styles.newVideoContainer,
              {
                aspectRatio: 9/16,
                maxHeight: 600,
              }
            ]}>
                {challengeData.demoVideoURL && (challengeData.demoVideoURL.includes('.mp4') || challengeData.demoVideoURL.includes('.mov') || challengeData.demoVideoURL.includes('.webm')) ? (
                  <>
                    <Video
                      ref={previewVideoRef}
                      source={{ uri: challengeData.demoVideoURL }}
                      style={styles.challengeVideo}
                      resizeMode={ResizeMode.COVER}
                      shouldPlay={false}
                      isMuted={true}
                      isLooping={false}
                      useNativeControls={false}
                      // iOS Safari compatibility
                      shouldCorrectPitch={true}
                      onError={() => setVideoError(true)}
                      onLoadStart={() => setVideoLoading(true)}
                      onLoad={() => setVideoLoading(false)}
                    />
                    {videoLoading && (
                      <View style={styles.videoLoadingContainer}>
                        <ActivityIndicator size="small" color={theme.colors.tint} />
                      </View>
                    )}
                  </>
                ) : (
                  <View style={[styles.videoPlaceholder, { backgroundColor: theme.colors.palette.neutral200 }]}>
                    <Icon icon="view" size={24} color={theme.colors.textDim} />
                    <Text style={[styles.placeholderText, { color: theme.colors.textDim }]}>Video Preview</Text>
                  </View>
                )}
                <View style={styles.challengeVideoOverlay}>
                  <Icon icon="view" size={24} color="#fff" />
                </View>
              </TouchableOpacity>
            </View>
          )}

                        {/* Mobile Video Preview Section - Only show after video is selected */}
        {selectedVideo && (
          <View style={[
            styles.actionsCard, 
            {
              backgroundColor: theme.colors.background,
              borderColor: theme.colors.border,
            },
            styles.mobileActionsCard
          ]}>
            <Text style={[
              styles.sectionTitle, 
              { color: theme.colors.text },
              styles.mobileSectionTitle
            ]}>
              Your Selected Video
            </Text>

            {/* Video Preview Section */}
            <View style={[styles.videoContainer, styles.mobileVideoContainer]}>
              <Video
                ref={videoRef}
                source={{ uri: selectedVideo.uri }}
                style={[styles.video, styles.mobileVideo]}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={false}
                useNativeControls={true}
                // iOS Safari compatibility
                shouldCorrectPitch={true}
              />
              
              <View style={[styles.videoInfo, styles.mobileVideoInfo]}>
                <Text style={[
                  styles.videoName, 
                  { color: theme.colors.text },
                  styles.mobileVideoName
                ]}>
                  {selectedVideo.name}
                </Text>
                <Text style={[
                  styles.videoDetails, 
                  { color: theme.colors.textDim },
                  styles.mobileVideoDetails
                ]}>
                  Duration: {Math.floor(selectedVideo.duration / 60)}:{(selectedVideo.duration % 60).toString().padStart(2, '0')}
                </Text>
                
                <TouchableOpacity 
                  style={[
                    styles.changeVideoButton, 
                    { backgroundColor: theme.colors.tint },
                    styles.mobileChangeVideoButton
                  ]}
                  onPress={pickVideo}
                >
                  <Text style={[
                    styles.changeVideoText, 
                    { color: theme.colors.palette.neutral100 },
                    styles.mobileChangeVideoText
                  ]}>
                    Change Video
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Submit Button - Only show after video is selected */}
            <View style={styles.actionButtons}>
              <Button
                text={uploading ? "Uploading Video..." : analyzing ? "Analyzing Dance..." : "Submit for Analysis"}
                onPress={uploadVideoForAnalysis}
                disabled={uploading || analyzing}
                style={styles.submitButton}
              />
            </View>
          </View>
        )}

        {/* Add bottom padding to prevent sticky buttons from covering content */}
        
      </View>
    )
  }

  // Render submissions section
  const renderSubmissionsSection = () => {
    if (loadingSubmissions) {
      return (
        <View style={styles.submissionsLoading}>
          <ActivityIndicator size="large" color={theme.colors.tint} />
          <Text style={[styles.submissionsLoadingText, { color: theme.colors.textDim }]}>
            Loading submissions...
          </Text>
        </View>
      )
    }

    if (submissionsError) {
      return (
        <View style={styles.submissionsError}>
          <Text style={[styles.submissionsErrorText, { color: theme.colors.error }]}>
            {submissionsError}
          </Text>
          <TouchableOpacity 
            style={[styles.retryButton, { backgroundColor: theme.colors.tint }]}
            onPress={fetchSubmissions}
          >
            <Text style={[styles.retryButtonText, { color: theme.colors.palette.neutral100 }]}>
              Retry
            </Text>
          </TouchableOpacity>
        </View>
      )
    }

    if (submissions.length === 0) {
      return (
        <View style={styles.submissionsEmpty}>
          <Icon icon="view" size={48} color={theme.colors.textDim} />
          <Text style={[styles.submissionsEmptyText, { color: theme.colors.textDim }]}>
            No submissions yet
          </Text>
          <Text style={[styles.submissionsEmptySubtext, { color: theme.colors.textDim }]}>
            Be the first to submit your dance!
          </Text>
        </View>
      )
    }

    return (
      <View style={styles.submissionsSection}>
        <Text style={[
          styles.submissionsTitle, 
          { color: theme.colors.text },
          isMobile && styles.mobileSubmissionsTitle
        ]}>
          Other Participants ({submissions.length})
        </Text>
        <FlatList
          data={submissions}
          renderItem={renderSubmissionCard}
          keyExtractor={(item) => item._id}
          numColumns={isDesktop ? 3 : 2}
          columnWrapperStyle={styles.submissionsRow}
          showsVerticalScrollIndicator={false}
          scrollEnabled={false}
        />
      </View>
    )
  }

  return (
    <Screen preset="scroll" safeAreaEdges={["top"]}>
      {/* Back Button */}
      <View style={[styles.backButtonContainer, isMobile && styles.mobileBackButtonContainer]}>
        <TouchableOpacity 
          style={[
            styles.backButton, 
            { backgroundColor: theme.colors.palette.neutral200 },
            isMobile && styles.mobileBackButton
          ]}
          onPress={() => navigation.goBack()}
        >
          <Icon icon="back" size={isMobile ? 16 : 20} color={theme.colors.text} />
          <Text style={[
            styles.backButtonText, 
            { color: theme.colors.text },
            isMobile && styles.mobileBackButtonText
          ]}>
            Back
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.container} contentContainerStyle={[
        styles.contentContainer, 
        {
        maxWidth: isDesktop ? 1200 : undefined,
        alignSelf: isDesktop ? 'center' : undefined,
        width: isDesktop ? '100%' : undefined,
        },
        isMobile && styles.mobileContentContainer
      ]}>
        
        {/* Challenge Details and Upload Section */}
        {renderChallengeDetailsAndUpload()}

        {/* Submissions Section */}
        <View style={[styles.submissionsWrapper, {
          marginTop: isDesktop ? 40 : 24,
        }]}>
          {renderSubmissionsSection()}
        </View>

              </ScrollView>

      {/* Video Preview Modal - Now with Dynamic Sizing and Simplified Controls */}
      <Modal visible={showVideoModal} animationType="slide" transparent={true} onRequestClose={closeVideoModal}>
        <View style={styles.videoModalOverlay}>
          <View style={[styles.videoModalContent, getChallengeRecordVideoModalStyle(previewVideoDimensions)]}>
            <TouchableOpacity style={styles.videoModalClose} onPress={closeVideoModal}>
              <Icon icon="x" size={28} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.videoModalTitle}>{previewVideoTitle}</Text>
            {modalVideoError ? (
              <View style={styles.videoErrorContainer}>
                <MaterialIcons name="error" size={48} color="#fff" />
                <Text style={styles.videoErrorText}>Video not available</Text>
              </View>
            ) : (
              <>
                <VideoPlayer
                  videoUrl={previewVideoUrl || ''}
                  videoDimensions={previewVideoDimensions}
                  style={styles.videoPlayer}
                  autoPlay={false}
                  muted={false}
                  controls={true}
                  resizeMode={ResizeMode.CONTAIN}
                  onError={() => setModalVideoError(true)}
                  onLoad={() => setModalVideoLoading(false)}
                  onDimensionsDetected={(detected: any) => {
                    console.log('Challenge record video dimensions detected:', detected)
                  }}
                />
                {modalVideoLoading && (
                  <View style={styles.modalVideoLoading}>
                    <ActivityIndicator size="large" color="#fff" />
                    <Text style={styles.modalLoadingText}>Loading video...</Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Results Screen Modal */}
      <ChallengeResultsScreen
        visible={showResults && !!analysisResult}
        analysisResult={analysisResult}
        challengeData={transformedChallengeData}
        userVideo={uploadedVideoUrl}
        challengeVideo={challengeData.demoVideoURL}
        onClose={handleCloseResults}
        onShare={shareResults}
        onNewChallenge={resetChallenge}
      />

      {/* Already Submitted Modal */}
      <Modal visible={showAlreadySubmittedModal} animationType="fade" transparent={true} onRequestClose={() => setShowAlreadySubmittedModal(false)}>
        <View style={styles.alreadySubmittedModalOverlay}>
          <View style={styles.alreadySubmittedModalContent}>
            <View style={styles.alreadySubmittedIconContainer}>
              <Icon icon="check" size={32} color={theme.colors.tint} />
            </View>
            <Text style={[styles.alreadySubmittedTitle, { color: theme.colors.text }]}>
              Already Submitted
            </Text>
            <Text style={[styles.alreadySubmittedMessage, { color: theme.colors.textDim }]}>
              You have already submitted an entry for this challenge.
            </Text>
            <TouchableOpacity 
              style={[styles.alreadySubmittedButton, { backgroundColor: theme.colors.tint }]}
              onPress={() => setShowAlreadySubmittedModal(false)}
            >
              <Text style={styles.alreadySubmittedButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Mobile Sticky Action Buttons - Only show on mobile and not desktop */}
      {!isDesktop && (
        <View style={[
          styles.stickyButtonContainer,
          { 
            backgroundColor: theme.colors.background,
            borderTopColor: theme.colors.border,
          }
        ]}>
          <View style={styles.stickyButtonsWrapper}>
            {/* Record & Compare Button */}
            {/* <TouchableOpacity 
              style={[
                styles.stickyActionButton, 
                styles.stickyRecordButton,
                { backgroundColor: theme.colors.tint }
              ]}
              onPress={() => (navigation as any).navigate('ChallengeRecording', { challenge: challengeData })}
            >
              <Icon icon="view" size={20} color={theme.colors.palette.neutral100} />
              <Text style={[
                styles.stickyButtonText, 
                { color: theme.colors.palette.neutral100 }
              ]}>
                Practice
              </Text>
            </TouchableOpacity> */}

            {/* Add Submission Video Button */}
            <TouchableOpacity 
              style={[
                styles.stickyActionButton, 
                styles.stickyUploadButton,
                { 
                  borderColor: theme.colors.tint, 
                  backgroundColor: theme.colors.background 
                }
              ]}
              onPress={pickVideo}
            >
              <Icon icon="view" size={20} color={theme.colors.tint} />
              <Text style={[
                styles.stickyButtonText, 
                { color: theme.colors.tint }
              ]}>
                Add Video
              </Text>
            </TouchableOpacity>

            {/* BreakDown Button */}
            <TouchableOpacity 
              style={[
                styles.stickyActionButton, 
                styles.stickyBreakdownButton,
                { 
                  borderColor: theme.colors.palette.neutral300, 
                  backgroundColor: theme.colors.palette.neutral200 
                }
              ]}
              onPress={handleBreakdown}
              disabled={breakdownLoading}
            >
              <MaterialIcons name="analytics" size={20} color={theme.colors.text} />
              <Text style={[
                styles.stickyButtonText, 
                { color: theme.colors.text }
              ]}>
                {breakdownLoading ? "Analyzing..." : "Dance Breakdown"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Screen Loading Modal for Breakdown */}
      <Modal
        visible={screenLoading}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
      >
        <View style={[styles.screenLoadingOverlay, { backgroundColor: 'rgba(0,0,0,0.6)' }]}>
          <View style={[styles.screenLoadingContent, { 
            backgroundColor: theme.colors.background,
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
          }]}>
            <ActivityIndicator size="large" color={theme.colors.tint} />
            <Text style={[styles.screenLoadingTitle, { 
              color: theme.colors.text,
              fontSize: 18,
              fontWeight: 'bold',
              marginTop: 16,
              textAlign: 'center',
            }]}>
              {jobStatusText || analysisMessages[analysisMessageIndex]}
            </Text>
            
            {/* Progress Bar */}
            <View style={[styles.analysisProgressContainer, { 
              width: '100%',
              marginVertical: 16,
            }]}>
              <View style={[styles.analysisProgressBarBackground, { 
                width: '100%',
                height: 12,
                backgroundColor: theme.colors.palette.neutral300,
                borderRadius: 6,
                overflow: 'hidden',
              }]}>
                <View 
                  style={[
                    styles.analysisProgressBarFill, { 
                      height: '100%',
                      backgroundColor: theme.colors.tint,
                      borderRadius: 6,
                      width: `${analysisProgress}%`
                    }
                  ]} 
                />
              </View>
              <Text style={[styles.analysisProgressText, { 
                color: theme.colors.text,
                fontSize: 14,
                fontWeight: '600',
                textAlign: 'center',
                marginTop: 4,
              }]}>
                {Math.round(analysisProgress)}%
              </Text>
            </View>
            
            <Text style={[styles.screenLoadingSubtitle, { 
              color: theme.colors.textDim,
              fontSize: 14,
              marginTop: 4,
              textAlign: 'center',
            }]}>
              This may take a few moments
            </Text>
          </View>
        </View>
      </Modal>

      {/* Animated Loading Screen - Rendered at root level */}
      <AnimatedLoadingScreen
        visible={uploading || analyzing}
        isAnalyzing={analyzing}
        uploadProgress={uploading ? "Step 1/3: Getting upload URL" : undefined}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  backButtonContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  challengeName: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'center',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'center',
  },
  uploadButton: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 12,
  },
  uploadSubtext: {
    fontSize: 14,
    marginTop: 4,
  },
  videoContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  video: {
    width: '100%',
    height: 200,
  },
  videoInfo: {
    padding: 16,
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  videoName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  videoDetails: {
    fontSize: 14,
    marginBottom: 12,
  },
  changeVideoButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  changeVideoText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  scoreCard: {
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  scoreTitle: {
    fontSize: 16,
    marginBottom: 8,
  },
  scoreValue: {
    fontSize: 32,
    fontWeight: 'bold',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  metricCard: {
    width: '48%',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  metricLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  feedbackSection: {
    marginBottom: 16,
  },
  feedbackTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  feedbackItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  feedbackText: {
    fontSize: 14,
    marginLeft: 8,
  },
  badgesSection: {
    marginBottom: 16,
  },
  badgesTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  badgesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  actionButtons: {
    marginTop: 24,
  },
  submitButton: {
    marginBottom: 12,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
  loadingSubtext: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  loadingNote: {
    fontSize: 12,
    marginTop: 12,
    textAlign: 'center',
  },
  // Submissions styles
  submissionsSection: {
    marginTop: 24,
    marginBottom: 84,
  },
  submissionsTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  submissionsRow: {
    justifyContent: 'space-between',
  },
  submissionCard: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
  },
  submissionVideoContainer: {
    position: 'relative',
    height: 120,
  },
  submissionVideo: {
    width: '100%',
    height: '100%',
  },
  submissionVideoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  submissionInfo: {
    padding: 12,
  },
  submissionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  submissionUserName: {
    fontSize: 14,
    fontWeight: 'bold',
    flex: 1,
  },
  submissionScore: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  submissionStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  submissionStat: {
    alignItems: 'center',
    flex: 1,
  },
  submissionStatLabel: {
    fontSize: 10,
    marginBottom: 2,
  },
  submissionStatValue: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  submissionsLoading: {
    alignItems: 'center',
    padding: 40,
  },
  submissionsLoadingText: {
    fontSize: 14,
    marginTop: 12,
  },
  submissionsError: {
    alignItems: 'center',
    padding: 40,
  },
  submissionsErrorText: {
    fontSize: 14,
    marginBottom: 16,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  submissionsEmpty: {
    alignItems: 'center',
    padding: 40,
  },
  submissionsEmptyText: {
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 12,
    marginBottom: 4,
  },
  submissionsEmptySubtext: {
    fontSize: 14,
    textAlign: 'center',
  },
  // Video preview modal styles
  videoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoModalContent: {
    // Dynamic width and height will be applied via getChallengeRecordVideoModalStyle
    backgroundColor: '#000',
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  videoModalClose: {
    position: 'absolute',
    top: 20,
    right: 20,
    zIndex: 10,
    padding: 8,
  },
  videoModalTitle: {
    position: 'absolute',
    top: 20,
    left: 20,
    zIndex: 10,
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
  },
  videoLoading: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -20,
    marginTop: -20,
  },
  modalVideoLoading: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -50,
    marginTop: -50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalLoadingText: {
    color: '#fff',
    marginTop: 8,
    fontSize: 14,
  },
  videoLoadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  videoPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 12,
    marginTop: 8,
  },
  // videoControls removed - VideoPlayer component handles controls internally
  videoErrorBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoErrorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoErrorText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
  },
  // Already submitted modal styles
  alreadySubmittedModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  alreadySubmittedModalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    margin: 20,
    alignItems: 'center',
    maxWidth: 300,
  },
  alreadySubmittedIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  alreadySubmittedTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  alreadySubmittedMessage: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  alreadySubmittedButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    minWidth: 80,
  },
  alreadySubmittedButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  // New clean layout styles
  mainContainer: {
    padding: 20,
    gap: 20,
  },
  mobileMainContainer: {
    gap: 16, // Smaller gap for mobile to reduce spacing
  },
  
  // Desktop Two-Panel Layout Styles
  desktopTwoPanelContainer: {
    flexDirection: 'row',
    padding: 20,
    gap: 32,
    alignItems: 'flex-start',
  },
  desktopLeftPanel: {
    flex: 0.4, // 40% width for video
    gap: 16,
  },
  desktopVideoTitle: {
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  desktopVideoContainer: {
    aspectRatio: 9/16, // Portrait video
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#000',
    position: 'relative',
    minHeight: 500,
    maxHeight: 600,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  desktopRightPanel: {
    flex: 0.6, // 60% width for content
    gap: 20,
  },
  
  // Header Card Styles
  headerCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  mobileHeaderCard: {
    padding: 20,
    borderRadius: 12,
  },
  challengeTitle: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 16,
    textAlign: 'center',
  },
  mobileChallengeTitle: {
    fontSize: 24,
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 24,
  },
  mobileStatsRow: {
    gap: 20,
  },
  statItem: {
    alignItems: 'center',
    gap: 4,
  },
  statNumber: {
    fontSize: 32,
    fontWeight: '900',
  },
  statText: {
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },

  // Details Card Styles
  detailsCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    gap: 20,
  },
  mobileDetailsCard: {
    padding: 20,
    borderRadius: 12,
    gap: 16,
  },
  detailSection: {
    gap: 8,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  detailValue: {
    fontSize: 16,
    lineHeight: 24,
  },
  difficultyBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  difficultyText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: '#fff',
  },
  criteriaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  criteriaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  criteriaName: {
    fontSize: 13,
    fontWeight: '600',
  },
  criteriaPercent: {
    fontSize: 13,
    fontWeight: '700',
  },

  // Content Layout Styles
  contentLayout: {
    gap: 20,
  },
  mobileContentLayout: {
    gap: 16,
  },
  videoSection: {
    gap: 12,
  },
  mobileVideoSection: {
    gap: 10,
  },
  newVideoContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
    position: 'relative',
  },
  actionsSection: {
    // Styles applied dynamically
  },
  mobileActionsSection: {
    // Styles applied dynamically
  },
  actionsCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    gap: 20,
  },
  mobileActionsCard: {
    padding: 20,
    borderRadius: 12,
    gap: 16,
  },

  // Legacy styles (keeping for compatibility)
  challengeDetailsContainer: {
    marginBottom: 24,
  },
  challengeDetailsSection: {
    // Styles will be applied dynamically
  },
  challengeInfoSection: {
    marginBottom: 20,
  },
  challengeVideoSection: {
    marginBottom: 20,
  },
  desktopVideoSection: {
    // Desktop video section on the left
  },
  challengeMetadata: {
    marginTop: 16,
    gap: 12,
  },
  mobileChallengeMetadata: {
    marginTop: 12,
    gap: 10,
  },
  metadataItem: {
    gap: 6,
  },
  metadataLabel: {
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  mobileMetadataLabel: {
    fontSize: 12,
  },
  metadataValue: {
    fontSize: 16,
    lineHeight: 22,
  },
  mobileMetadataValue: {
    fontSize: 14,
    lineHeight: 20,
  },
  // Removed duplicate styles - using newer versions above
  mobileCriteriaName: {
    fontSize: 11,
  },
  criteriaValue: {
    fontSize: 12,
    fontWeight: '600',
  },
  mobileCriteriaValue: {
    fontSize: 11,
  },
  
  // Sticky Bottom Buttons Styles (Mobile Only)
  stickyButtonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    paddingTop: 12,
    paddingBottom: 12,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 8,
  },
  stickyButtonsWrapper: {
    flexDirection: 'row',
    gap: 12,
  },
  stickyActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 8,
    minHeight: 52,
  },
  stickyRecordButton: {
    // Primary button styling handled by backgroundColor prop
  },
  stickyUploadButton: {
    borderWidth: 2,
  },
  stickyButtonText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  challengeVideoContainer: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  challengeVideo: {
    width: '100%',
    height: '100%',
  },
  challengeVideoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadSection: {
    // Styles will be applied dynamically
  },
  uploadCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  // New main action buttons styles
  mainActionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  mobileMainActionButtons: {
    flexDirection: 'column',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 8,
    minHeight: 56,
  },
  mobileActionButton: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    minHeight: 50,
  },
  recordCompareButton: {
    // Primary button styling handled by backgroundColor prop
  },
  uploadVideoButton: {
    // Secondary button styling handled by borderColor prop
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    flex: 1,
  },
  mobileActionButtonText: {
    fontSize: 14,
  },
  recordButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 12,
  },
  recordButtonText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  recordButtonSubtext: {
    fontSize: 12,
    textAlign: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.1)',
    marginVertical: 16,
  },
  submissionsWrapper: {
    // Styles will be applied dynamically
  },
  // Mobile-specific styles
  mobileBackButtonContainer: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 6,
  },
  mobileBackButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  mobileBackButtonText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 3,
  },
  mobileContentContainer: {
    padding: 12,
  },
  // Removed duplicate - using newer version above
  mobileStatsContainer: {
    marginBottom: 12,
    gap: 8,
  },
  mobileStatCard: {
    padding: 10,
    borderRadius: 6,
    marginHorizontal: 2,
  },
  mobileStatValue: {
    fontSize: 16,
    marginBottom: 2,
  },
  mobileStatLabel: {
    fontSize: 11,
  },
  mobileSectionTitle: {
    fontSize: 16,
    marginBottom: 12,
    textAlign: 'center',
  },
  mobileUploadCard: {
    padding: 16,
    borderRadius: 12,
  },
  mobileRecordButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  mobileRecordButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  mobileRecordButtonSubtext: {
    fontSize: 11,
  },
  mobileUploadButton: {
    padding: 24,
    borderRadius: 10,
  },
  mobileUploadText: {
    fontSize: 16,
    marginTop: 8,
  },
  mobileUploadSubtext: {
    fontSize: 12,
    marginTop: 2,
  },
  mobileVideoContainer: {
    borderRadius: 10,
  },
  mobileVideo: {
    height: 140,
  },
  mobileVideoInfo: {
    padding: 12,
  },
  mobileVideoName: {
    fontSize: 14,
    marginBottom: 2,
  },
  mobileVideoDetails: {
    fontSize: 12,
    marginBottom: 8,
  },
  mobileChangeVideoButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  mobileChangeVideoText: {
    fontSize: 12,
    fontWeight: '600',
  },
  mobileSubmissionsTitle: {
    fontSize: 16,
    marginBottom: 12,
  },
  breakdownButton: {
    // Styles for the BreakDown button
  },
  stickyBreakdownButton: {
    // Styles for the BreakDown button in sticky buttons
  },
  // Screen loading modal styles
  screenLoadingOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  screenLoadingContent: {
    // Styles applied inline
  },
  screenLoadingTitle: {
    // Styles applied inline
  },
  screenLoadingSubtitle: {
    // Styles applied inline
  },
  analysisProgressContainer: {
    // Styles applied inline
  },
  analysisProgressBarBackground: {
    // Styles applied inline
  },
  analysisProgressBarFill: {
    // Styles applied inline
  },
  analysisProgressText: {
    // Styles applied inline
  },
}) 
