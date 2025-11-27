import React, { useState } from 'react'
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
  TouchableOpacity,
} from 'react-native'
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { MaterialIcons } from '@expo/vector-icons'
import { Video, ResizeMode } from 'expo-av'
import { useAppTheme } from '@/theme/context'
import { Screen } from '@/components/Screen'
import { AppStackParamList } from '@/navigators/AppNavigator'

type JustDancePlaygroundRouteProp = RouteProp<AppStackParamList, 'JustDancePlayground'>
type JustDancePlaygroundNavigationProp = NativeStackNavigationProp<AppStackParamList, 'JustDancePlayground'>

type SessionData = {
  session: {
    id: string
    title: string
    description?: string
    videoUrl: string
    thumbnailUrl?: string
    bpm: number
    duration: number
    difficulty: 'beginner' | 'intermediate' | 'advanced'
    style: string
    tags?: string[]
    totalSteps: number
    videoDimensions?: {
      width: number
      height: number
      aspectRatio: string
      orientation: string
    }
    createdAt?: string
    updatedAt?: string
  }
  steps: Array<{
    stepNumber: number
    stepName: string
    startTime: number
    endTime: number
    description?: string
    peakPoseKeypoints?: any[]
    peakPoseTimestamp?: number
    poseKeypoints?: any[]
  }>
  totalSteps: number
}

