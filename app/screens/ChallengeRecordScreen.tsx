import React, { useState, useRef } from 'react'
import { View, StyleSheet, Alert, Text, TouchableOpacity, ActivityIndicator, Platform, ScrollView } from 'react-native'
import { Screen } from '@/components/Screen'
import { useAppTheme } from '@/theme/context'
import { Icon } from '@/components/Icon'
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native'
import { Video, ResizeMode } from 'expo-av'
import * as ImagePicker from 'expo-image-picker'
import { Button } from '@/components/Button'
import { api } from '@/infra/api/api'
import * as tokenStorage from '@/infra/storage/tokenStorage'

interface Challenge {
  _id: string
  title: string
  description: string
  totalSubmissions?: number
  averageScore?: number
  endTime?: string
  stats?: {
    participants: number
    averageScore: number
    timeRemaining: string
  }
}

type ChallengeRecordRouteProp = RouteProp<{
  ChallengeRecord: { challenge?: Challenge }
}, 'ChallengeRecord'>

// Helper function to calculate time remaining
const getTimeRemaining = (endTime: string) => {
  try {
    const endDate = new Date(endTime)
    const now = new Date()
    const diffTime = endDate.getTime() - now.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    
    if (diffDays <= 0) {
      return "Expired"
    } else if (diffDays === 1) {
      return "1 day left"
    } else {
      return `${diffDays} days left`
    }
  } catch (error) {
    return "Unknown"
  }
}

