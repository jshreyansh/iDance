import { FC, useState, useEffect } from "react"
import {
  Image,
  ImageStyle,
  TextStyle,
  View,
  ViewStyle,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
  Modal,
} from "react-native"
import * as DocumentPicker from 'expo-document-picker'

import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { TextField } from "@/components/TextField"
import { Button } from "@/components/Button"
import { DemoTabScreenProps } from "@/navigators/DemoNavigator"
import { useAppTheme } from "@/theme/context"
import { $styles } from "@/theme/styles"
import type { ThemedStyle } from "@/theme/types"
import { useNavigation } from "@react-navigation/native"
import { getDanceBreakdown, /* getDanceBreakdowns, */ getS3UploadUrl, uploadVideoToS3 } from "@/infra/api/endpoints/auth.api"
import { getToken } from "@/infra/storage/tokenStorage"
import { MaterialIcons } from '@expo/vector-icons'
import { FeedHeader } from '@/components/FeedHeader'
import { useLearningPlaygroundScreenName } from '@/utils/platformNavigation'
import { DanceBreakdownErrorModal } from '@/components/DanceBreakdownErrorModal'
const rnrImage1 = require("@assets/images/demo/rnr-image-1.png")
const rnrImage2 = require("@assets/images/demo/rnr-image-2.png")
const rnrImage3 = require("@assets/images/demo/rnr-image-3.png")

interface DanceBreakdown {
  id: string
  videoUrl: string
  playableVideoUrl: string
  thumbnailUrl: string
  title: string
  duration: number
  durationFormatted: string
  bpm: number | null
  difficultyLevel: string
  totalSteps: number
  success: boolean
  createdAt: string
  userProfile: {
    displayName: string
    avatarUrl: string
    level: number
  }
}

interface DanceBreakdownsResponse {
  breakdowns: DanceBreakdown[]
  total: number
  page: number
  limit: number
  hasMore: boolean
}

interface TrendyVideo {
  id: string
  title: string
  youtubeUrl: string
  thumbnailUrl: string
  duration: string
  views: string
  difficulty: string
}

