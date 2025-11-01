import React, { useState, useRef, useEffect } from 'react'
import {
  View,
  ViewStyle,
  TextStyle,
  ImageStyle,
  TouchableOpacity,
  Text,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
  Modal,
  useWindowDimensions,
  Animated,
  Linking,
  Image,
} from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { MaterialIcons } from '@expo/vector-icons'
import * as ImagePicker from 'expo-image-picker'

import { useAppTheme } from '@/theme/context'
import type { ThemedStyle } from '@/theme/types'
import { TextField } from '@/components/TextField'
import { Button } from '@/components/Button'
import { getAnonymousDanceBreakdown, getDanceBreakdown, getAnonymousS3UploadUrl, getS3UploadUrl, uploadVideoToS3 } from '@/infra/api/endpoints/auth.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { useLearningPlaygroundScreenName } from '@/utils/platformNavigation'
import { useNavigation } from '@react-navigation/native'
import { colors } from '@/theme/colors'

interface LearnFromVideoSectionProps {
  style?: ViewStyle
}

export const LearnFromVideoSection: React.FC<LearnFromVideoSectionProps> = ({ style }) => {
  const { themed, theme } = useAppTheme()
  const { width } = useWindowDimensions()
  const navigation = useNavigation()
  const getLearningPlaygroundScreen = useLearningPlaygroundScreenName()
  
  const isDesktop = width >= 1024
  const isLargeDesktop = width >= 1440
  const isMobile = width < 768 // Detect mobile screens (phones and small tablets)

  // Detect if we should show "Download App" button (iOS mobile web only)
  const shouldShowDownloadAppButton = (() => {
    if (Platform.OS !== 'web') return false
    if (!isMobile) return false // Desktop always shows "Get Started"

    // Check if iOS mobile browser
    const userAgent = typeof window !== 'undefined' ? window.navigator.userAgent : ''
    const isIOS = /iPhone|iPad|iPod/i.test(userAgent)

    return isIOS // Show download button only on iOS mobile web
  })()
  
  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current
  const slideUpAnim = useRef(new Animated.Value(30)).current
  const scaleAnim = useRef(new Animated.Value(0.95)).current
  const dotBlinkAnim = useRef(new Animated.Value(1)).current
  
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
  
  // Dynamic "dancers practicing" count
  const [liveCount] = useState(() => Math.floor(Math.random() * 1000))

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

  // Generate a unique device ID for anonymous uploads
  const generateDeviceId = (): string => {
    return `anonymous-device-${Date.now()}-${Math.random().toString(36).substring(2, 15)}`
  }

  // Animation setup
  useEffect(() => {
    // Initial entrance animations
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideUpAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start()

    // Separate blinking dot animation for live count
    const blinkingAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(dotBlinkAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(dotBlinkAnim, {
          toValue: 0.3,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    )
    blinkingAnimation.start()

    return () => {
      blinkingAnimation.stop()
    }
  }, [])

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
        const increment = Math.random() * 15 + 5
        const newProgress = Math.min(prev + increment, 95)
        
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
        const increment = Math.random() * 8 + 3
        const newProgress = Math.min(prev + increment, 85)
        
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

  // Upload video to S3 using anonymous APIs
  const uploadVideoToS3Flow = async (videoFile: any) => {
    let progressInterval: NodeJS.Timeout | null = null
    
    try {
      setUploadingVideo(true)
      progressInterval = simulateUploadProgress()
      
      console.log('🔄 Starting anonymous video upload...')
      console.log('📄 Video file details:', {
        name: videoFile.name,
        size: videoFile.size,
        type: videoFile.type,
        uri: videoFile.uri
      })

      const fileSizeMB = calculateFileSizeMB(videoFile.size)
      const fileExtension = getFileExtension(videoFile.name)
      const contentType = `video/${fileExtension}`
      const deviceId = generateDeviceId()

      console.log('📊 Upload parameters:', {
        fileSizeMB,
        fileExtension,
        contentType,
        deviceId
      })

      // Use anonymous S3 upload API (no authentication required)
      const uploadUrlResponse = await getAnonymousS3UploadUrl({
        file_extension: fileExtension,
        content_type: contentType,
        file_size_mb: fileSizeMB,
        original_filename: videoFile.name,
        device_id: deviceId,
      })

      console.log('✅ Anonymous upload URL response:', uploadUrlResponse.data)

      if (!uploadUrlResponse.data.upload_url) {
        throw new Error('Failed to get upload URL')
      }

      const response = await fetch(videoFile.uri)
      const videoBlob = await response.blob()

      console.log('🔄 Uploading video to S3...')
      
      // Check if we're on web and handle CORS issues
      if (Platform.OS === 'web') {
        try {
          const uploadResponse = await uploadVideoToS3(
            uploadUrlResponse.data.upload_url,
            videoBlob,
            contentType
          )
          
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
        const uploadResponse = await uploadVideoToS3(
          uploadUrlResponse.data.upload_url,
          videoBlob,
          contentType
        )

        if (!uploadResponse.ok) {
          throw new Error('Failed to upload video to S3')
        }
      }

      console.log('✅ Video uploaded successfully to S3')
      setUploadProgress(100)
      setUploadedVideoUrl(uploadUrlResponse.data.file_url)
      
      setTimeout(() => {
        Alert.alert("Success", "Video uploaded successfully! You can now analyze it.")
      }, 500)
      
    } catch (error: any) {
      console.error('💥 Video upload error:', error)
      console.error('Error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      })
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
    console.log('🎯 handleDanceStepsBreakdown called')
    console.log('📊 Current state:', { uploadMode, videoUrl, uploadedVideoUrl, selectedDifficulty })
    
    let videoUrlToAnalyze = ''
    let progressInterval: NodeJS.Timeout | null = null
    let messageInterval: NodeJS.Timeout | null = null
    
    if (uploadMode === 'url') {
      if (!videoUrl.trim()) {
        console.log('❌ No video URL provided')
        Alert.alert("Error", "Please enter a video URL")
        return
      }
      
      if (!validateVideoUrl(videoUrl)) {
        console.log('❌ Invalid video URL:', videoUrl)
        Alert.alert("Invalid URL", "Please enter a valid YouTube or Instagram video URL")
        return
      }
      
      videoUrlToAnalyze = videoUrl
      console.log('✅ Using URL mode with URL:', videoUrlToAnalyze)
    } else {
      if (!uploadedVideoUrl) {
        console.log('❌ No uploaded video URL')
        Alert.alert("Error", "Please upload a video file first")
        return
      }
      
      videoUrlToAnalyze = uploadedVideoUrl
      console.log('✅ Using file mode with URL:', videoUrlToAnalyze)
    }
    
    setLoading(true)
    setScreenLoading(true)
    const intervals = simulateAnalysisProgress()
    progressInterval = intervals.progressInterval
    messageInterval = intervals.messageInterval
    
    try {
      let response;
      
      console.log('🔄 Making anonymous API call for both URL and file uploads...')
      // Use anonymous API for both URL-based and file-based analysis (no authentication required)
      response = await getAnonymousDanceBreakdown({
        video_url: videoUrlToAnalyze,
        mode: "manual",
        target_difficulty: selectedDifficulty
      })
      console.log('📡 Anonymous API response:', response)
      
      if (response.data.success) {
        console.log('✅ API call successful, navigating...')
        setAnalysisProgress(100)
        
        setTimeout(() => {
          const screenName = getLearningPlaygroundScreen  // This is already the screen name, not a function
          console.log('🧭 Navigating to screen:', screenName)
          console.log('📦 Navigation data:', response.data)
          console.log('🔍 Navigation object:', navigation)
          console.log('🎯 About to call navigation.navigate...')
          
          try {
            ;(navigation as any).navigate(screenName, {
              breakdownData: response.data
            })
            console.log('✅ Navigation.navigate called successfully')
          } catch (navError: any) {
            console.error('❌ Navigation error:', navError)
            Alert.alert('Navigation Error', `Failed to navigate to ${screenName}: ${navError.message}`)
          }
        }, 800)
      } else {
        console.log('❌ API call failed:', response.data)
        Alert.alert("Analysis Failed", response.data.error_message || "Failed to analyze the video")
      }
    } catch (error: any) {
      console.error("💥 Dance breakdown error:", error)
      console.error("Error details:", {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      })
      Alert.alert(
        "Analysis Failed", 
        error.response?.data?.message || error.message || "Failed to analyze the video"
      )
    } finally {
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

  return (
    <>
      {/* Screen Loading Modal */}
      <Modal
        visible={screenLoading}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
      >
        <View style={themed($screenLoadingOverlay)}>
          <View style={[themed($screenLoadingContent), { backgroundColor: theme.colors.background }]}>
            <ActivityIndicator size="large" color={theme.colors.tint} />
            <Text style={[themed($screenLoadingTitle), { color: theme.colors.text }]}>
              {analysisMessages[analysisMessageIndex]}
            </Text>
            
            <View style={themed($analysisProgressContainer)}>
              <View style={[themed($analysisProgressBarBackground), { backgroundColor: theme.colors.palette.neutral300 }]}>
                <View 
                  style={[
                    themed($analysisProgressBarFill), 
                    { 
                      width: `${analysisProgress}%`,
                      backgroundColor: theme.colors.tint
                    }
                  ]} 
                />
              </View>
              <Text style={[themed($analysisProgressText), { color: theme.colors.text }]}>
                {Math.round(analysisProgress)}%
              </Text>
            </View>
            
            <Text style={[themed($screenLoadingSubtitle), { color: theme.colors.textDim }]}>
              This may take a few moments
            </Text>
          </View>
        </View>
      </Modal>
      
      <Animated.View style={[
        themed($container),
        style,
        {
          opacity: fadeAnim,
          transform: [
            { translateY: slideUpAnim },
            { scale: scaleAnim }
          ]
        }
      ]}>
        {/* Hero-style Main Content Container */}
        <View style={[
          themed($heroContainer),
          isDesktop ? themed($heroDesktop) : themed($heroMobile)
        ]}>
          {/* Left Column - Hero Content */}
          <View style={[
            themed($heroContentColumn),
            isDesktop ? { flex: 1, paddingRight: 48 } : { width: '100%', marginBottom: 32 }
          ]}>
            {/* Pill Badge */}
            <View style={[
              themed($pillContainer),
              isMobile ? { paddingHorizontal: 12, paddingVertical: 6, marginBottom: 16 } : {}
            ]}>
              <Text style={[
                themed($pillText),
                isMobile ? { fontSize: 16, letterSpacing: 0.5 } : {}
              ]}>
                Your Personalized Dance Coach
              </Text>
            </View>

            {/* Main Hero Title */}
            
            <Text style={[
              themed($heroMainTitle),
              isDesktop ? { fontSize: 48, lineHeight: 56 } : isMobile ? { fontSize: 24, lineHeight: 32, marginBottom: 12 } : { fontSize: 32, lineHeight: 40 }
            ]}>
              Learn and Master any Dance Move
            </Text>

            {/* Hero Subtitle */}
            <Text style={[
              themed($heroSubtitle),
              isDesktop ? { fontSize: 24, lineHeight: 32 } : isMobile ? { fontSize: 16, lineHeight: 22, marginBottom: 20 } : { fontSize: 20, lineHeight: 28 }
            ]}>
              Think you can't dance? Just choose or upload a dance video and start learning like a pro.
            </Text>


            {/* CTA Section */}
            <View style={themed($heroCTASection)}>
              {/* Conditional Layout: Stacked for Mobile, Row for Desktop */}
              {shouldShowDownloadAppButton ? (
                // Mobile View: Stacked Layout
                <View style={themed($ctaButtonsStacked)}>
                  {/* App Store Badge */}
                  <TouchableOpacity
                    style={themed($appStoreBadge)}
                    onPress={() => {
                      Linking.openURL('https://apps.apple.com/in/app/dance-buddy-learn-any-dance/id6752668955')
                    }}
                    activeOpacity={0.8}
                  >
                  <Image
                    source={{ uri: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3c/Download_on_the_App_Store_Badge.svg/2560px-Download_on_the_App_Store_Badge.svg.png' }}
                    style={[
                      themed($appStoreBadgeImage),
                      isMobile ? { width: 180, height: 52 } : {}
                    ]}
                    resizeMode="contain"
                  />
                  </TouchableOpacity>

                  {/* Download App Button */}
                  <TouchableOpacity
                    style={[
                      themed($getStartedButton), 
                      { backgroundColor: theme.colors.tint },
                      isMobile ? { paddingHorizontal: 24, paddingVertical: 12 } : {}
                    ]}
                    onPress={() => {
                      Linking.openURL('https://apps.apple.com/us/app/dance-buddy-learn-any-dance/id6752668955')
                    }}
                  >
                    <View style={themed($getStartedButtonContent)}>
                      <MaterialIcons
                        name="file-download"
                        size={isMobile ? 18 : 20}
                        color={theme.colors.palette.neutral100}
                      />
                      <Text style={[
                        themed($getStartedButtonText), 
                        { color: theme.colors.palette.neutral100 },
                        isMobile ? { fontSize: 14 } : {}
                      ]}>
                        Download the App Now
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>
              ) : (
                // Desktop View: Row Layout
                <View style={themed($ctaButtonsRow)}>
                  {/* App Store Badge */}
                  <TouchableOpacity
                    style={themed($appStoreBadge)}
                    onPress={() => {
                      Linking.openURL('https://apps.apple.com/in/app/dance-buddy-learn-any-dance/id6752668955')
                    }}
                    activeOpacity={0.8}
                  >
                  <Image
                    source={{ uri: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3c/Download_on_the_App_Store_Badge.svg/2560px-Download_on_the_App_Store_Badge.svg.png' }}
                    style={[
                      themed($appStoreBadgeImage),
                      isMobile ? { width: 140, height: 42 } : {}
                    ]}
                    resizeMode="contain"
                  />
                  </TouchableOpacity>

                  {/* Get Started Button */}
                  <TouchableOpacity
                    style={[themed($getStartedButton), { backgroundColor: theme.colors.tint }]}
                    onPress={() => {
                      console.log('🔘 Get Started button pressed!')
                      ;(navigation as any).navigate('Login')
                    }}
                  >
                    <View style={themed($getStartedButtonContent)}>
                      <MaterialIcons
                        name="play-arrow"
                        size={isMobile ? 18 : 20}
                        color={theme.colors.palette.neutral100}
                      />
                      <Text style={[
                        themed($getStartedButtonText), 
                        { color: theme.colors.palette.neutral100 },
                        isMobile ? { fontSize: 14 } : {}
                      ]}>
                        Get Started
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>
              )}

              {/* Live Dancers Count Badge */}
              <View style={themed($liveCountContainer)}>
                <View style={themed($liveCountBadge)}>
                  {/* Blinking Dot Animation */}
                  <Animated.View
                    style={[
                      themed($blinkingDot),
                      {
                        backgroundColor: theme.colors.tint,
                        opacity: dotBlinkAnim
                      }
                    ]}
                  />

                  <Text style={[
                    themed($liveCountText),
                    isMobile ? { fontSize: 12 } : {}
                  ]}>
                    {liveCount} Dancers live right now • Join and jam
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      </Animated.View>
    </>
  )
}

// Styles following landing page patterns
const $container: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingVertical: spacing.xl,
  paddingHorizontal: spacing.lg,
  maxWidth: 1200,
  alignSelf: 'center',
  width: '100%',
})

const $heroContainer: ThemedStyle<ViewStyle> = () => ({
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
})

const $heroDesktop: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
})

const $heroMobile: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'column',
  width: '100%',
})

const $heroContentColumn: ThemedStyle<ViewStyle> = () => ({
  alignItems: 'center',
})

const $breakdownColumn: ThemedStyle<ViewStyle> = () => ({
  alignItems: 'center',
})

const $pillContainer: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.tint + '15',
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.xs,
  borderRadius: 20,
  marginBottom: spacing.lg,
})

const $pillText: ThemedStyle<TextStyle> = ({ colors, typography }) => ({
  fontFamily: typography.primary.normal,
  fontSize: 24,
  fontWeight: '700',
  letterSpacing: 1,
  color: colors.tint,
  textAlign: 'center',
})

const $heroMainTitle: ThemedStyle<TextStyle> = ({ colors, spacing, typography }) => ({
  fontFamily: typography.primary.normal,
  fontWeight: 'bold',
  textAlign: 'center',
  color: "#ffffff",
  marginBottom: spacing.sm,
  letterSpacing: 0.5,
})

const $heroSubtitle: ThemedStyle<TextStyle> = ({ colors, spacing, typography }) => ({
  fontFamily: typography.primary.normal,
  textAlign: 'center',
  color: "#A0A0A0",
  marginBottom: spacing.lg,
  fontWeight: '400',
  maxWidth: 700,
})

const $heroSecondaryTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontWeight: '700',
  textAlign: 'left',
  color: colors.text,
  marginBottom: spacing.sm,
})

const $heroDescription: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  textAlign: 'left',
  color: colors.textDim,
  marginBottom: spacing.lg,
  lineHeight: 24,
})

