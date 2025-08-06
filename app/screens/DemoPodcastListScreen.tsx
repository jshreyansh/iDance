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
} from "react-native"

import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { TextField } from "@/components/TextField"
import { Button } from "@/components/Button"
import { DemoTabScreenProps } from "@/navigators/DemoNavigator"
import { useAppTheme } from "@/theme/context"
import { $styles } from "@/theme/styles"
import type { ThemedStyle } from "@/theme/types"
import { useNavigation } from "@react-navigation/native"
import { getDanceBreakdown, getDanceBreakdowns } from "@/infra/api/endpoints/auth.api"
import { getToken } from "@/infra/storage/tokenStorage"
import { MaterialIcons } from '@expo/vector-icons'
import { FeedHeader } from '@/components/FeedHeader'
const rnrImage1 = require("@assets/images/demo/rnr-image-1.png")
const rnrImage2 = require("@assets/images/demo/rnr-image-2.png")
const rnrImage3 = require("@assets/images/demo/rnr-image-3.png")

interface DanceBreakdown {
  _id: string
  videoUrl: string
  title: string
  duration: number
  bpm: number | null
  difficultyLevel: string
  totalSteps: number
  success: boolean
  createdAt: string
  userProfile: {
    displayName: string
    avatarUrl: string
  }
  id: string
  thumbnailUrl: string
  durationFormatted: string
}

interface DanceBreakdownsResponse {
  breakdowns: DanceBreakdown[]
  total: number
  page: number
  limit: number
  hasMore: boolean
}