export const DemoPodcastListScreen: FC<DemoTabScreenProps<"DemoPodcastList">> = (_props) => {
  const { themed } = useAppTheme()
  const navigation = useNavigation()
  const getLearningPlaygroundScreen = useLearningPlaygroundScreenName()
  
  // State for dance learning features
  const [videoUrl, setVideoUrl] = useState("")
  const [selectedDifficulty, setSelectedDifficulty] = useState("beginner")
  const [loading, setLoading] = useState(false)
  // const [breakdowns, setBreakdowns] = useState<DanceBreakdown[]>([])
  // const [breakdownsLoading, setBreakdownsLoading] = useState(false)
  const [selectedVideo, setSelectedVideo] = useState<any>(null)
  const [uploadMode, setUploadMode] = useState<'url' | 'file'>('url')
  const [uploadingVideo, setUploadingVideo] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string>('')
  const [trendyVideoLoading, setTrendyVideoLoading] = useState<string | null>(null) // Track which video is loading
  const [screenLoading, setScreenLoading] = useState(false) // Screen-level loading state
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

  // Trendy Videos Data
  const trendyVideos: TrendyVideo[] = [
    {
      id: '1',
      title: 'Kinjaz- Advanced Choreo',
      youtubeUrl: 'https://www.youtube.com/shorts/12x96qsPT0o',
      thumbnailUrl: 'https://img.youtube.com/vi/12x96qsPT0o/maxresdefault.jpg',
      duration: '0:45',
      views: '2.5M',
      difficulty: 'Beginner'
    },
    {
      id: '2',
      title: 'Shake it to the max - Trend',
      youtubeUrl: 'https://www.youtube.com/shorts/gR9cJfVipkU',
      thumbnailUrl: 'https://img.youtube.com/vi/gR9cJfVipkU/maxresdefault.jpg',
      duration: '0:52',
      views: '1.8M',
      difficulty: 'Intermediate'
    },
    {
      id: '3',
      title: 'Sirra - Guru Randhawa - Trend',
      youtubeUrl: 'https://www.youtube.com/shorts/4ybhF5fK2bo',
      thumbnailUrl: 'https://img.youtube.com/vi/4ybhF5fK2bo/maxresdefault.jpg',
      duration: '0:38',
      views: '3.2M',
      difficulty: 'Advanced'
    },
    {
      id: '4',
      title: 'Fun Dance Challenge',
      youtubeUrl: 'https://www.youtube.com/shorts/u-3mBTHlpCg',
      thumbnailUrl: 'https://img.youtube.com/vi/u-3mBTHlpCg/maxresdefault.jpg',
      duration: '0:41',
      views: '1.1M',
      difficulty: 'Intermediate'
    }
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

  // Handle video file picker
  const handleVideoPicker = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'video/*',
        copyToCacheDirectory: true,
      })

      if (!result.canceled && result.assets[0]) {
        setSelectedVideo(result.assets[0])
        setVideoUrl('') // Clear URL when file is selected
        setUploadMode('file')
        
        // Automatically upload the video
        await uploadVideoToS3Flow(result.assets[0])
      }
    } catch (error) {
      console.error('Error picking video:', error)
      Alert.alert('Error', 'Failed to pick video file')
    }
  }

  // Handle upload mode change
  const handleUploadModeChange = (mode: 'url' | 'file') => {
    setUploadMode(mode)
    if (mode === 'url') {
      setSelectedVideo(null)
      setUploadedVideoUrl('')
    } else {
      setVideoUrl('')
      setUploadedVideoUrl('')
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
      const fileExtension = getFileExtension(videoFile.name)
      const contentType = `video/${fileExtension}`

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

      // Complete the progress and set the uploaded video URL
      setUploadProgress(100)
      setUploadedVideoUrl(uploadUrlResponse.data.file_url)
      
      // Small delay to show 100% completion
      setTimeout(() => {
        Alert.alert("Success", "Video uploaded successfully! You can now analyze it.")
      }, 500)
      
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
      
      const response = await getDanceBreakdown(token, {
        video_url: videoUrlToAnalyze,
        mode: "manual",
        target_difficulty: selectedDifficulty
      })
      
      if (response.data.success) {
        // Complete the progress
        setAnalysisProgress(100)
        
        // Small delay to show completion before navigation
        setTimeout(() => {
          // Navigate to LearningPlayground with the breakdown data
          ;(navigation as any).navigate(getLearningPlaygroundScreen, {
            breakdownData: response.data
          })
        }, 800)
      } else {
        setErrorMessage(response.data.error_message || "We couldn't analyze this video")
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
  
  // Fetch breakdowns on component mount
  // useEffect(() => {
  //   fetchBreakdowns()
  // }, [])

  // const fetchBreakdowns = async () => {
  //   setBreakdownsLoading(true)
  //   try {
  //     const token = await getToken()
  //     if (!token) {
  //       console.log("No token available")
  //       setBreakdownsLoading(false)
  //       return
  //     }
      
  //     const response = await getDanceBreakdowns(token)
  //     if (response.data.breakdowns) {
  //       console.log(`Fetched ${response.data.breakdowns.length} breakdowns`)
  //       response.data.breakdowns.forEach((breakdown: DanceBreakdown, index: number) => {
  //         console.log(`Breakdown ${index + 1}:`, {
  //           videoUrl: breakdown.videoUrl,
  //           thumbnailUrl: breakdown.thumbnailUrl,
  //           title: breakdown.title
  //         })
  //       })
  //       setBreakdowns(response.data.breakdowns)
  //     }
  //   } catch (error: any) {
  //     console.error("Failed to fetch breakdowns:", error)
  //   } finally {
  //     setBreakdownsLoading(false)
  //   }
  // }

  // Handle breakdown selection
  const handleBreakdownPress = (breakdown: DanceBreakdown) => {
    console.log("Selected breakdown:", breakdown.title)
    setVideoUrl(breakdown.videoUrl)
    
    // Navigate directly to LearningPlayground with the breakdown data
    ;(navigation as any).navigate(getLearningPlaygroundScreen, {
      breakdownData: {
        success: breakdown.success,
        video_url: breakdown.videoUrl,
        playable_video_url: breakdown.playableVideoUrl,
        title: breakdown.title,
        duration: breakdown.duration,
        bpm: breakdown.bpm,
        difficulty_level: breakdown.difficultyLevel,
        total_steps: breakdown.totalSteps,
        steps: [], // This will need to be fetched separately or included in the API response
        outline_url: "",
        mode: "manual",
        error_message: null
      }
    })
  }

  // Handle trendy video selection
  const handleTrendyVideoPress = async (video: TrendyVideo) => {
    console.log("Selected trendy video:", video.title)
    let progressInterval: NodeJS.Timeout | null = null
    let messageInterval: NodeJS.Timeout | null = null
    
    // Set loading states
    setTrendyVideoLoading(video.id)
    setScreenLoading(true)
    const intervals = simulateAnalysisProgress()
    progressInterval = intervals.progressInterval
    messageInterval = intervals.messageInterval
    
    try {
      const token = await getToken()
      if (!token) {
        Alert.alert("Error", "Please log in to use this feature")
        setTrendyVideoLoading(null)
        setScreenLoading(false)
        return
      }
      
      // Start the dance breakdown analysis
      const response = await getDanceBreakdown(token, {
        video_url: video.youtubeUrl,
        mode: "manual",
        target_difficulty: video.difficulty.toLowerCase()
      })
      
      if (response.data.success) {
        // Complete the progress
        setAnalysisProgress(100)
        
        // Small delay to show completion before navigation
        setTimeout(() => {
          // Navigate to LearningPlayground with the breakdown data
          ;(navigation as any).navigate(getLearningPlaygroundScreen, {
            breakdownData: response.data
          })
        }, 800)
      } else {
        Alert.alert("Analysis Failed", response.data.error_message || "Failed to analyze the video")
      }
    } catch (error: any) {
      console.error("Trendy video analysis error:", error)
      Alert.alert(
        "Analysis Failed", 
        error.response?.data?.message || error.message || "Failed to analyze the video"
      )
    } finally {
      // Clean up intervals
      if (progressInterval) clearInterval(progressInterval)
      if (messageInterval) clearInterval(messageInterval)
      
      setTimeout(() => {
        setTrendyVideoLoading(null)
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
    <Screen 
      preset="scroll" 
      safeAreaEdges={["top"]}
      contentContainerStyle={{ paddingBottom: 100 }}
    >
      {/* Screen Loading Modal */}
      <Modal
        visible={screenLoading}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
      >
        <View style={themed($screenLoadingOverlay)}>
          <View style={themed($screenLoadingContent)}>
            <ActivityIndicator size="large" color={themed({ colors: { tint: '' } }).colors.tint} />
            <Text text={analysisMessages[analysisMessageIndex]} style={themed($screenLoadingTitle)} />
            
            {/* Progress Bar */}
            <View style={themed($analysisProgressContainer)}>
              <View style={themed($analysisProgressBarBackground)}>
                <View 
                  style={[
                    themed($analysisProgressBarFill), 
                    { width: `${analysisProgress}%` }
                  ]} 
                />
              </View>
              <Text text={`${Math.round(analysisProgress)}%`} style={themed($analysisProgressText)} />
            </View>
            
            <Text text="This may take a few moments" style={themed($screenLoadingSubtitle)} />
          </View>
        </View>
      </Modal>
      
      <View style={themed($container)}>
        {/* Learn Dance from Videos Section */}
        <View style={themed($learnSectionContainer)}>
          {/* Section Header */}
          <View style={themed($learnSectionHeader)}>
            <Text preset="heading" text="Learn Dance from Videos" style={themed($learnSectionTitle)} />
            <Text preset="formLabel" text="Get step-by-step breakdowns of your favorite dance videos" style={themed($learnSectionSubtitle)} />
          </View>

          {/* Main Card Container */}
          <View style={themed($mainCardContainer)}>
            {/* Video Source Section */}
            <View style={themed($videoSourceSection)}>
              <View style={themed($videoSourceHeader)}>
                <View style={themed($videoSourceIcon)}>
                  <MaterialIcons name="play-arrow" size={16} color={themed({ colors: { tint: '' } }).colors.tint} />
                </View>
                <Text preset="subheading" text="Video Source" style={themed($videoSourceTitle)} />
              </View>
              <Text preset="formLabel" text="Upload a file or enter a video URL" style={themed($videoSourceSubtitle)} />
              
              {/* Input Row */}
              <View style={themed($inputRow)}>
                <View style={themed($urlInputContainer)}>
                  <TextField
                    placeholder="Paste YouTube or Instagram video URL"
                    value={videoUrl}
                    onChangeText={handleVideoUrlChange}
                    containerStyle={themed($urlInputField)}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    autoComplete="url"
                    textContentType="URL"
                    RightAccessory={() => (
                      <MaterialIcons name="link" size={16} color={themed({ colors: { textDim: '' } }).colors.textDim} />
                    )}
                  />
                </View>
                
                <TouchableOpacity
                  style={themed($browseFilesButton)}
                  onPress={handleVideoPicker}
                  disabled={uploadingVideo}
                >
                  <MaterialIcons name="file-upload" size={16} color="#fff" />
                  <Text text="Browse Files" style={themed($browseFilesText)} />
                </TouchableOpacity>
              </View>

              {/* File Upload Status */}
              {uploadMode === 'file' && selectedVideo && (
                <View style={themed($fileStatusContainer)}>
                  {uploadingVideo ? (
                    <View style={themed($uploadProgressContainer)}>
                      <View style={themed($fileStatusItem)}>
                        <ActivityIndicator size="small" color={themed({ colors: { tint: '' } }).colors.tint} />
                        <Text text="Uploading your video for analysis..." style={themed($fileStatusText)} />
                      </View>
                      <View style={themed($progressBarContainer)}>
                        <View style={themed($progressBarBackground)}>
                          <View 
                            style={[
                              themed($progressBarFill), 
                              { width: `${uploadProgress}%` }
                            ]} 
                          />
                        </View>
                        <Text text={`${Math.round(uploadProgress)}%`} style={themed($progressText)} />
                      </View>
                    </View>
                  ) : uploadedVideoUrl ? (
                    <View style={themed($fileStatusItem)}>
                      <MaterialIcons name="check-circle" size={16} color={themed({ colors: { tint: '' } }).colors.tint} />
                      <Text text="Video uploaded successfully!" style={themed($fileStatusText)} />
                    </View>
                  ) : (
                    <View style={themed($fileStatusItem)}>
                      <MaterialIcons name="videocam" size={16} color={themed({ colors: { textDim: '' } }).colors.textDim} />
                      <Text text={`${selectedVideo.name} (${calculateFileSizeMB(selectedVideo.size)} MB)`} style={themed($fileStatusText)} />
                    </View>
                  )}
                </View>
              )}
            </View>

            {/* Difficulty Selection */}
            {/* <View style={themed($difficultySection)}>
              <Text preset="subheading" text="Tell us your level so we can tune the studio for you." style={themed($difficultyLabel)} />
              <View style={themed($difficultyOptions)}>
                {difficultyOptions.map((option) => (
                  <TouchableOpacity
                    key={option.value}
                    style={themed(selectedDifficulty === option.value ? $difficultyChipSelected : $difficultyChip)}
                    onPress={() => setSelectedDifficulty(option.value)}
                  >
                    <Text 
                      text={option.label} 
                      style={themed(selectedDifficulty === option.value ? $difficultyChipTextSelected : $difficultyChipText)} 
                    />
                  </TouchableOpacity>
                ))}
              </View>
            </View> */}

            {/* CTA Button */}
            <View style={themed($ctaContainer)}>
              <Button 
                text={loading ? "Analyzing..." : "Get Dance Breakdown"}
                onPress={handleDanceStepsBreakdown}
                disabled={loading}
                style={themed($ctaButton)}
                textStyle={themed($ctaButtonText)}
                RightAccessory={loading ? () => (
                  <ActivityIndicator size="small" color="white" style={{ marginLeft: 8 }} />
                ) : () => (
                  <MaterialIcons name="arrow-forward" size={1} color="white" style={{ marginLeft: 8 }} />
                )}
              />
            </View>
          </View>
        </View>

        {/* Trendy Videos Section */}
        <View style={themed($trendyVideosSection)}>
          <Text preset="subheading" text="Trendy Videos" style={themed($trendyVideosTitle)} />
          
          <View style={themed($gridContainer)}>
            {trendyVideos.map((video) => (
              <TouchableOpacity
                key={video.id}
                style={themed($gridCard)}
                onPress={() => handleTrendyVideoPress(video)}
                disabled={trendyVideoLoading === video.id}
              >
                <Image 
                  source={{ 
                    uri: video.thumbnailUrl 
                  }} 
                  style={themed($gridThumbnail)}
                  resizeMode="cover"
                  defaultSource={rnrImage1}
                  onError={(error) => {
                    console.log(`Failed to load thumbnail for ${video.youtubeUrl}:`, error)
                  }}
                  onLoad={() => {
                    console.log(`Successfully loaded thumbnail for ${video.youtubeUrl}`)
                  }}
                />
                
                {/* Loading Overlay */}
                {trendyVideoLoading === video.id && (
                  <View style={themed($gridLoadingOverlay)}>
                    <ActivityIndicator size="small" color={themed({ colors: { tint: '' } }).colors.tint} />
                    <Text text="Analyzing..." style={themed($gridLoadingText)} />
                  </View>
                )}
                
                <View style={themed($gridCardContent)}>
                  <Text text={video.title} style={themed($gridCardTitle)} numberOfLines={2} />
                  <View style={themed($gridCardDetails)}>
                    <Text text={`${video.duration} • ${video.views} views`} style={themed($gridCardDuration)} />
                    {/* <View style={themed($gridCardDifficulty)}>
                      <Text text={video.difficulty} style={themed($gridCardDifficultyText)} />
                    </View> */}
                  </View>
                  <TouchableOpacity 
                    style={themed($gridCardButton)}
                    onPress={() => handleTrendyVideoPress(video)}
                    disabled={trendyVideoLoading === video.id}
                  >
                    <Text text="Learn" style={themed($gridCardButtonText)} />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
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
    </Screen>
  )
}

// #region Styles

// Container style
const $container: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  paddingTop: spacing.lg,
  paddingBottom: spacing.xl,
})



const $cardFileUploadContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
})

const $cardFileUploadButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  borderWidth: 1,
  borderColor: colors.border,
  borderStyle: 'dashed',
  borderRadius: 8,
  padding: spacing.md,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: colors.background,
  minHeight: 100,
})

const $cardFileUploadPlaceholder: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  gap: spacing.sm,
})