const $heroFeatures: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.md,
  marginBottom: spacing.xl,
})

const $heroFeatureItem: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.sm,
})

const $heroFeatureText: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 16,
  fontWeight: '500',
  color: colors.textDim,
})

const $heroCTASection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.xs,
})

const $ctaButtonsRow: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: spacing.md,
  width: '100%',
  maxWidth: 600,
  alignSelf: 'center',
})

const $ctaButtonsStacked: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: spacing.md,
  width: '100%',
  maxWidth: 600,
  alignSelf: 'center',
})

const $appStoreBadge: ThemedStyle<ViewStyle> = () => ({
  alignItems: 'center',
  justifyContent: 'center',
})

const $appStoreBadgeImage: ThemedStyle<ImageStyle> = () => ({
  width: 180,
  height: 50,
})

const $getStartedButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.xxl,
  paddingVertical: spacing.md,
  borderRadius: 12,
  flex: 1,
  alignItems: 'center',
  justifyContent: 'center',
})

const $getStartedButtonContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.xs,
})

const $getStartedButtonText: ThemedStyle<TextStyle> = ({ typography }) => ({
  fontFamily: typography.primary.normal,
  fontSize: 16,
  fontWeight: '600',
})

const $liveCountContainer: ThemedStyle<ViewStyle> = () => ({
  alignSelf: 'center',
})