export const JustDancePlaygroundScreen: React.FC = () => {
  const { theme } = useAppTheme()
  const { width } = useWindowDimensions()
  const navigation = useNavigation<JustDancePlaygroundNavigationProp>()
  const route = useRoute<JustDancePlaygroundRouteProp>()
  const isDesktop = width >= 1024

  // Get session data from route params
  const sessionData: SessionData | undefined = route.params?.sessionData

  const [videoError, setVideoError] = useState(false)

  if (!sessionData) {
    return (
      <Screen preset="fixed" style={{ backgroundColor: theme.colors.background }}>
        <View style={styles.errorContainer}>
          <MaterialIcons name="error-outline" size={48} color={theme.colors.error || '#ff4444'} />
          <Text style={[styles.errorText, { color: theme.colors.text }]}>
            No session data available
          </Text>
          <TouchableOpacity
            style={[styles.backButton, { backgroundColor: theme.colors.tint }]}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </Screen>
    )
  }

  const { session, steps, totalSteps } = sessionData

  // Format duration in seconds to MM:SS
  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Format timestamp to readable date
  const formatDate = (dateString?: string): string => {
    if (!dateString) return 'N/A'
    try {
      const date = new Date(dateString)
      return date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
      })
    } catch {
      return 'N/A'
    }
  }

  return (
    <Screen preset="fixed" style={{ backgroundColor: theme.colors.background }}>
      <View style={styles.container}>
        {/* Left Sidebar - Session Data */}
        <View style={[
          styles.sidebar,
          { 
            backgroundColor: theme.colors.background,
            borderRightColor: theme.colors.border,
            width: isDesktop ? 320 : '100%',
          }
        ]}>
          <ScrollView 
            style={styles.sidebarContent}
            contentContainerStyle={styles.sidebarContentContainer}
            showsVerticalScrollIndicator={true}
          >
            {/* Header */}
            <View style={styles.sidebarHeader}>
              <TouchableOpacity
                style={styles.backButtonIcon}
                onPress={() => navigation.goBack()}
              >
                <MaterialIcons name="arrow-back" size={24} color={theme.colors.text} />
              </TouchableOpacity>
              <Text style={[styles.sidebarTitle, { color: theme.colors.text }]}>
                Session Details
              </Text>
            </View>

            {/* Session Info Section */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
                {session.title}
              </Text>
              {session.description && (
                <Text style={[styles.description, { color: theme.colors.textDim }]}>
                  {session.description}
                </Text>
              )}
            </View>

            {/* Key Metrics */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.colors.textDim }]}>
                Key Metrics
              </Text>
              
              <View style={styles.metricRow}>
                <View style={[styles.metricIconContainer, { backgroundColor: theme.colors.tint + '20' }]}>
                  <MaterialIcons name="graphic-eq" size={20} color={theme.colors.tint} />
                </View>
                <View style={styles.metricContent}>
                  <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>BPM</Text>
                  <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                    {session.bpm}
                  </Text>
                </View>
              </View>

              <View style={styles.metricRow}>
                <View style={[styles.metricIconContainer, { backgroundColor: theme.colors.tint + '20' }]}>
                  <MaterialIcons name="timer" size={20} color={theme.colors.tint} />
                </View>
                <View style={styles.metricContent}>
                  <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Duration</Text>
                  <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                    {formatDuration(session.duration)}
                  </Text>
                </View>
              </View>

              <View style={styles.metricRow}>
                <View style={[styles.metricIconContainer, { backgroundColor: theme.colors.tint + '20' }]}>
                  <MaterialIcons name="list" size={20} color={theme.colors.tint} />
                </View>
                <View style={styles.metricContent}>
                  <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Total Steps</Text>
                  <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                    {totalSteps}
                  </Text>
                </View>
              </View>
            </View>

            {/* Difficulty & Style */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.colors.textDim }]}>
                Dance Info
              </Text>
              
              <View style={styles.badgeRow}>
                <View style={[
                  styles.difficultyBadge,
                  {
                    backgroundColor:
                      session.difficulty === 'beginner' ? theme.colors.tint + '20' :
                      session.difficulty === 'intermediate' ? '#ffa50020' :
                      '#ff444420',
                  }
                ]}>
                  <Text style={[
                    styles.badgeText,
                    {
                      color:
                        session.difficulty === 'beginner' ? theme.colors.tint :
                        session.difficulty === 'intermediate' ? '#ffa500' :
                        '#ff4444',
                    }
                  ]}>
                    {session.difficulty.charAt(0).toUpperCase() + session.difficulty.slice(1)}
                  </Text>
                </View>

                <View style={[styles.styleBadge, { backgroundColor: theme.colors.palette.neutral200 }]}>
                  <Text style={[styles.badgeText, { color: theme.colors.text }]}>
                    {session.style}
                  </Text>
                </View>
              </View>
            </View>

            {/* Tags */}
            {session.tags && session.tags.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: theme.colors.textDim }]}>
                  Tags
                </Text>
                <View style={styles.tagsContainer}>
                  {session.tags.map((tag, index) => (
                    <View key={index} style={[styles.tag, { backgroundColor: theme.colors.palette.neutral200 }]}>
                      <Text style={[styles.tagText, { color: theme.colors.textDim }]}>
                        {tag}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Video Dimensions */}
            {session.videoDimensions && (
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: theme.colors.textDim }]}>
                  Video Info
                </Text>
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: theme.colors.textDim }]}>Resolution:</Text>
                  <Text style={[styles.infoValue, { color: theme.colors.text }]}>
                    {session.videoDimensions.width} × {session.videoDimensions.height}
                  </Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: theme.colors.textDim }]}>Aspect Ratio:</Text>
                  <Text style={[styles.infoValue, { color: theme.colors.text }]}>
                    {session.videoDimensions.aspectRatio}
                  </Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: theme.colors.textDim }]}>Orientation:</Text>
                  <Text style={[styles.infoValue, { color: theme.colors.text }]}>
                    {session.videoDimensions.orientation}
                  </Text>
                </View>
              </View>
            )}

            {/* Steps Preview */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.colors.textDim }]}>
                Steps Preview
              </Text>
              <View style={styles.stepsList}>
                {steps.slice(0, 5).map((step) => (
                  <View key={step.stepNumber} style={styles.stepItem}>
                    <View style={[styles.stepNumber, { backgroundColor: theme.colors.tint + '20' }]}>
                      <Text style={[styles.stepNumberText, { color: theme.colors.tint }]}>
                        {step.stepNumber}
                      </Text>
                    </View>
                    <View style={styles.stepContent}>
                      <Text style={[styles.stepName, { color: theme.colors.text }]}>
                        {step.stepName}
                      </Text>
                      <Text style={[styles.stepTime, { color: theme.colors.textDim }]}>
                        {formatDuration(step.startTime)} - {formatDuration(step.endTime)}
                      </Text>
                    </View>
                  </View>
                ))}
                {steps.length > 5 && (
                  <Text style={[styles.moreStepsText, { color: theme.colors.textDim }]}>
                    +{steps.length - 5} more steps
                  </Text>
                )}
              </View>
            </View>

            {/* Metadata */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.colors.textDim }]}>
                Metadata
              </Text>
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: theme.colors.textDim }]}>Session ID:</Text>
                <Text style={[styles.infoValue, { color: theme.colors.text }]} numberOfLines={1}>
                  {session.id}
                </Text>
              </View>
              {session.createdAt && (
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: theme.colors.textDim }]}>Created:</Text>
                  <Text style={[styles.infoValue, { color: theme.colors.text }]}>
                    {formatDate(session.createdAt)}
                  </Text>
                </View>
              )}
              {session.updatedAt && (
                <View style={styles.infoRow}>
                  <Text style={[styles.infoLabel, { color: theme.colors.textDim }]}>Updated:</Text>
                  <Text style={[styles.infoValue, { color: theme.colors.text }]}>
                    {formatDate(session.updatedAt)}
                  </Text>
                </View>
              )}
            </View>

            {/* Raw Data Section (Collapsible) */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: theme.colors.textDim }]}>
                Raw Data
              </Text>
              <View style={[styles.rawDataContainer, { backgroundColor: theme.colors.palette.neutral200 }]}>
                <Text style={[styles.rawDataText, { color: theme.colors.textDim }]} numberOfLines={10}>
                  {JSON.stringify(sessionData, null, 2)}
                </Text>
              </View>
            </View>
          </ScrollView>
        </View>

        {/* Right Side - Video Player */}
        <View style={[
          styles.videoContainer,
          { 
            backgroundColor: theme.colors.background,
            flex: isDesktop ? 1 : 0,
            height: isDesktop ? '100%' : 300,
          }
        ]}>
          {videoError ? (
            <View style={styles.videoErrorContainer}>
              <MaterialIcons name="error-outline" size={48} color={theme.colors.error || '#ff4444'} />
              <Text style={[styles.videoErrorText, { color: theme.colors.text }]}>
                Failed to load video
              </Text>
              <Text style={[styles.videoErrorSubtext, { color: theme.colors.textDim }]}>
                {session.videoUrl}
              </Text>
            </View>
          ) : (
            <Video
              source={{ uri: session.videoUrl }}
              style={styles.video}
              resizeMode={ResizeMode.CONTAIN}
              useNativeControls
              shouldPlay={false}
              onError={(error) => {
                console.error('Video error:', error)
                setVideoError(true)
              }}
            />
          )}
        </View>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    borderRightWidth: 1,
    height: '100%',
  },
  sidebarContent: {
    flex: 1,
  },
  sidebarContentContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  sidebarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    gap: 12,
  },
  backButtonIcon: {
    padding: 4,
  },
  sidebarTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  metricIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricContent: {
    flex: 1,
  },
  metricLabel: {
    fontSize: 12,
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '600',
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  difficultyBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  styleBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 12,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  infoLabel: {
    fontSize: 12,
    flex: 1,
  },
  infoValue: {
    fontSize: 12,
    flex: 1,
    textAlign: 'right',
  },
  stepsList: {
    gap: 12,
  },
  stepItem: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  stepContent: {
    flex: 1,
  },
  stepName: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  stepTime: {
    fontSize: 12,
  },
  moreStepsText: {
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 4,
  },
  rawDataContainer: {
    padding: 12,
    borderRadius: 8,
    maxHeight: 200,
  },
  rawDataText: {
    fontSize: 10,
    fontFamily: 'monospace',
  },
  videoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  videoErrorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 12,
  },
  videoErrorText: {
    fontSize: 16,
    fontWeight: '600',
  },
  videoErrorSubtext: {
    fontSize: 12,
    textAlign: 'center',
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 20,
  },
  errorText: {
    fontSize: 18,
    fontWeight: '600',
  },
  backButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  backButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 16,
  },
})