const $cardFileUploadPlaceholderText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontWeight: '600',
  fontSize: 14,
})

const $cardFileUploadPlaceholderSubtext: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 12,
})

const $cardFileSelectedContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  gap: spacing.sm,
})

const $cardFileSelectedText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontWeight: '600',
  fontSize: 14,
})

const $cardFileSelectedName: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 12,
  textAlign: 'center',
})

// Card Difficulty Section
const $cardDifficultySection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
})

const $cardDifficultyLabel: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  marginBottom: spacing.sm,
  textAlign: 'left',
  fontSize: 16,
  fontWeight: '600',
})

const $cardDifficultyOptions: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  justifyContent: 'flex-start',
  gap: spacing.sm,
})

const $cardDifficultyChip: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: colors.background,
})

const $cardDifficultyChipSelected: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: colors.tint,
  backgroundColor: colors.tint,
})

const $cardDifficultyChipText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontWeight: '500',
  fontSize: 12,
})

const $cardDifficultyChipTextSelected: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontWeight: '500',
  fontSize: 12,
})

// Card CTA Section
const $cardCtaSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'flex-end',
})

const $cardCtaButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.tint,
  paddingVertical: spacing.sm,
  paddingHorizontal: spacing.lg,
  borderRadius: 8,
  alignItems: 'center',
  minWidth: 140,
})