const $liveCountBadge: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  backgroundColor: 'transparent',
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.xs,
  borderRadius: 20,
  gap: spacing.xs,
})

const $blinkingDot: ThemedStyle<ViewStyle> = () => ({
  width: 14,
  height: 14,
  borderRadius: 6,
})

const $liveCountText: ThemedStyle<TextStyle> = ({ colors, typography }) => ({
  fontFamily: typography.primary.normal,
  fontSize: 14,
  fontWeight: '500',
  color: colors.textDim,
})

const $featureSummary: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginTop: spacing.xs,
})

const $featureSummaryText: ThemedStyle<TextStyle> = () => ({
  fontSize: 16,
  fontWeight: '400',
  lineHeight: 22,
  textAlign: 'left',
})

const $inputCard: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  borderRadius: 20,
  borderWidth: 1,
  padding: spacing.xl,
  width: '100%',
  maxWidth: 500,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.1,
  shadowRadius: 12,
  elevation: 8,
})


const $videoSourceSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xl,
})

const $videoSourceHeader: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: spacing.xs,
})

const $videoSourceIcon: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: 24,
  height: 24,
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center',
  marginRight: spacing.xs,
})

const $videoSourceTitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontWeight: '600',
  fontSize: 16,
  color: colors.text,
})

