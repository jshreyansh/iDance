import React from 'react'
import { View, StyleSheet, ScrollView } from 'react-native'
import { Text } from './Text'
import { VideoPlayer } from './VideoPlayer'
import { useAppTheme } from '@/theme/context'
import { VideoDimensions, createVideoDimensions } from '@/utils/videoHelpers'

/**
 * Test component to demonstrate video dimension integration
 * This component shows how different video orientations render
 * with the new VideoPlayer component and dimension system.
 */
export const VideoDimensionTest: React.FC = () => {
  const { theme } = useAppTheme()

  // Sample video dimensions for testing
  const portraitDimensions: VideoDimensions = createVideoDimensions(720, 1280) // 9:16
  const landscapeDimensions: VideoDimensions = createVideoDimensions(1920, 1080) // 16:9
  const squareDimensions: VideoDimensions = createVideoDimensions(600, 600) // 1:1
  
  // Sample video URLs (these would come from your actual video content)
  const sampleVideoUrl = "https://sample-video-url.mp4" // Replace with actual video URL

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>
        Video Dimension System Test
      </Text>
      
      {/* Portrait Video Example */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
          Portrait Video (9:16)
        </Text>
        <Text style={[styles.dimensionInfo, { color: theme.colors.textDim }]}>
          {portraitDimensions.width}×{portraitDimensions.height} • {portraitDimensions.aspectRatio} • {portraitDimensions.orientation}
        </Text>
        <VideoPlayer
          videoUrl={sampleVideoUrl}
          videoDimensions={portraitDimensions}
          autoPlay={false}
          muted={true}
          loop={true}
          style={styles.videoContainer}
        />
      </View>

      {/* Landscape Video Example */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
          Landscape Video (16:9)
        </Text>
        <Text style={[styles.dimensionInfo, { color: theme.colors.textDim }]}>
          {landscapeDimensions.width}×{landscapeDimensions.height} • {landscapeDimensions.aspectRatio} • {landscapeDimensions.orientation}
        </Text>
        <VideoPlayer
          videoUrl={sampleVideoUrl}
          videoDimensions={landscapeDimensions}
          autoPlay={false}
          muted={true}
          loop={true}
          style={styles.videoContainer}
        />
      </View>

      {/* Square Video Example */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
          Square Video (1:1)
        </Text>
        <Text style={[styles.dimensionInfo, { color: theme.colors.textDim }]}>
          {squareDimensions.width}×{squareDimensions.height} • {squareDimensions.aspectRatio} • {squareDimensions.orientation}
        </Text>
        <VideoPlayer
          videoUrl={sampleVideoUrl}
          videoDimensions={squareDimensions}
          autoPlay={false}
          muted={true}
          loop={true}
          style={styles.videoContainer}
        />
      </View>

      {/* No Dimensions (Fallback) Example */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
          No Dimensions (Fallback)
        </Text>
        <Text style={[styles.dimensionInfo, { color: theme.colors.textDim }]}>
          Uses fallback dimensions with detection
        </Text>
        <VideoPlayer
          videoUrl={sampleVideoUrl}
          // No videoDimensions prop - will use fallback
          autoPlay={false}
          muted={true}
          loop={true}
          style={styles.videoContainer}
          onDimensionsDetected={(detected) => {
            console.log('Detected dimensions:', detected)
          }}
        />
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 5,
  },
  dimensionInfo: {
    fontSize: 14,
    marginBottom: 10,
    fontFamily: 'monospace',
  },
  videoContainer: {
    alignSelf: 'center',
    marginTop: 10,
  },
})