const $cardCtaButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontWeight: '600',
  fontSize: 14,
})

// Header Styles
const $header: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xl,
  alignItems: 'center',
})

const $headerTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  textAlign: 'center',
  marginBottom: spacing.xs,
})

const $headerSubtitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  textAlign: 'center',
})

// Input Section
const $inputSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
})

const $urlInput: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
})

// Separator
const $separator: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  marginVertical: spacing.lg,
})

const $separatorLine: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  flex: 1,
  height: 1,
  backgroundColor: colors.border,
})

const $separatorText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.textDim,
  marginHorizontal: spacing.md,
  fontSize: 14,
  fontWeight: '500',
})



// Difficulty Section
const $difficultySection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xl,
})

const $difficultyLabel: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  marginBottom: spacing.md,
  textAlign: 'center',
})

const $difficultyOptions: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  justifyContent: 'center',
  gap: spacing.sm,
})

const $difficultyChip: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  paddingHorizontal: spacing.xs,
  paddingVertical: spacing.xxs,
  borderRadius: 20,
  borderWidth: 2,
  borderColor: colors.border,
  backgroundColor: colors.background,
})

const $difficultyChipSelected: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  paddingHorizontal: spacing.xs,
  paddingVertical: spacing.xxs,
  borderRadius: 20,
  borderWidth: 2,
  borderColor: colors.tint,
  backgroundColor: colors.tint,
})

