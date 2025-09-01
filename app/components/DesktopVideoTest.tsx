import React from 'react'
import { View, StyleSheet } from 'react-native'
import { Text } from './Text'
import { useAppTheme } from '@/theme/context'
import { VideoDimensions } from '@/utils/videoHelpers'

/**
 * Test component to demonstrate how desktop video panel sizing should work
 * with different video dimensions
 */

// Helper function matching the one in DesktopLearningPlaygroundScreen
const getVideoPanelDynamicStyle = (videoDimensions: VideoDimensions) => {
  const { width: videoWidth, height: videoHeight, orientation } = videoDimensions
  
  const maxPanelWidth = 500
  const maxPanelHeight = 700
  
  let panelWidth: number
  let panelHeight: number
  
  if (orientation === 'portrait') {
    panelHeight = Math.min(maxPanelHeight, 650)
    panelWidth = panelHeight * (videoWidth / videoHeight)
    
    if (panelWidth > maxPanelWidth) {
      panelWidth = maxPanelWidth
      panelHeight = panelWidth * (videoHeight / videoWidth)
    }
  } else if (orientation === 'landscape') {
    panelWidth = Math.min(maxPanelWidth, 480)
    panelHeight = panelWidth * (videoHeight / videoWidth)
    
    if (panelHeight > maxPanelHeight) {
      panelHeight = maxPanelHeight
      panelWidth = panelHeight * (videoWidth / videoHeight)
    }
  } else {
    const size = Math.min(maxPanelWidth, maxPanelHeight, 450)
    panelWidth = size
    panelHeight = size
  }
  
  return {
    width: Math.round(panelWidth),
    height: Math.round(panelHeight),
  }
}

export const DesktopVideoTest: React.FC = () => {
  const { theme } = useAppTheme()

  // Test cases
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

  // Fixed size (current behavior)
  const fixedStyle = { width: 346, height: 600 }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text style={[styles.title, { color: theme.colors.text }]}>
        Desktop Video Panel Sizing Test
      </Text>

      <View style={styles.row}>
        {/* Portrait Video */}
        <View style={styles.column}>
          <Text style={[styles.subtitle, { color: theme.colors.text }]}>
            Portrait Video (9:16)
          </Text>
          <Text style={[styles.dimensions, { color: theme.colors.textDim }]}>
            {portraitVideo.width}×{portraitVideo.height}
          </Text>
          
          <Text style={[styles.label, { color: theme.colors.text }]}>Fixed Size (Current):</Text>
          <View style={[styles.panel, fixedStyle, { backgroundColor: theme.colors.border }]}>
            <Text style={[styles.panelText, { color: theme.colors.text }]}>
              {fixedStyle.width}×{fixedStyle.height}
            </Text>
          </View>
          
          <Text style={[styles.label, { color: theme.colors.text }]}>Dynamic Size (New):</Text>
          <View style={[styles.panel, getVideoPanelDynamicStyle(portraitVideo), { backgroundColor: theme.colors.tint }]}>
            <Text style={[styles.panelText, { color: '#fff' }]}>
              {getVideoPanelDynamicStyle(portraitVideo).width}×{getVideoPanelDynamicStyle(portraitVideo).height}
            </Text>
          </View>
        </View>

        {/* Landscape Video */}
        <View style={styles.column}>
          <Text style={[styles.subtitle, { color: theme.colors.text }]}>
            Landscape Video (16:9)
          </Text>
          <Text style={[styles.dimensions, { color: theme.colors.textDim }]}>
            {landscapeVideo.width}×{landscapeVideo.height}
          </Text>
          
          <Text style={[styles.label, { color: theme.colors.text }]}>Fixed Size (Current):</Text>
          <View style={[styles.panel, fixedStyle, { backgroundColor: theme.colors.border }]}>
            <Text style={[styles.panelText, { color: theme.colors.text }]}>
              {fixedStyle.width}×{fixedStyle.height}
            </Text>
          </View>
          
          <Text style={[styles.label, { color: theme.colors.text }]}>Dynamic Size (New):</Text>
          <View style={[styles.panel, getVideoPanelDynamicStyle(landscapeVideo), { backgroundColor: theme.colors.tint }]}>
            <Text style={[styles.panelText, { color: '#fff' }]}>
              {getVideoPanelDynamicStyle(landscapeVideo).width}×{getVideoPanelDynamicStyle(landscapeVideo).height}
            </Text>
          </View>
        </View>

        {/* Square Video */}
        <View style={styles.column}>
          <Text style={[styles.subtitle, { color: theme.colors.text }]}>
            Square Video (1:1)
          </Text>
          <Text style={[styles.dimensions, { color: theme.colors.textDim }]}>
            {squareVideo.width}×{squareVideo.height}
          </Text>
          
          <Text style={[styles.label, { color: theme.colors.text }]}>Fixed Size (Current):</Text>
          <View style={[styles.panel, fixedStyle, { backgroundColor: theme.colors.border }]}>
            <Text style={[styles.panelText, { color: theme.colors.text }]}>
              {fixedStyle.width}×{fixedStyle.height}
            </Text>
          </View>
          
          <Text style={[styles.label, { color: theme.colors.text }]}>Dynamic Size (New):</Text>
          <View style={[styles.panel, getVideoPanelDynamicStyle(squareVideo), { backgroundColor: theme.colors.tint }]}>
            <Text style={[styles.panelText, { color: '#fff' }]}>
              {getVideoPanelDynamicStyle(squareVideo).width}×{getVideoPanelDynamicStyle(squareVideo).height}
            </Text>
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
    marginBottom: 20,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    flexWrap: 'wrap',
  },
  column: {
    alignItems: 'center',
    marginBottom: 20,
    minWidth: 200,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 5,
  },
  dimensions: {
    fontSize: 12,
    marginBottom: 15,
    fontFamily: 'monospace',
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 5,
    marginTop: 10,
  },
  panel: {
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    transform: [{ scale: 0.3 }], // Scale down for demo purposes
  },
  panelText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
})