export const ChallengeRecordScreen = () => {
  const { theme, themed } = useAppTheme()
  const navigation = useNavigation()
  const route = useRoute<ChallengeRecordRouteProp>()
  const [selectedVideo, setSelectedVideo] = useState<any>(null)
  const [uploading, setUploading] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<any>(null)
  const videoRef = useRef<Video>(null)

  // Get challenge data from route params
  const challengeData = route.params?.challenge || {
    _id: "688b1d4b0530c43b55cb76e5",
    title: "Salsa Challenge 2024",
    description: "Show off your salsa moves!",
    stats: {
      participants: 1247,
      averageScore: 78,
      timeRemaining: "2 days left"
    }
  }

  // Transform API challenge data to match expected format
  const transformedChallengeData = {
    _id: challengeData._id,
    title: challengeData.title,
    description: challengeData.description,
    stats: {
      participants: challengeData.totalSubmissions || 0,
      averageScore: challengeData.averageScore || 0,
      timeRemaining: challengeData.endTime ? getTimeRemaining(challengeData.endTime) : "Unknown"
    }
  }

  // Step 1: Get upload URL
  const getUploadUrl = async () => {
    try {
      const token = await tokenStorage.getToken()
      if (!token) {
        throw new Error('No authentication token found')
      }

      const fileSizeMB = selectedVideo.size / (1024 * 1024)
      const fileExtension = selectedVideo.name.split('.').pop() || 'mp4'
      
      const response = await api.post('/api/s3/upload/challenge-video', {
        challenge_id: challengeData._id,
        file_extension: fileExtension,
        content_type: selectedVideo.type,
        file_size_mb: fileSizeMB
      }, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.status === 200 && response.data) {
        return response.data
      } else {
        throw new Error(response.data?.message || 'Failed to get upload URL')
      }
    } catch (error) {
      console.error('Get upload URL error:', error)
      throw error
    }
  }

  // Step 2: Upload video to S3
  const uploadVideoToS3 = async (uploadUrl: string) => {
    try {
      // Fetch the video file as blob
      const response = await fetch(selectedVideo.uri)
      const blob = await response.blob()

      const uploadResponse = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': selectedVideo.type,
        },
        body: blob
      })

      if (!uploadResponse.ok) {
        throw new Error(`Upload failed: ${uploadResponse.status}`)
      }

      return true
    } catch (error) {
      console.error('Upload to S3 error:', error)
      throw error
    }
  }

  // Step 3: Submit challenge for analysis
  const submitChallengeForAnalysis = async (fileUrl: string) => {
    try {
      const token = await tokenStorage.getToken()
      if (!token) {
        throw new Error('No authentication token found')
      }

      console.log('Submitting challenge for analysis...')
      const response = await api.post(`/api/challenges/${challengeData._id}/submit-unified`, {
        video_file: fileUrl,
        metadata: {
          caption: "My dance challenge attempt!",
          tags: ["freestyle", "challenge", "dance"],
          location: "Unknown",
          isPublic: true,
          sharedToFeed: true,
          highlightText: "Check out my moves!"
        }
      }, {
        headers: {
          'Authorization': `Bearer ${token}`
        },
        timeout: 300000, // 5 minutes timeout for analysis
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      })

      if (response.status === 200 && response.data) {
        return response.data
      } else {
        throw new Error(response.data?.message || 'Failed to submit challenge')
      }
    } catch (error: any) {
      console.error('Submit challenge error:', error)
      
      // Handle specific timeout errors
      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        throw new Error('Analysis is taking longer than expected. Please check back later.')
      }
      
      // Handle network errors
      if (error.message?.includes('Network Error') || error.code === 'NETWORK_ERROR') {
        throw new Error('Network connection lost. Please check your internet and try again.')
      }
      
      throw error
    }
  }

  // Complete upload and analysis flow
  const uploadVideoForAnalysis = async () => {
    if (!selectedVideo) {
      Alert.alert('Error', 'Please select a video first')
      return
    }

    setUploading(true)
    setAnalyzing(false)
    setAnalysisResult(null)

    try {
      // Step 1: Get upload URL
      console.log('Step 1: Getting upload URL...')
      const uploadData = await getUploadUrl()
      console.log('Upload URL received:', uploadData.upload_url)

      // Step 2: Upload video to S3
      console.log('Step 2: Uploading video to S3...')
      await uploadVideoToS3(uploadData.upload_url)
      console.log('Video uploaded successfully')

      setUploading(false)
      setAnalyzing(true)

      // Step 3: Submit for analysis (this can take several minutes)
      console.log('Step 3: Submitting for analysis...')
      console.log('⚠️ Analysis may take 2-5 minutes. Please wait...')
      
      const analysisData = await submitChallengeForAnalysis(uploadData.file_url)
      console.log('Analysis completed:', analysisData)

      // Format the analysis result for display
      const formattedResult = {
        score: analysisData.analysis.score,
        accuracy: analysisData.analysis.breakdown.balance + analysisData.analysis.breakdown.rhythm,
        rhythm: analysisData.analysis.breakdown.rhythm,
        technique: analysisData.analysis.breakdown.smoothness,
        creativity: analysisData.analysis.breakdown.creativity,
        feedback: analysisData.analysis.feedback.split('. ').filter((item: string) => item.trim()),
        badges: ['Challenge Completed', 'Analysis Done', 'Score Achieved'],
        totalTime: selectedVideo.duration || 120,
        caloriesBurned: Math.floor(Math.random() * 200) + 50,
        breakdown: analysisData.analysis.breakdown,
        confidence: analysisData.analysis.confidence,
        submissionId: analysisData._id
      }
      
      setAnalysisResult(formattedResult)
      setAnalyzing(false)
      
      Alert.alert('Success', 'Video analysis completed!')
      
    } catch (error: any) {
      console.error('Upload/Analysis error:', error)
      
      let errorMessage = 'Failed to upload or analyze video'
      
      if (error.message?.includes('timeout') || error.message?.includes('longer than expected')) {
        errorMessage = 'Analysis is taking longer than expected. Your video has been uploaded and is being processed. You can check back later for results.'
      } else if (error.message?.includes('Network')) {
        errorMessage = 'Network connection lost. Please check your internet and try again.'
      } else {
        errorMessage = `Failed to upload or analyze video: ${error.message}`
      }
      
      Alert.alert('Error', errorMessage)
      setUploading(false)
      setAnalyzing(false)
    }
  }

  // Pick video from gallery
  const pickVideo = async () => {
    try {
      // Request permissions
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync()
      
      if (permissionResult.granted === false) {
        Alert.alert('Permission Required', 'Permission to access media library is required!')
        return
      }

      // Launch video picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: true,
        quality: 1,
        videoMaxDuration: 300, // 5 minutes max
      })

      if (!result.canceled && result.assets[0]) {
        const video = result.assets[0]
        setSelectedVideo({
          uri: video.uri,
          name: video.fileName || `challenge_${Date.now()}.mp4`,
          type: video.type || 'video/mp4',
          size: video.fileSize || 0,
          duration: video.duration || 0,
        })
        console.log('Video selected:', video)
      }
    } catch (error) {
      console.error('Video picker error:', error)
      Alert.alert('Error', 'Failed to pick video')
    }
  }

  // Reset everything
  const resetChallenge = () => {
    setSelectedVideo(null)
    setAnalysisResult(null)
  }

  // Share results
  const shareResults = () => {
    if (!analysisResult) return
    
    Alert.alert(
      'Share Results',
      `Score: ${analysisResult.score}/100\nBalance: ${analysisResult.breakdown.balance}%\nRhythm: ${analysisResult.breakdown.rhythm}%\nSmoothness: ${analysisResult.breakdown.smoothness}%\nCreativity: ${analysisResult.breakdown.creativity}%`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Share', onPress: () => Alert.alert('Shared!', 'Results shared successfully') }
      ]
    )
  }

  return (
    <Screen preset="scroll" safeAreaEdges={["top"]}>
      {/* Back Button */}
      <View style={styles.backButtonContainer}>
        <TouchableOpacity 
          style={[styles.backButton, { backgroundColor: theme.colors.palette.neutral200 }]}
          onPress={() => navigation.goBack()}
        >
          <Icon icon="back" size={20} color={theme.colors.text} />
          <Text style={[styles.backButtonText, { color: theme.colors.text }]}>
            Back
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        
        {/* Challenge Info Section */}
        <View style={styles.section}>
          <Text style={[styles.challengeName, { color: theme.colors.text }]}>
            {transformedChallengeData.title}
          </Text>
          
          <View style={styles.statsContainer}>
            <View style={[styles.statCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
              <Text style={[styles.statValue, { color: theme.colors.tint }]}>
                {transformedChallengeData.stats?.participants || 0}
              </Text>
              <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>
                Participants
              </Text>
            </View>
            
            <View style={[styles.statCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
              <Text style={[styles.statValue, { color: theme.colors.tint }]}>
                {transformedChallengeData.stats?.averageScore || 0}
              </Text>
              <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>
                Avg Score
              </Text>
            </View>
            
            <View style={[styles.statCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
              <Text style={[styles.statValue, { color: theme.colors.tint }]}>
                {transformedChallengeData.stats?.timeRemaining || "Unknown"}
              </Text>
              <Text style={[styles.statLabel, { color: theme.colors.textDim }]}>
                Time Left
              </Text>
            </View>
          </View>
        </View>

        {/* Submit and Get Score Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Submit and get your score
          </Text>
          
          {!selectedVideo ? (
            <TouchableOpacity 
              style={[styles.uploadButton, { borderColor: theme.colors.tint }]}
              onPress={pickVideo}
            >
              <Icon icon="view" size={48} color={theme.colors.tint} />
              <Text style={[styles.uploadText, { color: theme.colors.tint }]}>
                Select Video from Gallery
              </Text>
              <Text style={[styles.uploadSubtext, { color: theme.colors.textDim }]}>
                Max 5 minutes • MP4, MOV
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.videoContainer}>
              <Video
                ref={videoRef}
                source={{ uri: selectedVideo.uri }}
                style={styles.video}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={false}
                useNativeControls={true}
              />
              
              <View style={styles.videoInfo}>
                <Text style={[styles.videoName, { color: theme.colors.text }]}>
                  {selectedVideo.name}
                </Text>
                <Text style={[styles.videoDetails, { color: theme.colors.textDim }]}>
                  Duration: {Math.floor(selectedVideo.duration / 60)}:{(selectedVideo.duration % 60).toString().padStart(2, '0')}
                </Text>
                
                <TouchableOpacity 
                  style={[styles.changeVideoButton, { backgroundColor: theme.colors.tint }]}
                  onPress={pickVideo}
                >
                  <Text style={[styles.changeVideoText, { color: theme.colors.palette.neutral100 }]}>
                    Change Video
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Analysis Results Section */}
        {analysisResult && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Analysis Results
            </Text>
            
            <View style={[styles.scoreCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
              <Text style={[styles.scoreTitle, { color: theme.colors.text }]}>
                Overall Score
              </Text>
              <Text style={[styles.scoreValue, { color: theme.colors.tint }]}>
                {analysisResult.score}/100
              </Text>
            </View>
            
            <View style={styles.metricsGrid}>
              <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Balance</Text>
                <Text style={[styles.metricValue, { color: theme.colors.text }]}>{analysisResult.breakdown.balance}%</Text>
              </View>
              <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Rhythm</Text>
                <Text style={[styles.metricValue, { color: theme.colors.text }]}>{analysisResult.breakdown.rhythm}%</Text>
              </View>
              <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Smoothness</Text>
                <Text style={[styles.metricValue, { color: theme.colors.text }]}>{analysisResult.breakdown.smoothness}%</Text>
              </View>
              <View style={[styles.metricCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
                <Text style={[styles.metricLabel, { color: theme.colors.textDim }]}>Creativity</Text>
                <Text style={[styles.metricValue, { color: theme.colors.text }]}>{analysisResult.breakdown.creativity}%</Text>
              </View>
            </View>
            
            <View style={styles.feedbackSection}>
              <Text style={[styles.feedbackTitle, { color: theme.colors.text }]}>
                Feedback
              </Text>
              {analysisResult.feedback.map((item: string, index: number) => (
                <View key={index} style={styles.feedbackItem}>
                  <Icon icon="check" size={16} color={theme.colors.tint} />
                  <Text style={[styles.feedbackText, { color: theme.colors.text }]}>{item}</Text>
                </View>
              ))}
            </View>
            
            <View style={styles.badgesSection}>
              <Text style={[styles.badgesTitle, { color: theme.colors.text }]}>
                Badges Earned
              </Text>
              <View style={styles.badgesContainer}>
                {analysisResult.badges.map((badge: string, index: number) => (
                  <View key={index} style={[styles.badge, { backgroundColor: theme.colors.tint }]}>
                    <Text style={[styles.badgeText, { color: theme.colors.palette.neutral100 }]}>
                      {badge}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          {!analysisResult ? (
            <Button
              text={uploading ? "Getting Upload URL..." : analyzing ? "Analyzing Dance..." : "Submit for Analysis"}
              onPress={uploadVideoForAnalysis}
              disabled={!selectedVideo || uploading || analyzing}
              style={styles.submitButton}
            />
          ) : (
            <View style={styles.resultActions}>
              <Button
                text="Share Results"
                onPress={shareResults}
                style={[styles.actionButton, { backgroundColor: theme.colors.tint }]}
              />
              <Button
                text="New Challenge"
                onPress={resetChallenge}
                style={[styles.actionButton, { backgroundColor: theme.colors.palette.neutral300 }]}
                textStyle={{ color: theme.colors.text }}
              />
            </View>
          )}
        </View>

        {/* Loading Overlay */}
        {(uploading || analyzing) && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color={theme.colors.tint} />
            <Text style={[styles.loadingText, { color: theme.colors.text }]}>
              {uploading ? "Uploading video to cloud..." : "Analyzing your dance moves..."}
            </Text>
            <Text style={[styles.loadingSubtext, { color: theme.colors.textDim }]}>
              {uploading ? "Step 1/3: Getting upload URL" : "Step 3/3: Processing analysis (may take 2-5 minutes)"}
            </Text>
            {analyzing && (
              <Text style={[styles.loadingNote, { color: theme.colors.textDim }]}>
                Please don't close the app while analysis is in progress
              </Text>
            )}
          </View>
        )}
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  backButtonContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  challengeName: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'center',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'center',
  },
  uploadButton: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 12,
  },
  uploadSubtext: {
    fontSize: 14,
    marginTop: 4,
  },
  videoContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  video: {
    width: '100%',
    height: 200,
  },
  videoInfo: {
    padding: 16,
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  videoName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  videoDetails: {
    fontSize: 14,
    marginBottom: 12,
  },
  changeVideoButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  changeVideoText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  scoreCard: {
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  scoreTitle: {
    fontSize: 16,
    marginBottom: 8,
  },
  scoreValue: {
    fontSize: 32,
    fontWeight: 'bold',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  metricCard: {
    width: '48%',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  metricLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  feedbackSection: {
    marginBottom: 16,
  },
  feedbackTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  feedbackItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  feedbackText: {
    fontSize: 14,
    marginLeft: 8,
  },
  badgesSection: {
    marginBottom: 16,
  },
  badgesTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  badgesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  actionButtons: {
    marginTop: 24,
  },
  submitButton: {
    marginBottom: 12,
  },
  resultActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionButton: {
    flex: 1,
    marginHorizontal: 4,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
  loadingSubtext: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  loadingNote: {
    fontSize: 12,
    marginTop: 12,
    textAlign: 'center',
  },
}) 