const $difficultyChipText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontWeight: '600',
  fontSize: 14,
})

const $difficultyChipTextSelected: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontWeight: '600',
  fontSize: 14,
})

// CTA Section
const $ctaSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xl,
})

const $ctaButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.palette.neutral900,
  paddingVertical: spacing.sm,
  paddingHorizontal: spacing.xl,
  borderRadius: 12,
  alignItems: 'center',
})

const $ctaButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontWeight: 'bold',
  fontSize: 16,
})

// Trendy Videos Section
const $trendyVideosSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
})

const $trendyVideosTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  marginTop: spacing.lg,
  marginBottom: spacing.xs,
  textAlign: 'center',
})

const $trendyVideosSubtitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.textDim,
  marginBottom: spacing.lg,
  textAlign: 'center',
})

const $trendyVideosContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.sm,
})

const $trendyVideoCard: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  width: 160,
  marginRight: spacing.sm,
  backgroundColor: colors.background,
  borderRadius: 12,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.1,
  shadowRadius: 4,
  elevation: 3,
  borderWidth: 1,
  borderColor: colors.border,
})

const $trendyVideoThumbnail: ImageStyle = {
  width: '100%',
  height: 90,
  borderTopLeftRadius: 12,
  borderTopRightRadius: 12,
}

