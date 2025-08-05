import { FC, useState } from "react"
import {
  Image,
  ImageStyle,
  TextStyle,
  View,
  ViewStyle,
  TouchableOpacity,
  ScrollView,
} from "react-native"

import { Screen } from "@/components/Screen"
import { Text } from "@/components/Text"
import { TextField } from "@/components/TextField"
import { DemoTabScreenProps } from "@/navigators/DemoNavigator"
import { useAppTheme } from "@/theme/context"
import { $styles } from "@/theme/styles"
import type { ThemedStyle } from "@/theme/types"

const rnrImage1 = require("@assets/images/demo/rnr-image-1.png")
const rnrImage2 = require("@assets/images/demo/rnr-image-2.png")
const rnrImage3 = require("@assets/images/demo/rnr-image-3.png")

export const DemoPodcastListScreen: FC<DemoTabScreenProps<"DemoPodcastList">> = (_props) => {
  const { themed } = useAppTheme()
  
  // New state for dance learning features
  const [videoUrl, setVideoUrl] = useState("")
  const [uploadedVideo, setUploadedVideo] = useState<string | null>(null)
  
  // Mock trendy videos data
  const trendyVideos = [
    { id: "1", title: "Hip Hop Basics", thumbnail: rnrImage1, views: "2.1M" },
    { id: "2", title: "Contemporary Flow", thumbnail: rnrImage2, views: "1.8M" },
    { id: "3", title: "Street Dance Moves", thumbnail: rnrImage3, views: "3.2M" },
    { id: "4", title: "Ballet Fundamentals", thumbnail: rnrImage1, views: "1.5M" },
    { id: "5", title: "Jazz Dance Steps", thumbnail: rnrImage2, views: "2.7M" },
  ]

  // Handle video URL input
  const handleVideoUrlChange = (text: string) => {
    setVideoUrl(text)
  }
  
  // Handle video upload
  const handleVideoUpload = () => {
    // Mock video upload - in real app, this would open file picker
    setUploadedVideo("mock-uploaded-video.mp4")
    setVideoUrl("")
  }
  
  // Handle dance steps breakdown
  const handleDanceStepsBreakdown = () => {
    // Mock function - in real app, this would analyze the video
    console.log("Analyzing dance steps for:", videoUrl || uploadedVideo)
  }
  
  // Handle trendy video selection
  const handleTrendyVideoPress = (video: any) => {
    console.log("Selected trendy video:", video.title)
  }

  return (
    <Screen preset="scroll" safeAreaEdges={["top"]} contentContainerStyle={$styles.flex1}>
      <View style={themed($container)}>
        {/* Dance Learning Section */}
        <View style={themed($danceLearningSection)}>
          <Text preset="heading" text="Learn dance from your favourite videos" style={themed($danceLearningTitle)} />
          
          {/* Video URL Input */}
          <View style={themed($inputContainer)}>
            <TextField
              value={videoUrl}
              onChangeText={handleVideoUrlChange}
              placeholder="Enter the URL from Youtube/Insta"
              style={themed($urlInput)}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              autoComplete="url"
              textContentType="URL"
            />
            <TouchableOpacity style={themed($uploadButton)} onPress={handleVideoUpload}>
              <Text text="Upload Video" style={themed($uploadButtonText)} />
            </TouchableOpacity>
          </View>
          
          {/* Dance Steps Breakdown CTA */}
          <TouchableOpacity style={themed($breakdownButton)} onPress={handleDanceStepsBreakdown}>
            <Text text="Dance Steps Breakdown" style={themed($breakdownButtonText)} />
          </TouchableOpacity>
          
          {/* Trendy Videos Section */}
          <View style={themed($trendyVideosSection)}>
            <Text preset="heading" text="Trendy Videos" style={themed($trendyVideosTitle)} />
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={themed($trendyVideosContainer)}
            >
              {trendyVideos.map((video) => (
                <TouchableOpacity
                  key={video.id}
                  style={themed($trendyVideoCard)}
                  onPress={() => handleTrendyVideoPress(video)}
                >
                  <Image source={video.thumbnail} style={themed($trendyVideoThumbnail)} />
                  <View style={themed($trendyVideoInfo)}>
                    <Text text={video.title} style={themed($trendyVideoTitle)} />
                    <Text text={`${video.views} views`} style={themed($trendyVideoViews)} />
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </View>
    </Screen>
  )
}

// #region Styles

// Container style
const $container: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  paddingTop: spacing.lg + spacing.xl,
  paddingBottom: spacing.lg,
})

// Dance Learning Styles
const $danceLearningSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xl,
  paddingBottom: spacing.lg,
})

const $danceLearningTitle: ThemedStyle<TextStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
  fontSize: 20,
  fontWeight: 'bold',
})

const $inputContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  marginBottom: spacing.md,
  gap: spacing.sm,
})

const $urlInput: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  flex: 1,
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: 8,
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
  fontSize: 16,
})

const $uploadButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.tint,
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.xs,
  borderRadius: 8,
  justifyContent: 'center',
})

const $uploadButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontWeight: 'bold',
  fontSize: 14,
})

const $breakdownButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.tint,
  paddingVertical: spacing.sm,
  paddingHorizontal: spacing.lg,
  borderRadius: 8,
  alignItems: 'center',
  marginBottom: spacing.lg,
})

const $breakdownButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontWeight: 'bold',
  fontSize: 16,
})

const $trendyVideosSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
})

const $trendyVideosTitle: ThemedStyle<TextStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
  fontSize: 18,
  fontWeight: 'bold',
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
// #endregion
