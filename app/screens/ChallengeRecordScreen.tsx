import React, { useState, useRef, useEffect } from 'react'
import { View, StyleSheet, Alert, Text, TouchableOpacity, ActivityIndicator, Platform, ScrollView, FlatList, Modal, ToastAndroid, useWindowDimensions } from 'react-native'
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native'
import { Screen } from '@/components/Screen'
import { useAppTheme } from '@/theme/context'
import { Icon } from '@/components/Icon'
import { Video, ResizeMode } from 'expo-av'
import * as ImagePicker from 'expo-image-picker'
import { Button } from '@/components/Button'
import { api } from '@/infra/api/api'
import * as tokenStorage from '@/infra/storage/tokenStorage'
import { ChallengeResultsScreen } from './ChallengeResultsScreen'
import { AnimatedLoadingScreen } from '@/components/AnimatedLoadingScreen'

interface Challenge {
  _id: string
  title: string
  description: string
  demoVideoURL?: string
  totalSubmissions?: number
  averageScore?: number
  endTime?: string
  stats?: {
    participants: number
    averageScore: number
    timeRemaining: string
  }
}

interface Submission {
  _id: string
  userId: string
  userProfile: {
    displayName: string
    avatarUrl: string | null
    level: number
  }
  video: {
    url: string
    file_key: string
    duration: number
    size_mb: number
  }
  analysis: {
    status: string
    score: number
    breakdown: {
      balance: number
      rhythm: number
      smoothness: number
      creativity: number
    }
    feedback: string
    pose_data_url: string
    confidence: number
  }
  metadata: {
    caption: string
    tags: string[]
    location: string
    isPublic: boolean
    sharedToFeed: boolean
    highlightText: string
  }
  submittedAt: string
  likes: any[]
  comments: any[]
  shares: number
}