const $trendyVideoInfo: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  padding: spacing.sm,
})

const $trendyVideoTitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 14,
  fontWeight: '600',
  color: colors.text,
  marginBottom: 4,
})

const $trendyVideoViews: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  color: colors.textDim,
})

// Learn Button Styles
const $learnButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.tint,
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.xs,
  borderRadius: 8,
  marginTop: spacing.xs,
  alignSelf: 'flex-start',
})

const $learnButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 12,
  fontWeight: 'bold',
})

// Grid Layout Styles
const $gridContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  
})

const $gridCard: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  width: '48%',
  backgroundColor: colors.background,
  borderRadius: 12,
  marginBottom: spacing.md,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.1,
  shadowRadius: 4,
  elevation: 3,
  borderWidth: 1,
  borderColor: colors.border,
  overflow: 'hidden',
  position: 'relative', // Ensure proper positioning for overlay
})

const $gridThumbnail: ImageStyle = {
  width: '100%',
  height: 180,
}

const $gridCardInfo: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  padding: spacing.sm,
})

const $gridCardTitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 14,
  fontWeight: '600',
  color: colors.text,
  marginBottom: 4,
})

const $gridCardSubtitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  color: colors.textDim,
  marginBottom: 4,
})

const $gridCardDifficulty: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  backgroundColor: colors.background,
  borderRadius: 8,
  paddingHorizontal: spacing.xs,
  paddingVertical: spacing.xxs,
  borderWidth: 1,
  borderColor: colors.border,
})

