import React, { useState } from 'react'
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView, 
  ActivityIndicator,
  Dimensions,
  Alert
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Video, ResizeMode } from 'expo-av'
import { Screen } from '@/components/Screen'

const { width: screenWidth } = Dimensions.get('window')

// Types for analysis report
interface AnalysisReport {
  overall_score: number
  segment_scores: Record<string, number>
}

// Mock data for demo
const mockAnalysisReport: AnalysisReport = {
  overall_score: 74.2,
  segment_scores: {
    "0": 92,
    "1": 81,
    "2": 65,
    "3": 43,
    "4": 22,
    "5": 85,
    "6": 78,
    "7": 91,
    "8": 67,
    "9": 73
  }
}

// Real video URLs for pose comparison demo
const REFERENCE_VIDEO_URL = "https://tanmay3188.s3.ap-south-1.amazonaws.com/ref.mp4"
const USER_VIDEO_URL = "https://tanmay3188.s3.ap-south-1.amazonaws.com/user.mp4"

export const RecordScreen = () => {
  const navigation = useNavigation()
  const { theme } = useAppTheme()
  const insets = useSafeAreaInsets()
  
  const [report, setReport] = useState<AnalysisReport | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    setLoading(true)
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 2000))
    
    // In real implementation, this would fetch from your backend
    // const response = await fetch('/api/analysis-report')
    // const data = await response.json()
    
    setReport(mockAnalysisReport)
    setSubmitted(true)
    setLoading(false)
  }

  const getScoreColor = (score: number) => {
    if (score > 85) return theme.colors.palette.primary500 // Green for excellent
    if (score > 65) return theme.colors.palette.accent500 // Gold for good
    if (score > 40) return theme.colors.palette.primary400 // Orange for fair
    return theme.colors.error // Red for poor
  }

  const getScoreMessage = (score: number) => {
    if (score > 85) return "Perfect execution!"
    if (score > 65) return "Good form, small tweaks needed."
    if (score > 40) return "You're close — refine posture."
    return "Needs improvement. Try again slowly."
  }

  const getOverallScoreMessage = (score: number) => {
    if (score > 80) return "Excellent! You're mastering this dance."
    if (score > 60) return "Good work! Keep practicing to improve."
    if (score > 40) return "You're on the right track. Focus on form."
    return "Keep practicing! You'll get better with time."
  }

  return (
    <Screen preset="scroll" style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header with Back Button */}
      <View style={[styles.header, { paddingTop: insets.top, borderBottomColor: theme.colors.separator }]}> 
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <MaterialIcons name="arrow-back" size={28} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>Pose Comparison</Text>
        <View style={{ width: 28 }} />
      </View>

      <View style={styles.contentContainer}>
        {/* Reference Video Section - Hidden when comparison is shown */}
        {!submitted && (
          <View style={[styles.section, { backgroundColor: theme.colors.palette.neutral100, borderColor: theme.colors.separator }]}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Reference Video
            </Text>
            <View style={styles.videoContainer}>
              <Video
                source={{ uri: REFERENCE_VIDEO_URL }}
                style={styles.video}
                useNativeControls
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={false}
                isLooping={false}
              />
            </View>
          </View>
        )}

        {/* Submit Button */}
        {!submitted && (
          <View style={styles.submitSection}>
            <TouchableOpacity
              style={[
                styles.submitButton,
                { 
                  backgroundColor: theme.colors.tint,
                  opacity: loading ? 0.7 : 1
                }
              ]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={theme.colors.palette.neutral100} size="small" />
              ) : (
                <>
                  <MaterialIcons name="send" size={20} color={theme.colors.palette.neutral100} />
                  <Text style={[styles.submitButtonText, { color: theme.colors.palette.neutral100 }]}>
                    Submit My Video
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Side-by-Side Video Comparison */}
        {submitted && report && (
          <View style={styles.comparisonContainer}>
            {/* Video Comparison Header */}
            <View style={[styles.comparisonHeader, { backgroundColor: theme.colors.palette.neutral100, borderColor: theme.colors.separator }]}>
              <TouchableOpacity 
                style={styles.backButtonComparison}
                onPress={() => {
                  setSubmitted(false)
                  setReport(null)
                }}
              >
                <MaterialIcons name="arrow-back" size={24} color={theme.colors.text} />
              </TouchableOpacity>
              <Text style={[styles.comparisonTitle, { color: theme.colors.text }]}>
                Performance Comparison
              </Text>
              <View style={{ width: 40 }} />
            </View>

            {/* Side-by-Side Videos */}
            <View style={styles.videoComparison}>
              {/* Reference Video */}
              <View style={styles.videoColumn}>
                <Text style={[styles.videoLabel, { color: theme.colors.text }]}>
                  Reference
                </Text>
                <View style={[styles.videoContainer, styles.splitVideoContainer]}>
                  <Video
                    source={{ uri: REFERENCE_VIDEO_URL }}
                    style={styles.splitVideo}
                    useNativeControls
                    resizeMode={ResizeMode.CONTAIN}
                    shouldPlay={false}
                    isLooping={false}
                  />
                </View>
              </View>

              {/* User Video */}
              <View style={styles.videoColumn}>
                <Text style={[styles.videoLabel, { color: theme.colors.text }]}>
                  Your Performance
                </Text>
                <View style={[styles.videoContainer, styles.splitVideoContainer]}>
                  <Video
                    source={{ uri: USER_VIDEO_URL }}
                    style={styles.splitVideo}
                    useNativeControls
                    resizeMode={ResizeMode.CONTAIN}
                    shouldPlay={false}
                    isLooping={false}
                  />
                </View>
              </View>
            </View>

            {/* Scores Section */}
            <View style={[styles.scoresSection, { backgroundColor: theme.colors.palette.neutral100, borderColor: theme.colors.separator }]}>
              {/* Overall Score */}
              <View style={styles.overallScoreContainer}>
                <Text style={[styles.scoresTitle, { color: theme.colors.text }]}>
                  Overall Score
                </Text>
                <View style={styles.scoreDisplay}>
                  <View style={[styles.scoreCircle, { borderColor: getScoreColor(report.overall_score) }]}>
                    <Text style={[styles.scoreText, { color: getScoreColor(report.overall_score) }]}>
                      {report.overall_score.toFixed(1)}
                    </Text>
                    <Text style={[styles.scoreLabel, { color: theme.colors.textDim }]}>
                      / 100
                    </Text>
                  </View>
                  <Text style={[styles.scoreMessage, { color: theme.colors.text }]}>
                    {getOverallScoreMessage(report.overall_score)}
                  </Text>
                </View>
              </View>

              {/* Timeline */}
              <View style={styles.timelineSection}>
                <Text style={[styles.scoresTitle, { color: theme.colors.text }]}>
                  Performance Timeline
                </Text>
                <View style={styles.timelineContainer}>
                  <View style={styles.timelineBar}>
                    {Object.entries(report.segment_scores).map(([sec, score]) => (
                      <View
                        key={sec}
                        style={[
                          styles.timelineSegment,
                          { 
                            backgroundColor: getScoreColor(score as number),
                            width: (screenWidth - 120) / Object.keys(report.segment_scores).length - 4
                          }
                        ]}
                      />
                    ))}
                  </View>
                  <View style={styles.timelineLabels}>
                    <Text style={[styles.timelineLabel, { color: theme.colors.textDim }]}>
                      0s
                    </Text>
                    <Text style={[styles.timelineLabel, { color: theme.colors.textDim }]}>
                      {Object.keys(report.segment_scores).length}s
        </Text>
                  </View>
                </View>
              </View>

              {/* Quick Tips */}
              <View style={styles.tipsSection}>
                <Text style={[styles.scoresTitle, { color: theme.colors.text }]}>
                  Key Insights
        </Text>
                <View style={styles.quickTipsContainer}>
                  {Object.entries(report.segment_scores).slice(0, 3).map(([sec, score]) => (
                    <View key={sec} style={styles.quickTipItem}>
                      <View style={[styles.quickTipDot, { backgroundColor: getScoreColor(score as number) }]} />
                      <Text style={[styles.quickTipText, { color: theme.colors.textDim }]}>
                        {sec}s: {getScoreMessage(score as number)}
        </Text>
      </View>
                  ))}
                </View>
              </View>
            </View>
          </View>
        )}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    flexGrow: 1,
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 20,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  videoContainer: {
    borderRadius: 8,
    overflow: 'hidden',
  },
  video: {
    width: '100%',
    height: 200,
  },
  submitSection: {
    marginBottom: 20,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    paddingHorizontal: 32,
    borderRadius: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  scoreContainer: {
    alignItems: 'center',
    gap: 16,
  },
  scoreCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  scoreText: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  scoreLabel: {
    fontSize: 14,
    marginTop: -4,
  },
  scoreMessage: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
  },
  timelineContainer: {
    gap: 8,
  },
  timelineBar: {
    flexDirection: 'row',
    gap: 3,
    height: 24,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  timelineSegment: {
    borderRadius: 6,
  },
  timelineLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timelineLabel: {
    fontSize: 12,
  },
  tipsContainer: {
    gap: 12,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  tipDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  tipContent: {
    flex: 1,
  },
  tipTime: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  tipMessage: {
    fontSize: 14,
    lineHeight: 20,
  },
  // Side-by-side comparison styles
  comparisonContainer: {
    flex: 1,
    marginBottom: 20,
  },
  comparisonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    marginBottom: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  backButtonComparison: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  comparisonTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  videoComparison: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  videoColumn: {
    flex: 1,
    alignItems: 'center',
  },
  videoLabel: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
    letterSpacing: 0.3,
  },
  splitVideoContainer: {
    width: '100%',
    height: 220,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  splitVideo: {
    width: '100%',
    height: '100%',
  },
  scoresSection: {
    padding: 24,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 10,
  },
  overallScoreContainer: {
    marginBottom: 24,
    alignItems: 'center',
  },
  scoresTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
    letterSpacing: 0.5,
  },
  scoreDisplay: {
    alignItems: 'center',
    gap: 16,
  },
  timelineSection: {
    marginBottom: 24,
  },
  tipsSection: {
    marginBottom: 10,
  },
  quickTipsContainer: {
    gap: 12,
  },
  quickTipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  quickTipDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  quickTipText: {
    fontSize: 15,
    lineHeight: 20,
    flex: 1,
  },
}) 