interface SubmissionsResponse {
  challengeId: string
  challengeTitle: string
  submissions: Submission[]
  total: number
  page: number
  limit: number
}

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

  // Video preview modal state
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null)
  const [previewVideoTitle, setPreviewVideoTitle] = useState<string>('')
  const [videoPaused, setVideoPaused] = useState(false)
  const [videoMuted, setVideoMuted] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [videoLoading, setVideoLoading] = useState(true)
  const previewVideoRef = useRef<any>(null)
  const [showAlreadySubmittedModal, setShowAlreadySubmittedModal] = useState(false)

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

      console.log('🔍 Fetching submissions for challenge:', challengeData._id)
      console.log('🔍 Using API base URL:', api.defaults.baseURL)
      
      const response = await api.get(`/api/challenges/${challengeData._id}/public-submissions`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      console.log('✅ Submissions response:', response.data)

      if (response.status === 200 && response.data) {
        setSubmissions(response.data.submissions || [])
      } else {
        throw new Error('Failed to fetch submissions')
      }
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
      
      const response = await api.post('/api/s3/upload/challenge-video', {
        challenge_id: challengeData._id,
        file_extension: fileExtension,
        content_type: selectedVideo.type,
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

      console.log('Submitting challenge for analysis...')
      const response = await api.post(`/api/challenges/${challengeData._id}/submit-unified`, {
        video_file: fileUrl,
        metadata: {
          caption: "My dance challenge attempt!",
          tags: ["freestyle", "challenge", "dance"],
          location: "Unknown",
          isPublic: false,
          sharedToFeed: false,
          highlightText: "Check out my moves!"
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

      // Step 3: Submit for analysis (this can take several minutes)
      console.log('Step 3: Submitting for analysis...')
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
        totalTime: selectedVideo.duration || 120,
        caloriesBurned: Math.floor(Math.random() * 200) + 50,
        breakdown: analysisData.analysis.breakdown,
        confidence: analysisData.analysis.confidence,
        submissionId: analysisData._id
      }
      
      setAnalysisResult(formattedResult)
      setAnalyzing(false)
      
      // Show results screen instead of alert
      setShowResults(true)
      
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

  const handleVideoPreview = (videoUrl: string, title: string) => {
    setPreviewVideoUrl(videoUrl)
    setPreviewVideoTitle(title)
    setShowVideoModal(true)
    setVideoPaused(false)
    setVideoMuted(false)
    setVideoError(false)
    setVideoLoading(true)
  }

  const closeVideoModal = () => {
    setShowVideoModal(false)
    setPreviewVideoUrl(null)
    setPreviewVideoTitle('')
  }

  // Render submission card
  const renderSubmissionCard = ({ item }: { item: Submission }) => (
    <View style={[styles.submissionCard, { 
      backgroundColor: theme.colors.palette.neutral200,
      width: isDesktop ? '31%' : '48%',
    }]}>
      <TouchableOpacity 
        style={styles.submissionVideoContainer}
        onPress={() => handleVideoPreview(item.video.url, `${item.userProfile.displayName}'s Submission`)}
      >
        <Video
          source={{ uri: item.video.url }}
          style={styles.submissionVideo}
          resizeMode={ResizeMode.COVER}
          shouldPlay={false}
          useNativeControls={false}
        />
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
            {item.analysis.score}/100
          </Text>
        </View>
        
        <View style={styles.submissionStats}>
          <View style={styles.submissionStat}>
            <Text style={[styles.submissionStatLabel, { color: theme.colors.textDim }]}>Balance</Text>
            <Text style={[styles.submissionStatValue, { color: theme.colors.text }]}>
              {item.analysis.breakdown.balance}%
            </Text>
          </View>
          <View style={styles.submissionStat}>
            <Text style={[styles.submissionStatLabel, { color: theme.colors.textDim }]}>Rhythm</Text>
            <Text style={[styles.submissionStatValue, { color: theme.colors.text }]}>
              {item.analysis.breakdown.rhythm}%
            </Text>
          </View>
          <View style={styles.submissionStat}>
            <Text style={[styles.submissionStatLabel, { color: theme.colors.textDim }]}>Smooth</Text>
            <Text style={[styles.submissionStatValue, { color: theme.colors.text }]}>
              {item.analysis.breakdown.smoothness}%
            </Text>
          </View>
        </View>
      </View>
    </View>
  )

  // Render challenge details and upload section
  const renderChallengeDetailsAndUpload = () => {
    return (
      <View style={[styles.challengeDetailsContainer, {
        flexDirection: isDesktop ? 'row' : 'column',
        gap: isDesktop ? 32 : 20,
        maxWidth: isDesktop ? 1200 : undefined,
        alignSelf: isDesktop ? 'center' : undefined,
        width: isDesktop ? '100%' : undefined,
      }]}>
        {/* Left Side: Challenge Details and Video */}
        <View style={[styles.challengeDetailsSection, {
          flex: isDesktop ? 1 : undefined,
        }]}>
          {/* Challenge Info */}
          <View style={styles.challengeInfoSection}>
            <Text style={[
              styles.challengeName, 
              { color: theme.colors.text },
              isMobile && styles.mobileChallengeTitle
            ]}>
              {transformedChallengeData.title}
            </Text>
            
            <View style={[styles.statsContainer, isMobile && styles.mobileStatsContainer]}>
              <View style={[
                styles.statCard, 
                { backgroundColor: theme.colors.palette.neutral200 },
                isMobile && styles.mobileStatCard
              ]}>
                <Text style={[
                  styles.statValue, 
                  { color: theme.colors.tint },
                  isMobile && styles.mobileStatValue
                ]}>
                  {transformedChallengeData.stats?.participants || 0}
                </Text>
                <Text style={[
                  styles.statLabel, 
                  { color: theme.colors.textDim },
                  isMobile && styles.mobileStatLabel
                ]}>
                  Participants
                </Text>
              </View>
              
              <View style={[
                styles.statCard, 
                { backgroundColor: theme.colors.palette.neutral200 },
                isMobile && styles.mobileStatCard
              ]}>
                <Text style={[
                  styles.statValue, 
                  { color: theme.colors.tint },
                  isMobile && styles.mobileStatValue
                ]}>
                  {transformedChallengeData.stats?.averageScore || 0}
                </Text>
                <Text style={[
                  styles.statLabel, 
                  { color: theme.colors.textDim },
                  isMobile && styles.mobileStatLabel
                ]}>
                  Avg Score
                </Text>
              </View>
              
              {/* <View style={[styles.statCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                <Text style={[styles.statValue, { color: theme.colors.tint }]}>
                  {transformedChallengeData.stats?.timeRemaining || "Unknown"}
                </Text>
                <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>
                  Time Left
                </Text>
              </View> */}
            </View>
          </View>

          {/* Challenge Demo Video */}
          {challengeData.demoVideoURL && (
            <View style={styles.challengeVideoSection}>
              <Text style={[
                styles.sectionTitle, 
                { color: theme.colors.text },
                isMobile && styles.mobileSectionTitle
              ]}>
                Challenge Video
              </Text>
              <View style={[styles.challengeVideoContainer, {
                maxHeight: isDesktop ? 280 : isMobile ? 160 : 200,
                aspectRatio: isDesktop ? 16/9 : 9/16,
              }]}>
                <Video
                  source={{ uri: challengeData.demoVideoURL }}
                  style={styles.challengeVideo}
                  resizeMode={ResizeMode.COVER}
                  shouldPlay={false}
                  useNativeControls={false}
                />
                <TouchableOpacity 
                  style={styles.challengeVideoOverlay}
                  onPress={() => handleVideoPreview(challengeData.demoVideoURL!, 'Challenge Demo Video')}
                >
                  <Icon icon="view" size={isMobile ? 24 : 32} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Right Side: Upload Section */}
        <View style={[styles.uploadSection, {
          flex: isDesktop ? 1 : undefined,
        }]}>
          <View style={[
            styles.uploadCard, 
            {
              backgroundColor: theme.colors.background,
              borderColor: theme.colors.border,
            },
            isMobile && styles.mobileUploadCard
          ]}>
            <Text style={[
              styles.sectionTitle, 
              { color: theme.colors.text },
              isMobile && styles.mobileSectionTitle
            ]}>
              Submit and get your score
            </Text>
            
            {/* Record Button */}
            <TouchableOpacity 
              style={[
                styles.recordButton, 
                { backgroundColor: theme.colors.tint, borderColor: theme.colors.tint },
                isMobile && styles.mobileRecordButton
              ]}
              onPress={() => (navigation as any).navigate('ChallengeRecording', { challenge: challengeData })}
            >
              <Icon icon="view" size={isMobile ? 20 : 24} color={theme.colors.palette.neutral100} />
              <Text style={[
                styles.recordButtonText, 
                { color: theme.colors.palette.neutral100 },
                isMobile && styles.mobileRecordButtonText
              ]}>
                Record Your Performance
              </Text>
              <Text style={[
                styles.recordButtonSubtext, 
                { color: theme.colors.palette.neutral100 + 'CC' },
                isMobile && styles.mobileRecordButtonSubtext
              ]}>
                Follow along with the demo video
              </Text>
            </TouchableOpacity>
            
            <View style={styles.divider} />
            
            {!selectedVideo ? (
              <TouchableOpacity 
                style={[
                  styles.uploadButton, 
                  { borderColor: theme.colors.tint },
                  isMobile && styles.mobileUploadButton
                ]}
                onPress={pickVideo}
              >
                <Icon icon="view" size={isMobile ? 32 : 48} color={theme.colors.tint} />
                <Text style={[
                  styles.uploadText, 
                  { color: theme.colors.tint },
                  isMobile && styles.mobileUploadText
                ]}>
                  Select Video from Gallery
                </Text>
                <Text style={[
                  styles.uploadSubtext, 
                  { color: theme.colors.textDim },
                  isMobile && styles.mobileUploadSubtext
                ]}>
                  Max 5 minutes • MP4, MOV
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={[styles.videoContainer, isMobile && styles.mobileVideoContainer]}>
                <Video
                  ref={videoRef}
                  source={{ uri: selectedVideo.uri }}
                  style={[styles.video, isMobile && styles.mobileVideo]}
                  resizeMode={ResizeMode.CONTAIN}
                  shouldPlay={false}
                  useNativeControls={true}
                />
                
                <View style={[styles.videoInfo, isMobile && styles.mobileVideoInfo]}>
                  <Text style={[
                    styles.videoName, 
                    { color: theme.colors.text },
                    isMobile && styles.mobileVideoName
                  ]}>
                    {selectedVideo.name}
                  </Text>
                  <Text style={[
                    styles.videoDetails, 
                    { color: theme.colors.textDim },
                    isMobile && styles.mobileVideoDetails
                  ]}>
                    Duration: {Math.floor(selectedVideo.duration / 60)}:{(selectedVideo.duration % 60).toString().padStart(2, '0')}
                  </Text>
                  
                  <TouchableOpacity 
                    style={[
                      styles.changeVideoButton, 
                      { backgroundColor: theme.colors.tint },
                      isMobile && styles.mobileChangeVideoButton
                    ]}
                    onPress={pickVideo}
                  >
                    <Text style={[
                      styles.changeVideoText, 
                      { color: theme.colors.palette.neutral100 },
                      isMobile && styles.mobileChangeVideoText
                    ]}>
                      Change Video
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Submit Button */}
            <View style={styles.actionButtons}>
              <Button
                text={uploading ? "Getting Upload URL..." : analyzing ? "Analyzing Dance..." : "Submit for Analysis"}
                onPress={uploadVideoForAnalysis}
                disabled={!selectedVideo || uploading || analyzing}
                style={styles.submitButton}
              />
            </View>
          </View>
        </View>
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

      {/* Video Preview Modal */}
      <Modal visible={showVideoModal} animationType="slide" transparent={true} onRequestClose={closeVideoModal}>
        <View style={styles.videoModalOverlay}>
          <View style={styles.videoModalContent}>
            <TouchableOpacity style={styles.videoModalClose} onPress={closeVideoModal}>
              <Icon icon="x" size={28} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.videoModalTitle}>{previewVideoTitle}</Text>
            {videoError ? (
              <View style={styles.videoErrorBox}>
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 18 }}>Video not available</Text>
              </View>
            ) : (
              <>
                <Video
                  ref={previewVideoRef}
                  source={{ uri: previewVideoUrl || '' }}
                  style={styles.videoPlayer}
                  resizeMode={ResizeMode.CONTAIN}
                  shouldPlay={!videoPaused}
                  isMuted={videoMuted}
                  onError={() => setVideoError(true)}
                  onLoadStart={() => setVideoLoading(true)}
                  onLoad={() => setVideoLoading(false)}
                  useNativeControls={false}
                />
                {videoLoading && (
                  <ActivityIndicator style={styles.videoLoading} size="large" color="#fff" />
                )}
                <View style={styles.videoControls}>
                  <TouchableOpacity onPress={() => setVideoPaused(p => !p)}>
                    <Icon icon={videoPaused ? 'view' : 'hidden'} size={28} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setVideoMuted(m => !m)}>
                    <Icon icon={videoMuted ? 'hidden' : 'view'} size={28} color="#fff" />
                  </TouchableOpacity>
                </View>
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
    width: '90%',
    height: '80%',
    backgroundColor: '#000',
    borderRadius: 12,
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
  videoControls: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
  },
  videoErrorBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  // New responsive layout styles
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
  mobileChallengeTitle: {
    fontSize: 20,
    marginBottom: 12,
    textAlign: 'center',
  },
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
}) 