const $gridCardDifficultyText: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 11,
  color: colors.tint,
  fontWeight: '500',
})

const $gridCardButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.tint,
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
  borderRadius: 6,
  alignSelf: 'flex-start',
})

const $gridCardButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 11,
  fontWeight: 'bold',
})

const $gridLoadingOverlay: ThemedStyle<ViewStyle> = ({ colors }) => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(0,0,0,0.8)',
  justifyContent: 'center',
  alignItems: 'center',
  zIndex: 10,
})

const $gridLoadingContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  justifyContent: 'center',
  padding: spacing.md,
  borderRadius: 12,
  backgroundColor: 'rgba(0,0,0,0.9)',
})

const $gridLoadingText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 14,
  fontWeight: '600',
  marginTop: 12,
  textAlign: 'center',
})

// Screen Loading Modal Styles
const $screenLoadingOverlay: ThemedStyle<ViewStyle> = ({ colors }) => ({
  flex: 1,
  backgroundColor: 'rgba(0,0,0,0.6)',
  justifyContent: 'center',
  alignItems: 'center',
})

const $screenLoadingContent: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.background,
  borderRadius: 16,
  padding: spacing.xl,
  alignItems: 'center',
  justifyContent: 'center',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 8,
  elevation: 8,
  minWidth: 280,
  maxWidth: 320,
})

const $screenLoadingTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  fontSize: 18,
  fontWeight: 'bold',
  marginTop: spacing.md,
  textAlign: 'center',
})

const $screenLoadingSubtitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.textDim,
  fontSize: 14,
  marginTop: spacing.xs,
  textAlign: 'center',
})

// Upload Section Styles
const $uploadSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xxs,
  paddingHorizontal: Platform.OS === 'web' ? spacing.xl : spacing.lg,
})

const $uploadSectionTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  marginBottom: spacing.xs,
  textAlign: 'left',
})

const $uploadSectionSubtitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.textDim,
  marginBottom: spacing.lg,
  textAlign: 'left',
})

const $uploadModeToggle: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  marginBottom: spacing.lg,
  gap: spacing.sm,
})

const $uploadModeButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  flex: 1,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: spacing.md,
  paddingHorizontal: spacing.lg,
  borderRadius: 12,
  borderWidth: 2,
  borderColor: colors.border,
  backgroundColor: colors.background,
  gap: spacing.xs,
})

const $uploadModeButtonActive: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  flex: 1,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: spacing.md,
  paddingHorizontal: spacing.lg,
  borderRadius: 12,
  borderWidth: 2,
  borderColor: colors.tint,
  backgroundColor: colors.tint,
  gap: spacing.xs,
})

const $uploadModeText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontWeight: '600',
  fontSize: 14,
})

const $uploadModeTextActive: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontWeight: '600',
  fontSize: 14,
})



const $inputLabel: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  marginBottom: spacing.sm,
  fontWeight: '600',
})

const $fileUploadContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
})

const $fileUploadButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  borderWidth: 2,
  borderColor: colors.border,
  borderStyle: 'dashed',
  borderRadius: 12,
  padding: spacing.xl,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: colors.background,
  minHeight: 120,
})

const $fileUploadPlaceholder: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  gap: spacing.sm,
})

const $fileUploadPlaceholderText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontWeight: '600',
  fontSize: 16,
})

const $fileUploadPlaceholderSubtext: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 14,
})

const $fileSelectedContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  gap: spacing.sm,
})

const $fileSelectedText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontWeight: '600',
  fontSize: 16,
})

const $fileSelectedName: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 14,
  textAlign: 'center',
})

