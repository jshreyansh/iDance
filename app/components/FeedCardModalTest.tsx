import React from 'react'
import { View, StyleSheet, Dimensions } from 'react-native'
import { Text } from './Text'
import { useAppTheme } from '@/theme/context'
import { VideoDimensions } from '@/utils/videoHelpers'

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window')

/**
 * Test component to demonstrate how FeedCard modal sizing works
 * with different video dimensions
 */

// Same helper function as in FeedCard
const getVideoModalStyle = (videoDimensions?: VideoDimensions) => {
  if (!videoDimensions) {
    return {
      width: SCREEN_WIDTH * 0.9,
      height: SCREEN_HEIGHT * 0.7,
    }
  }

  const { width: videoWidth, height: videoHeight, orientation } = videoDimensions
  const aspectRatio = videoWidth / videoHeight
  
  const maxModalWidth = SCREEN_WIDTH * 0.9
  const maxModalHeight = SCREEN_HEIGHT * 0.8
  
  let modalWidth: number
  let modalHeight: number
  
  if (orientation === 'portrait') {
    modalHeight = Math.min(maxModalHeight, SCREEN_HEIGHT * 0.75)
    modalWidth = modalHeight * aspectRatio
    
    if (modalWidth > maxModalWidth) {
      modalWidth = maxModalWidth
      modalHeight = modalWidth / aspectRatio
    }
  } else if (orientation === 'landscape') {
    modalWidth = Math.min(maxModalWidth, SCREEN_WIDTH * 0.85)
    modalHeight = modalWidth / aspectRatio
    
    if (modalHeight > maxModalHeight) {
      modalHeight = maxModalHeight
      modalWidth = modalHeight * aspectRatio
    }
  } else {
    const size = Math.min(maxModalWidth, maxModalHeight, SCREEN_WIDTH * 0.8)
    modalWidth = size
    modalHeight = size
  }
  
  return {
    width: Math.round(modalWidth),
    height: Math.round(modalHeight),
  }
}

export const FeedCardModalTest: React.FC = () => {
  const { theme } = useAppTheme()

  // Test video dimensions
  const portraitVideo: VideoDimensions = {
    width: 720,
    height: 1280,
    aspectRatio: '9:16',
    orientation: 'portrait',
    needsDetection: false
  }

  const landscapeVideo: VideoDimensions = {
    width: 1920,
    height: 1080,
    aspectRatio: '16:9',
    orientation: 'landscape',
    needsDetection: false
  }

  const squareVideo: VideoDimensions = {
    width: 600,
    height: 600,
    aspectRatio: '1:1',
    orientation: 'square',
    needsDetection: false
  }

  // Old fixed modal size
  const fixedModalStyle = {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.8
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>
        FeedCard Modal Sizing Test
      </Text>
      
      <Text style={[styles.screenInfo, { color: theme.colors.textDim }]}>
        Screen: {SCREEN_WIDTH}×{SCREEN_HEIGHT}
      </Text>

      <View style={styles.testSection}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
          Portrait Video Modal (9:16)
        </Text>
        <Text style={[styles.videoInfo, { color: theme.colors.textDim }]}>
          Video: {portraitVideo.width}×{portraitVideo.height}
        </Text>
        
        <View style={styles.comparisonRow}>
          <View style={styles.comparisonColumn}>
            <Text style={[styles.label, { color: theme.colors.text }]}>Fixed Size (Old)</Text>
            <View style={[
              styles.modalPreview, 
              fixedModalStyle,
              { backgroundColor: theme.colors.border, transform: [{ scale: 0.15 }] }
            ]}>
              <Text style={[styles.previewText, { color: theme.colors.text }]}>
                {fixedModalStyle.width}×{fixedModalStyle.height}
              </Text>
            </View>
          </View>
          
          <View style={styles.comparisonColumn}>
            <Text style={[styles.label, { color: theme.colors.text }]}>Dynamic Size (New)</Text>
            <View style={[
              styles.modalPreview, 
              getVideoModalStyle(portraitVideo),
              { backgroundColor: theme.colors.tint, transform: [{ scale: 0.15 }] }
            ]}>
              <Text style={[styles.previewText, { color: '#fff' }]}>
                {getVideoModalStyle(portraitVideo).width}×{getVideoModalStyle(portraitVideo).height}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.testSection}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
          Landscape Video Modal (16:9)
        </Text>
        <Text style={[styles.videoInfo, { color: theme.colors.textDim }]}>
          Video: {landscapeVideo.width}×{landscapeVideo.height}
        </Text>
        
        <View style={styles.comparisonRow}>
          <View style={styles.comparisonColumn}>
            <Text style={[styles.label, { color: theme.colors.text }]}>Fixed Size (Old)</Text>
            <View style={[
              styles.modalPreview, 
              fixedModalStyle,
              { backgroundColor: theme.colors.border, transform: [{ scale: 0.15 }] }
            ]}>
              <Text style={[styles.previewText, { color: theme.colors.text }]}>
                {fixedModalStyle.width}×{fixedModalStyle.height}
              </Text>
            </View>
          </View>
          
          <View style={styles.comparisonColumn}>
            <Text style={[styles.label, { color: theme.colors.text }]}>Dynamic Size (New)</Text>
            <View style={[
              styles.modalPreview, 
              getVideoModalStyle(landscapeVideo),
              { backgroundColor: theme.colors.tint, transform: [{ scale: 0.15 }] }
            ]}>
              <Text style={[styles.previewText, { color: '#fff' }]}>
                {getVideoModalStyle(landscapeVideo).width}×{getVideoModalStyle(landscapeVideo).height}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </View>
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
    marginBottom: 10,
    textAlign: 'center',
  },
  screenInfo: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
    fontFamily: 'monospace',
  },
  testSection: {
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 5,
  },
  videoInfo: {
    fontSize: 12,
    marginBottom: 15,
    fontFamily: 'monospace',
  },
  comparisonRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  comparisonColumn: {
    alignItems: 'center',
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 10,
  },
  modalPreview: {
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    margin: 10,
  },
  previewText: {
    fontSize: 10,
    fontWeight: 'bold',
    textAlign: 'center',
  },
})