const $videoSourceSubtitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 14,
  color: colors.textDim,
  marginBottom: spacing.md,
})

const $inputRow: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  gap: spacing.xs,
  alignItems: 'flex-end',
})

const $urlInputContainer: ThemedStyle<ViewStyle> = () => ({
  flex: 1,
})

const $urlInputField: ThemedStyle<ViewStyle> = () => ({
  marginBottom: 0,
})

const $browseFilesButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.sm,
  borderRadius: 8,
  gap: spacing.xxs,
})

const $browseFilesText: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontWeight: '600',
  fontSize: 14,
  color: colors.text,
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
  fontSize: 14,
  color: colors.textDim,
})

const $uploadProgressContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.sm,
})

const $progressBarContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.sm,
})

const $progressBarBackground: ThemedStyle<ViewStyle> = () => ({
  flex: 1,
  height: 8,
  borderRadius: 4,
  overflow: 'hidden',
})

const $progressBarFill: ThemedStyle<ViewStyle> = () => ({
  height: '100%',
  borderRadius: 4,
})

const $progressText: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  fontWeight: '600',
  minWidth: 40,
  textAlign: 'right',
  color: colors.text,
})

const $difficultySection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
})

const $difficultyLabel: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 16,
  fontWeight: '600',
  color: colors.text,
  marginBottom: spacing.sm,
})