// Grid Card Styles
const $gridCardContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  padding: spacing.sm,
  flex: 1,
  justifyContent: 'space-between',
})

const $gridCardDetails: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginVertical: spacing.xs,
})

const $gridCardDuration: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  color: colors.textDim,
  flex: 1,
})

// Learn Dance from Videos Section
const $learnSectionContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  
})

const $learnSectionHeader: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
})

const $learnSectionTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  textAlign: 'left',
  marginBottom: spacing.xs,
  fontSize: 24,
  fontWeight: 'bold',
})

const $learnSectionSubtitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  textAlign: 'left',
  fontSize: 16,
})

const $uploadOptionsContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  marginBottom: spacing.md,
  gap: spacing.sm,
})

const $uploadOption: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  flex: 1,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: spacing.sm,
  paddingHorizontal: spacing.md,
  borderRadius: 8,
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: colors.background,
  gap: spacing.xs,
})

const $uploadOptionActive: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  flex: 1,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: spacing.sm,
  paddingHorizontal: spacing.md,
  borderRadius: 8,
  borderWidth: 1,
  borderColor: colors.tint,
  backgroundColor: colors.tint,
  gap: spacing.xs,
})

const $uploadOptionText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontWeight: '600',
  fontSize: 12,
})

const $uploadOptionTextActive: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontWeight: '600',
  fontSize: 12,
})

const $inputContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
})

const $inputField: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.sm,
})

const $difficultyContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
})

const $ctaContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
})

// Main Card Container
const $mainCardContainer: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.background,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: 'transparent',
  
  marginBottom: spacing.lg,
})

// Video Source Section
const $videoSourceSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
})

const $videoSourceHeader: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: spacing.xs,
})

const $videoSourceIcon: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  width: 24,
  height: 24,
  borderRadius: 12,
  backgroundColor: colors.tint + '20',
  alignItems: 'center',
  justifyContent: 'center',
  marginRight: spacing.sm,
})

const $videoSourceTitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontWeight: '600',
  fontSize: 16,
})

const $videoSourceSubtitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.textDim,
  fontSize: 14,
  marginBottom: spacing.md,
})

const $inputRow: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  gap: spacing.sm,
  alignItems: 'flex-end',
})

const $urlInputContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
})

const $urlInputField: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: 0,
})

const $browseFilesButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  backgroundColor: colors.palette.neutral300,
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.sm,
  borderRadius: 8,
  gap: spacing.xs,
})

const $browseFilesText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontWeight: '600',
  fontSize: 14,
})

const $fileStatusContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginTop: spacing.sm,
})

const $fileStatusItem: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.xs,
})

const $fileStatusText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 14,
})

// Upload Progress Styles
const $uploadProgressContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.sm,
})

const $progressBarContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.sm,
})

const $progressBarBackground: ThemedStyle<ViewStyle> = ({ colors }) => ({
  flex: 1,
  height: 8,
  backgroundColor: colors.palette.neutral300,
  borderRadius: 4,
  overflow: 'hidden',
})

const $progressBarFill: ThemedStyle<ViewStyle> = ({ colors }) => ({
  height: '100%',
  backgroundColor: colors.tint,
  borderRadius: 4,
})

const $progressText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontSize: 12,
  fontWeight: '600',
  minWidth: 40,
  textAlign: 'right',
})

// Analysis Progress Styles
const $analysisProgressContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: '100%',
  marginVertical: spacing.md,
  gap: spacing.xs,
})

const $analysisProgressBarBackground: ThemedStyle<ViewStyle> = ({ colors }) => ({
  width: '100%',
  height: 12,
  backgroundColor: colors.palette.neutral300,
  borderRadius: 6,
  overflow: 'hidden',
})

const $analysisProgressBarFill: ThemedStyle<ViewStyle> = ({ colors }) => ({
  height: '100%',
  backgroundColor: colors.tint,
  borderRadius: 6,
})

const $analysisProgressText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  fontSize: 14,
  fontWeight: '600',
  textAlign: 'center',
  marginTop: spacing.xs,
})



// #endregion
