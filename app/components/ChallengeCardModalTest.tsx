import React from 'react'
import { View, StyleSheet, Dimensions } from 'react-native'
import { Text } from './Text'
import { useAppTheme } from '@/theme/context'
import { VideoDimensions } from '@/utils/videoHelpers'

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window')

/**
 * Test component to demonstrate how ChallengeCard modal sizing works
 * with different video dimensions for challenge demo videos
 */

// Same helper function as in ChallengeCard
const getChallengeVideoModalStyle = (videoDimensions?: VideoDimensions) => {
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

export const ChallengeCardModalTest: React.FC = () => {
  const { theme } = useAppTheme()

  // Test challenge video dimensions
  const portraitChallenge: VideoDimensions = {
    width: 720,
    height: 1280,
    aspectRatio: '9:16',
    orientation: 'portrait',
    needsDetection: false
  }

  const landscapeChallenge: VideoDimensions = {
    width: 1920,
    height: 1080,
    aspectRatio: '16:9',
    orientation: 'landscape',
    needsDetection: false
  }

  const squareChallenge: VideoDimensions = {
    width: 600,
    height: 600,
    aspectRatio: '1:1',
    orientation: 'square',
    needsDetection: false
  }

  // Old fixed modal size (from previous implementation)
  const fixedModalStyle = {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.8,
    maxWidth: 800,
    maxHeight: 600
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>
        ChallengeCard Modal Sizing Test
      </Text>
      
      <Text style={[styles.screenInfo, { color: theme.colors.textDim }]}>
        Screen: {SCREEN_WIDTH}×{SCREEN_HEIGHT}
      </Text>

      <View style={styles.testSection}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
          Portrait Challenge Demo Video (9:16)
        </Text>
        <Text style={[styles.videoInfo, { color: theme.colors.textDim }]}>
          Video: {portraitChallenge.width}×{portraitChallenge.height}
        </Text>
        
        <View style={styles.comparisonRow}>
          <View style={styles.comparisonColumn}>
            <Text style={[styles.label, { color: theme.colors.text }]}>Fixed Size (Old)</Text>
            <View style={[
              styles.modalPreview, 
              { 
                width: Math.min(fixedModalStyle.width, fixedModalStyle.maxWidth!),
                height: Math.min(fixedModalStyle.height, fixedModalStyle.maxHeight!)
              },
              { backgroundColor: theme.colors.border, transform: [{ scale: 0.12 }] }
            ]}>
              <Text style={[styles.previewText, { color: theme.colors.text }]}>
                {Math.min(fixedModalStyle.width, fixedModalStyle.maxWidth!)}×{Math.min(fixedModalStyle.height, fixedModalStyle.maxHeight!)}
              </Text>
            </View>
          </View>
          
          <View style={styles.comparisonColumn}>
            <Text style={[styles.label, { color: theme.colors.text }]}>Dynamic Size (New)</Text>
            <View style={[
              styles.modalPreview, 
              getChallengeVideoModalStyle(portraitChallenge),
              { backgroundColor: theme.colors.tint, transform: [{ scale: 0.12 }] }
            ]}>
              <Text style={[styles.previewText, { color: '#fff' }]}>
                {getChallengeVideoModalStyle(portraitChallenge).width}×{getChallengeVideoModalStyle(portraitChallenge).height}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.testSection}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
          Landscape Challenge Demo Video (16:9)
        </Text>
        <Text style={[styles.videoInfo, { color: theme.colors.textDim }]}>
          Video: {landscapeChallenge.width}×{landscapeChallenge.height}
        </Text>
        
        <View style={styles.comparisonRow}>
          <View style={styles.comparisonColumn}>
            <Text style={[styles.label, { color: theme.colors.text }]}>Fixed Size (Old)</Text>
            <View style={[
              styles.modalPreview, 
              { 
                width: Math.min(fixedModalStyle.width, fixedModalStyle.maxWidth!),
                height: Math.min(fixedModalStyle.height, fixedModalStyle.maxHeight!)
              },
              { backgroundColor: theme.colors.border, transform: [{ scale: 0.12 }] }
            ]}>
              <Text style={[styles.previewText, { color: theme.colors.text }]}>
                {Math.min(fixedModalStyle.width, fixedModalStyle.maxWidth!)}×{Math.min(fixedModalStyle.height, fixedModalStyle.maxHeight!)}
              </Text>
            </View>
          </View>
          
          <View style={styles.comparisonColumn}>
            <Text style={[styles.label, { color: theme.colors.text }]}>Dynamic Size (New)</Text>
            <View style={[
              styles.modalPreview, 
              getChallengeVideoModalStyle(landscapeChallenge),
              { backgroundColor: theme.colors.tint, transform: [{ scale: 0.12 }] }
            ]}>
              <Text style={[styles.previewText, { color: '#fff' }]}>
                {getChallengeVideoModalStyle(landscapeChallenge).width}×{getChallengeVideoModalStyle(landscapeChallenge).height}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.summarySection}>
        <Text style={[styles.summaryTitle, { color: theme.colors.text }]}>
          🎯 Benefits for Challenge Videos
        </Text>
        <Text style={[styles.summaryText, { color: theme.colors.textDim }]}>
          • Perfect aspect ratios for demo videos
        </Text>
        <Text style={[styles.summaryText, { color: theme.colors.textDim }]}>
          • Better preview experience for challengers
        </Text>
        <Text style={[styles.summaryText, { color: theme.colors.textDim }]}>
          • Responsive sizing across devices
        </Text>
        <Text style={[styles.summaryText, { color: theme.colors.textDim }]}>
          • Consistent with feed video modals
        </Text>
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
    marginBottom: 25,
  },
  sectionTitle: {
    fontSize: 16,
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
    fontSize: 8,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  summarySection: {
    marginTop: 20,
    padding: 15,
    borderRadius: 8,
    backgroundColor: 'rgba(128, 128, 128, 0.1)',
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 10,
  },
  summaryText: {
    fontSize: 14,
    marginBottom: 5,
  },
})