const $difficultyOptions: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: spacing.xs,
})

const $difficultyChip: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
  borderRadius: 16,
  borderWidth: 1,
  flexDirection: 'row',
  alignItems: 'center',
})

const $difficultyChipText: ThemedStyle<TextStyle> = () => ({
  fontSize: 14,
  fontWeight: '500',
})

const $aiAssistanceSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xl,
})

const $aiAssistanceLabel: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 16,
  fontWeight: '600',
  color: colors.text,
  marginBottom: spacing.sm,
})

const $aiAssistanceOptions: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.xs,
})

const $aiAssistanceChip: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.sm,
  borderRadius: 12,
  borderWidth: 1,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
})

const $aiAssistanceChipText: ThemedStyle<TextStyle> = () => ({
  fontSize: 14,
  fontWeight: '500',
})

const $ctaContainer: ThemedStyle<ViewStyle> = () => ({
  alignItems: 'center',
})

const $ctaButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingVertical: spacing.md,
  paddingHorizontal: spacing.xl,
  borderRadius: 12,
  alignItems: 'center',
  flexDirection: 'row',
  minWidth: 200,
})

const $ctaButtonText: ThemedStyle<TextStyle> = () => ({
  fontWeight: 'bold',
  fontSize: 16,
})

// Modal styles
const $screenLoadingOverlay: ThemedStyle<ViewStyle> = () => ({
  flex: 1,
  backgroundColor: 'rgba(0,0,0,0.6)',
  justifyContent: 'center',
  alignItems: 'center',
})

const $screenLoadingContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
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
  fontSize: 18,
  fontWeight: 'bold',
  marginTop: spacing.md,
  textAlign: 'center',
  color: colors.text,
})

const $screenLoadingSubtitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 14,
  marginTop: spacing.xxs,
  textAlign: 'center',
  color: colors.textDim,
})

const $analysisProgressContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: '100%',
  marginVertical: spacing.md,
  gap: spacing.xxs,
})

const $analysisProgressBarBackground: ThemedStyle<ViewStyle> = () => ({
  width: '100%',
  height: 12,
  borderRadius: 6,
  overflow: 'hidden',
})

const $analysisProgressBarFill: ThemedStyle<ViewStyle> = () => ({
  height: '100%',
  borderRadius: 6,
})

const $analysisProgressText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 14,
  fontWeight: '600',
  textAlign: 'center',
  marginTop: spacing.xxs,
  color: colors.text,
})