export const DemoPodcastListScreen: FC<DemoTabScreenProps<"DemoPodcastList">> = (_props) => {
  const { themed } = useAppTheme()
  const navigation = useNavigation()
  
  // State for dance learning features
  const [videoUrl, setVideoUrl] = useState("")
  const [selectedDifficulty, setSelectedDifficulty] = useState("beginner")
  const [loading, setLoading] = useState(false)
  const [breakdowns, setBreakdowns] = useState<DanceBreakdown[]>([])
  const [breakdownsLoading, setBreakdownsLoading] = useState(false)

  // URL validation regex
  const validateVideoUrl = (url: string): boolean => {
    const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+/
    const instagramRegex = /^(https?:\/\/)?(www\.)?(instagram\.com)\/.+/
    
    return youtubeRegex.test(url) || instagramRegex.test(url)
  }

  // Handle video URL input
  const handleVideoUrlChange = (text: string) => {
    setVideoUrl(text)
  }
  

  
  // Handle dance steps breakdown
  const handleDanceStepsBreakdown = async () => {
    if (!videoUrl.trim()) {
      Alert.alert("Error", "Please enter a video URL")
      return
    }
    
    if (!validateVideoUrl(videoUrl)) {
      Alert.alert("Invalid URL", "Please enter a valid YouTube or Instagram video URL")
      return
    }
    
    setLoading(true)
    
    try {
      const token = await getToken()
      if (!token) {
        Alert.alert("Error", "Please log in to use this feature")
        setLoading(false)
        return
      }
      
      const response = await getDanceBreakdown(token, {
        video_url: videoUrl,
        mode: "manual",
        target_difficulty: selectedDifficulty
      })
      
      if (response.data.success) {
        // Navigate to LearningPlayground with the breakdown data
        ;(navigation as any).navigate("LearningPlayground", {
          breakdownData: response.data
        })
      } else {
        Alert.alert("Analysis Failed", response.data.error_message || "Failed to analyze the video")
      }
    } catch (error: any) {
      console.error("Dance breakdown error:", error)
      Alert.alert(
        "Analysis Failed", 
        error.response?.data?.message || error.message || "Failed to analyze the video"
      )
    } finally {
      setLoading(false)
    }
  }
  
  // Fetch breakdowns on component mount
  useEffect(() => {
    fetchBreakdowns()
  }, [])

  const fetchBreakdowns = async () => {
    setBreakdownsLoading(true)
    try {
      const token = await getToken()
      if (!token) {
        console.log("No token available")
        setBreakdownsLoading(false)
        return
      }
      
      const response = await getDanceBreakdowns(token)
      if (response.data.breakdowns) {
        console.log(`Fetched ${response.data.breakdowns.length} breakdowns`)
        response.data.breakdowns.forEach((breakdown: DanceBreakdown, index: number) => {
          console.log(`Breakdown ${index + 1}:`, {
            videoUrl: breakdown.videoUrl,
            thumbnailUrl: breakdown.thumbnailUrl,
            title: breakdown.title
          })
        })
        setBreakdowns(response.data.breakdowns)
      }
    } catch (error: any) {
      console.error("Failed to fetch breakdowns:", error)
    } finally {
      setBreakdownsLoading(false)
    }
  }

  // Handle breakdown selection
  const handleBreakdownPress = (breakdown: DanceBreakdown) => {
    console.log("Selected breakdown:", breakdown.title)
    setVideoUrl(breakdown.videoUrl)
  }

  // Generate YouTube thumbnail URL
  const getYouTubeThumbnail = (videoUrl: string): string => {
    // Handle YouTube Shorts URLs
    if (videoUrl.includes('/shorts/')) {
      const videoId = videoUrl.match(/\/shorts\/([^?&\/\s]{11})/)?.[1]
      if (videoId) {
        console.log(`Generated thumbnail for Shorts: https://img.youtube.com/vi/${videoId}/hqdefault.jpg`)
        return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
      }
    }
    
    // Handle regular YouTube URLs
    const videoId = videoUrl.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/)?.[1]
    if (videoId) {
      console.log(`Generated thumbnail for regular: https://img.youtube.com/vi/${videoId}/hqdefault.jpg`)
      return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
    }
    
    console.log(`Failed to extract video ID from: ${videoUrl}`)
    return ""
  }

  const difficultyOptions = [
    { value: "beginner", label: "Beginner" },
    { value: "intermediate", label: "Intermediate" },
    { value: "advanced", label: "Advanced" },
  ]

  return (
    <Screen preset="scroll" safeAreaEdges={["top"]} contentContainerStyle={$styles.flex1}>
      <View style={themed($container)}>
        {/* Header */}
        <View style={themed($header)}>
          <Text preset="heading" text="Learn Dance from Videos" style={themed($headerTitle)} />
          <Text preset="subheading" text="Get step-by-step breakdowns of your favorite dance videos" style={themed($headerSubtitle)} />
        </View>

        {/* Video URL Input */}
        <View style={themed($inputSection)}>
          <TextField
            label="Video URL"
            placeholder="Enter YouTube or Instagram video URL"
            value={videoUrl}
            onChangeText={handleVideoUrlChange}
            containerStyle={themed($urlInput)}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            autoComplete="url"
            textContentType="URL"
          />
        </View>



        {/* Difficulty Selection */}
        <View style={themed($difficultySection)}>
          <Text preset="subheading" text="Difficulty Level" style={themed($difficultyLabel)} />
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
        </View>

        {/* CTA Button */}
        <View style={themed($ctaSection)}>
          <Button 
            text={loading ? "Analyzing..." : "Get Dance Breakdown"}
            onPress={handleDanceStepsBreakdown}
            disabled={loading}
            style={themed($ctaButton)}
            textStyle={themed($ctaButtonText)}
            RightAccessory={loading ? () => (
              <ActivityIndicator size="small" color="white" style={{ marginLeft: 8 }} />
            ) : undefined}
          />
        </View>

        {/* Dance Breakdowns Section */}
        <View style={themed($trendyVideosSection)}>
          <Text preset="heading" text="Recent Dance Breakdowns" style={themed($trendyVideosTitle)} />
          <Text preset="subheading" text="Learn from these analyzed videos" style={themed($trendyVideosSubtitle)} />
          
          {breakdownsLoading ? (
            <View style={{ paddingVertical: 20, alignItems: 'center' }}>
              <ActivityIndicator size="large" color={themed({ colors: { tint: '' } }).colors.tint} />
              <Text text="Loading breakdowns..." style={{ marginTop: 8, color: themed({ colors: { textDim: '' } }).colors.textDim }} />
            </View>
          ) : (
            <View style={themed($gridContainer)}>
              {breakdowns.map((breakdown) => (
                <TouchableOpacity
                  key={breakdown._id}
                  style={themed($gridCard)}
                  onPress={() => handleBreakdownPress(breakdown)}
                >
                  <Image 
                    source={{ 
                      uri: breakdown.thumbnailUrl || getYouTubeThumbnail(breakdown.videoUrl) 
                    }} 
                    style={themed($gridThumbnail)}
                    resizeMode="cover"
                    defaultSource={rnrImage1}
                    onError={(error) => {
                      console.log(`Failed to load thumbnail for ${breakdown.videoUrl}:`, error)
                    }}
                    onLoad={() => {
                      console.log(`Successfully loaded thumbnail for ${breakdown.videoUrl}`)
                    }}
                  />
                  <View style={themed($gridCardInfo)}>
                    <Text text={breakdown.title} style={themed($gridCardTitle)} numberOfLines={2} />
                    <Text text={`${breakdown.totalSteps} steps • ${breakdown.durationFormatted}`} style={themed($gridCardSubtitle)} />
                    <Text text={breakdown.difficultyLevel} style={themed($gridCardDifficulty)} />
                    <TouchableOpacity
                      style={themed($gridLearnButton)}
                      onPress={() => handleBreakdownPress(breakdown)}
                    >
                      <Text text="Learn" style={themed($gridLearnButtonText)} />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </View>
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

// Upload Section
const $uploadSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xl,
  alignItems: 'center',
})

const $uploadButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.background,
  borderWidth: 2,
  borderColor: colors.tint,
  paddingHorizontal: spacing.xl,
  paddingVertical: spacing.md,
  borderRadius: 12,
  minWidth: 200,
})

const $uploadButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.tint,
  fontWeight: 'bold',
  fontSize: 16,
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
  paddingHorizontal: spacing.lg,
  paddingVertical: spacing.sm,
  borderRadius: 20,
  borderWidth: 2,
  borderColor: colors.border,
  backgroundColor: colors.background,
})

const $difficultyChipSelected: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  paddingHorizontal: spacing.lg,
  paddingVertical: spacing.sm,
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
  backgroundColor: colors.tint,
  paddingVertical: spacing.lg,
  paddingHorizontal: spacing.xl,
  borderRadius: 12,
  alignItems: 'center',
})

const $ctaButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontWeight: 'bold',
  fontSize: 18,
})

// Trendy Videos Section
const $trendyVideosSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
})

const $trendyVideosTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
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
  paddingHorizontal: spacing.sm,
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

const $gridCardDifficulty: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 11,
  color: colors.tint,
  fontWeight: '500',
  marginBottom: 8,
})

const $gridLearnButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.tint,
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
  borderRadius: 6,
  alignSelf: 'flex-start',
})

const $gridLearnButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 11,
  fontWeight: 'bold',
})

// #endregion
