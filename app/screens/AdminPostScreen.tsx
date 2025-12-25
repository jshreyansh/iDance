import React, { useState } from 'react'
import { View, StyleSheet, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Platform, Linking } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppTheme } from '@/theme/context'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { AppStackParamList } from '@/navigators/AppNavigator'
import { CommonActions } from '@react-navigation/native'
import { TextField } from '@/components/TextField'
import { Text } from '@/components/Text'
import { Switch } from '@/components/Toggle/Switch'
import { Button } from '@/components/Button'
import { startSession, getVideoUploadUrl, completeSession } from '@/infra/api/endpoints/session.api'
import { uploadVideoToS3 as uploadToS3 } from '@/infra/api/endpoints/auth.api'
import { getToken } from '@/infra/storage/tokenStorage'
import * as ImagePicker from 'expo-image-picker'
import { Analytics } from '@/services/analytics'

type AdminPostScreenProps = NativeStackScreenProps<AppStackParamList, 'AdminPost'>

export const AdminPostScreen: React.FC<AdminPostScreenProps> = ({ navigation }) => {
  const { theme } = useAppTheme()
  const insets = useSafeAreaInsets()

  // Form State
  const [style, setStyle] = useState('')
  const [highlightText, setHighlightText] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [sharedToFeed, setSharedToFeed] = useState(true)
  const [remixable, setRemixable] = useState(true)
  const [location, setLocation] = useState('')
  const [tagInput, setTagInput] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [promptUsed, setPromptUsed] = useState('')
  const [inspirationSessionId, setInspirationSessionId] = useState('')
  const [durationMinutes, setDurationMinutes] = useState('')
  const [caloriesBurned, setCaloriesBurned] = useState('')
  const [score, setScore] = useState('')
  const [stars, setStars] = useState('')
  const [rating, setRating] = useState('')

  // Video State
  const [selectedVideo, setSelectedVideo] = useState<{
    uri: string
    name: string
    type: string
    size: number
  } | null>(null)
  const [isPickingVideo, setIsPickingVideo] = useState(false)

  // Submit State
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitProgress, setSubmitProgress] = useState(0)
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'creating_session' | 'uploading' | 'completing' | 'completed' | 'error'>('idle')
  const [submitError, setSubmitError] = useState<string | null>(null)

  // Terms Acceptance State
  const [termsAccepted, setTermsAccepted] = useState(false)

  const pickVideoFromGallery = async () => {
    // Track video upload button click
    Analytics.videoUploadClick('admin_post_gallery')

    setIsPickingVideo(true)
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
        setSelectedVideo({
          uri: video.uri,
          name: `video_${Date.now()}.mp4`,
          type: 'video/mp4',
          size: video.fileSize || 25 * 1024 * 1024,
        })
      }
    } catch (error) {
      console.error('Video picker error:', error)
      Alert.alert('Error', 'Failed to pick video')
    } finally {
      setIsPickingVideo(false)
    }
  }

  const pickVideoFromCamera = async () => {
    // Track video upload button click
    Analytics.videoUploadClick('admin_post_camera')

    setIsPickingVideo(true)
    try {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync()
      
      if (permissionResult.granted === false) {
        Alert.alert('Permission Required', 'Permission to access camera is required!')
        return
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: false,
        quality: 1,
        videoMaxDuration: 60,
      })

      if (!result.canceled && result.assets[0]) {
        const video = result.assets[0]
        setSelectedVideo({
          uri: video.uri,
          name: `video_${Date.now()}.mp4`,
          type: 'video/mp4',
          size: video.fileSize || 25 * 1024 * 1024,
        })
      }
    } catch (error) {
      console.error('Camera error:', error)
      Alert.alert('Error', 'Failed to record video')
    } finally {
      setIsPickingVideo(false)
    }
  }

  const handleAddTag = () => {
    const trimmed = tagInput.trim()
    if (trimmed && !tags.includes(trimmed)) {
      setTags([...tags, trimmed])
      setTagInput('')
    }
  }

  const handleRemoveTag = (tag: string) => {
    setTags(tags.filter(t => t !== tag))
  }

  const validateForm = () => {
    if (!style.trim()) {
      Alert.alert('Validation Error', 'Please enter a style name')
      return false
    }
    if (!selectedVideo) {
      Alert.alert('Validation Error', 'Please select a video')
      return false
    }
    if (!termsAccepted) {
      Alert.alert(
        'Terms Required', 
        'Please accept the Terms of Use and Community Guidelines before posting'
      )
      return false
    }
    return true
  }

  const handleSubmit = async () => {
    if (!validateForm()) return

    setIsSubmitting(true)
    setSubmitProgress(0)
    setSubmitStatus('creating_session')
    setSubmitError(null)

    try {
      const token = await getToken()
      if (!token) {
        throw new Error('Please login again')
      }

      // Step 1: Create session with all form data
      setSubmitProgress(10)
      const sessionData = {
        style: style.trim(),
        sessionType: 'solo',
        isPublic,
        sharedToFeed,
        remixable,
        promptUsed: promptUsed.trim() || 'Admin Post',
        inspirationSessionId: inspirationSessionId.trim() || null,
        location: location.trim(),
        highlightText: highlightText.trim(),
        tags,
      }

      console.log('Creating session with data:', sessionData)
      const sessionResponse = await startSession(token, sessionData)
      
      if (!sessionResponse || !sessionResponse.sessionId) {
        throw new Error('Failed to create session')
      }

      setSubmitProgress(25)

      // Step 2: Get upload URL
      setSubmitStatus('uploading')
      setSubmitProgress(40)
      
      const fileSizeMB = selectedVideo!.size / (1024 * 1024)
      const fileExtension = selectedVideo!.name.split('.').pop() || 'mp4'
      
      const uploadUrlResponse = await getVideoUploadUrl(token, {
        session_id: sessionResponse.sessionId,
        file_extension: fileExtension,
        content_type: selectedVideo!.type,
        file_size_mb: fileSizeMB,
      })

      setSubmitProgress(60)

      // Step 3: Upload video to S3
      console.log('Uploading video to S3...')

      // Track video upload start
      const uploadStartTime = Date.now()
      const fileSizeBytes = selectedVideo!.size
      Analytics.videoUploadStart(fileSizeBytes)

      setSubmitProgress(70)

      const fileResponse = await fetch(selectedVideo!.uri)
      const fileBlob = await fileResponse.blob()

      setSubmitProgress(80)

      const uploadResponse = await uploadToS3(
        uploadUrlResponse.upload_url,
        fileBlob,
        uploadUrlResponse.content_type
      )

      if (!uploadResponse.ok) {
        // Track upload failure
        const errorMsg = `Upload failed: ${uploadResponse.status} ${uploadResponse.statusText}`
        Analytics.videoUploadFailed(errorMsg, fileSizeBytes)
        throw new Error(errorMsg)
      }

      // Track upload success
      const uploadTimeMs = Date.now() - uploadStartTime
      Analytics.videoUploadSuccess(fileSizeBytes, uploadTimeMs)

      setSubmitProgress(90)

      // Step 4: Complete session
      setSubmitStatus('completing')
      const completionData = {
        sessionId: sessionResponse.sessionId,
        endTime: new Date().toISOString(),
        durationMinutes: parseInt(durationMinutes) || 0,
        caloriesBurned: parseInt(caloriesBurned) || 0,
        videoURL: uploadUrlResponse.file_url,
        score: parseInt(score) || 0,
        stars: parseInt(stars) || 0,
        rating: parseFloat(rating) || 0,
        highlightText: highlightText.trim(),
        tags,
      }

      console.log('Completing session:', completionData)
      await completeSession(token, sessionResponse.sessionId, completionData)

      setSubmitProgress(100)
      setSubmitStatus('completed')

      // Navigate to VideoReelScreen to show the uploaded video (same as link-based uploads)
      // Use reset to close modal and navigate to VideoReelScreen as full screen
      // Keep Demo in stack so back navigation works properly
      setTimeout(() => {
        navigation.dispatch(
          CommonActions.reset({
            index: 1,
            routes: [
              { name: 'Demo' }, // Base navigator
              {
                name: 'VideoReel',
                params: {
                  sessionId: sessionResponse.sessionId,
                  enablePracticeMode: false, // Admin posts don't need practice mode by default
                  analyzedVideoUrl: uploadUrlResponse.file_url,
                  fromScreen: 'AdminPost'
                }
              }
            ]
          })
        )
      }, 800)

    } catch (error: any) {
      console.error('Submit error:', error)

      // Track upload failure if error occurred during upload phase
      if (submitStatus === 'uploading' && selectedVideo) {
        const errorMsg = error?.message || 'Failed to upload video'
        Analytics.videoUploadFailed(errorMsg, selectedVideo.size)
      }

      setSubmitStatus('error')
      setSubmitError(error?.message || 'Failed to create admin post')
      
      // Show error popup only on admin screen (don't navigate away)
      Alert.alert(
        'Submission Failed', 
        error?.message || 'Failed to create admin post. Please try again.',
        [
          {
            text: 'Retry',
            onPress: () => {
              setSubmitStatus('idle')
              setSubmitError(null)
              setSubmitProgress(0)
            }
          },
          {
            text: 'Cancel',
            style: 'cancel'
          }
        ]
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const getSubmitStatusText = () => {
    switch (submitStatus) {
      case 'creating_session':
        return 'Creating session...'
      case 'uploading':
        return 'Uploading video...'
      case 'completing':
        return 'Completing session...'
      case 'completed':
        return 'Post created successfully!'
      case 'error':
        return submitError || 'Submission failed'
      default:
        return 'Ready to submit'
    }
  }

  const getSubmitStatusColor = () => {
    switch (submitStatus) {
      case 'completed':
        return theme.colors.tint
      case 'error':
        return theme.colors.error
      default:
        return theme.colors.textDim
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { 
        paddingTop: insets.top,
        borderBottomColor: theme.colors.separator 
      }]}> 
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => navigation.goBack()}
        >
          <MaterialIcons 
            name="arrow-back" 
            size={24} 
            color={theme.colors.text} 
          />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>Add Video</Text>
        <TouchableOpacity 
          style={styles.submitButton} 
          onPress={handleSubmit}
          disabled={isSubmitting}
        >
          <Text style={[
            styles.submitButtonText, 
            { 
              color: isSubmitting ? theme.colors.textDim : theme.colors.tint 
            }
          ]}>
            {isSubmitting ? 'Submitting...' : 'Submit'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Submit Progress Section */}
      {isSubmitting && (
        <View style={[styles.progressSection, { 
          backgroundColor: theme.colors.palette.neutral200,
          borderBottomColor: theme.colors.separator 
        }]}>
          <View style={styles.progressInfo}>
            <View style={styles.progressTextContainer}>
              <Text style={[styles.progressStatusText, { color: getSubmitStatusColor() }]}>
                {getSubmitStatusText()}
              </Text>
              <Text style={[styles.progressText, { color: theme.colors.textDim }]}>
                {submitProgress}% complete
              </Text>
            </View>
            
            {submitStatus === 'error' ? (
              <TouchableOpacity 
                style={[styles.retryButton, { backgroundColor: theme.colors.tint }]}
                onPress={() => {
                  setSubmitStatus('idle')
                  setSubmitError(null)
                  setSubmitProgress(0)
                }}
              >
                <MaterialIcons name="refresh" size={20} color={theme.colors.background} />
              </TouchableOpacity>
            ) : submitStatus === 'completed' ? (
              <MaterialIcons name="check-circle" size={24} color={theme.colors.tint} />
            ) : (
              <ActivityIndicator size="small" color={theme.colors.tint} />
            )}
          </View>
          
          {/* Progress Bar */}
          <View style={[styles.progressBarContainer, { backgroundColor: theme.colors.palette.neutral300 }]}>
            <View 
              style={[
                styles.progressBar, 
                { 
                  backgroundColor: submitStatus === 'error' ? theme.colors.error : theme.colors.tint,
                  width: `${submitProgress}%` 
                }
              ]} 
            />
          </View>
        </View>
      )}

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Video Selection Section */}
        <View style={[styles.section, { 
          backgroundColor: theme.colors.palette.neutral200,
          borderColor: theme.colors.separator 
        }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Video *</Text>
          
          {selectedVideo ? (
            <View style={styles.selectedVideoContainer}>
              <MaterialIcons name="video-file" size={24} color={theme.colors.tint} />
              <View style={styles.selectedVideoInfo}>
                <Text style={[styles.selectedVideoName, { color: theme.colors.text }]}>
                  {selectedVideo.name}
                </Text>
                <Text style={[styles.selectedVideoSize, { color: theme.colors.textDim }]}>
                  {(selectedVideo.size / (1024 * 1024)).toFixed(1)} MB
                </Text>
              </View>
              <TouchableOpacity 
                onPress={() => setSelectedVideo(null)}
                style={styles.removeVideoButton}
              >
                <MaterialIcons name="close" size={20} color={theme.colors.textDim} />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.videoOptionsContainer}>
              <TouchableOpacity 
                style={[styles.videoOption, { 
                  backgroundColor: theme.colors.background,
                  borderColor: theme.colors.separator 
                }]}
                onPress={pickVideoFromGallery}
                disabled={isPickingVideo}
              >
                <MaterialIcons name="video-library" size={24} color={theme.colors.tint} />
                <Text style={[styles.videoOptionText, { color: theme.colors.text }]}>
                  Choose from Gallery
                </Text>
              </TouchableOpacity>
              
              {/* <TouchableOpacity 
                style={[styles.videoOption, { 
                  backgroundColor: theme.colors.background,
                  borderColor: theme.colors.separator 
                }]}
                onPress={pickVideoFromCamera}
                disabled={isPickingVideo}
              >
                <MaterialIcons name="videocam" size={24} color={theme.colors.tint} />
                <Text style={[styles.videoOptionText, { color: theme.colors.text }]}>
                  Record Video
                </Text>
              </TouchableOpacity> */}
            </View>
          )}
          
          {isPickingVideo && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={theme.colors.tint} />
              <Text style={[styles.loadingText, { color: theme.colors.textDim }]}>
                Opening...
              </Text>
            </View>
          )}
        </View>

        {/* Basic Information */}
        <View style={styles.section}>
          {/* <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Basic Information</Text> */}
          
          <TextField
            label="Style Name *"
            placeholder="e.g. Hip-hop, Ballet, Jazz"
            value={style}
            onChangeText={setStyle}
            containerStyle={styles.input}
          />

          <TextField
            label="Caption"
            placeholder="Write a caption for your dance..."
            value={highlightText}
            onChangeText={setHighlightText}
            containerStyle={styles.input}
            multiline
            numberOfLines={3}
          />

          {/* <TextField
            label="Prompt Used"
            placeholder="e.g. Dance to the beat, Freestyle"
            value={promptUsed}
            onChangeText={setPromptUsed}
            containerStyle={styles.input}
          /> */}

          {/* <TextField
            label="Inspiration Session ID"
            placeholder="Optional: ID of inspiring session"
            value={inspirationSessionId}
            onChangeText={setInspirationSessionId}
            containerStyle={styles.input}
          /> */}
        </View>

        {/* Settings */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Settings</Text>
          
          <View style={styles.togglesRow}>
            <View style={styles.toggleCol}>
              <Text style={[styles.toggleLabel, { color: theme.colors.text }]}>Visibility</Text>
              <View style={styles.toggleRow}>
                <Text style={[styles.toggleText, { color: theme.colors.text }]}>Private</Text>
                <Switch value={isPublic} onValueChange={setIsPublic} />
                <Text style={[styles.toggleText, { color: theme.colors.text }]}>Public</Text>
              </View>
            </View>
            
            <View style={styles.toggleCol}>
              <Text style={[styles.toggleLabel, { color: theme.colors.text }]}>Share on Feed</Text>
              <View style={styles.toggleRow}>
                <Text style={[styles.toggleText, { color: theme.colors.text }]}>No</Text>
                <Switch value={sharedToFeed} onValueChange={setSharedToFeed} />
                <Text style={[styles.toggleText, { color: theme.colors.text }]}>Yes</Text>
              </View>
            </View>
          </View>

          {/* <View style={styles.toggleRow}>
            <Text style={[styles.toggleLabel, { color: theme.colors.text }]}>Remixable</Text>
            <Switch value={remixable} onValueChange={setRemixable} />
          </View> */}
        </View>

        {/* Additional Details */}
        <View style={styles.section}>
          {/* <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Additional Details</Text> */}
          
          <TextField
            label="Location"
            placeholder="e.g. Los Angeles, Dance Studio"
            value={location}
            onChangeText={setLocation}
            containerStyle={styles.input}
          />

          {/* <View style={styles.numericInputsRow}>
            <TextField
              label="Duration (minutes)"
              placeholder="0"
              value={durationMinutes}
              onChangeText={setDurationMinutes}
              containerStyle={[styles.input, { flex: 1 }]}
              keyboardType="numeric"
            />
            
            <TextField
              label="Calories Burned"
              placeholder="0"
              value={caloriesBurned}
              onChangeText={setCaloriesBurned}
              containerStyle={[styles.input, { flex: 1 }]}
              keyboardType="numeric"
            />
          </View> */}
{/* 
          <View style={styles.numericInputsRow}>
            <TextField
              label="Score"
              placeholder="0"
              value={score}
              onChangeText={setScore}
              containerStyle={[styles.input, { flex: 1 }]}
              keyboardType="numeric"
            />
            
            <TextField
              label="Stars"
              placeholder="0"
              value={stars}
              onChangeText={setStars}
              containerStyle={[styles.input, { flex: 1 }]}
              keyboardType="numeric"
            />
            
            <TextField
              label="Rating"
              placeholder="0.0"
              value={rating}
              onChangeText={setRating}
              containerStyle={[styles.input, { flex: 1 }]}
              keyboardType="numeric"
            />
          </View> */}
        </View>

        {/* Tags */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Tags</Text>
          
          <View style={styles.tagInputRow}>
            <TextField
              label="Add Tag"
              placeholder="e.g. freestyle, choreo, battle"
              value={tagInput}
              onChangeText={setTagInput}
              containerStyle={[styles.input, { flex: 1 }]}
              onSubmitEditing={handleAddTag}
            />
            <Button text="Add" onPress={handleAddTag} style={styles.addTagButton} />
          </View>
          
          <View style={styles.tagsContainer}>
            {tags.map((item) => (
              <View key={item} style={[styles.tagChip, { 
                backgroundColor: theme.colors.palette.neutral300 
              }]}>
                <Text style={[styles.tagText, { color: theme.colors.text }]}>{item}</Text>
                <TouchableOpacity onPress={() => handleRemoveTag(item)}>
                  <MaterialIcons name="close" size={16} color={theme.colors.textDim} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>

        {/* Terms & Conditions Acceptance */}
        <View style={[styles.termsSection, { 
          backgroundColor: theme.colors.palette.neutral200,
          borderColor: theme.colors.separator 
        }]}>
          <TouchableOpacity 
            style={styles.termsCheckboxContainer}
            onPress={() => setTermsAccepted(!termsAccepted)}
            activeOpacity={0.7}
          >
            <View style={[
              styles.checkbox, 
              { 
                borderColor: termsAccepted ? theme.colors.tint : theme.colors.border,
                backgroundColor: termsAccepted ? theme.colors.tint : 'transparent'
              }
            ]}>
              {termsAccepted && (
                <MaterialIcons name="check" size={18} color={theme.colors.palette.neutral100} />
              )}
            </View>
            
            <View style={styles.termsTextContainer}>
              <Text style={[styles.termsText, { color: theme.colors.text }]}>
                I agree to the{' '}
                <Text 
                  style={[styles.termsLink, { color: theme.colors.tint }]}
                  onPress={(e) => {
                    e.stopPropagation()
                    Linking.openURL('https://dansync.xyz/app/terms')
                  }}
                >
                  Terms of Use
                </Text>
                {' '}and{' '}
                <Text 
                  style={[styles.termsLink, { color: theme.colors.tint }]}
                  onPress={(e) => {
                    e.stopPropagation()
                    Linking.openURL('https://dansync.xyz/app/community-guidelines')
                  }}
                >
                  Community Guidelines
                </Text>
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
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
  submitButton: {
    padding: 8,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  progressSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  progressInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  progressTextContainer: {
    flex: 1,
  },
  progressStatusText: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  progressText: {
    fontSize: 14,
  },
  retryButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBarContainer: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 8,
    padding: 4,
    borderRadius: 12,
    
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  input: {
    marginBottom: 8,
  },
  videoOptionsContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  videoOption: {
    flex: 1,
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  videoOptionText: {
    fontSize: 14,
    fontWeight: '500',
  },
  selectedVideoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    borderRadius: 8,
    gap: 12,
  },
  selectedVideoInfo: {
    flex: 1,
  },
  selectedVideoName: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  selectedVideoSize: {
    fontSize: 12,
  },
  removeVideoButton: {
    padding: 4,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
  },
  loadingText: {
    fontSize: 14,
  },
  togglesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 16,
  },
  toggleCol: {
    flex: 1,
    minWidth: 0,
  },
  toggleLabel: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toggleText: {
    fontSize: 14,
  },
  numericInputsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  tagInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 12,
    gap: 8,
  },
  addTagButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 4,
  },
  tagText: {
    fontSize: 14,
  },
  termsSection: {
    marginTop: 8,
    marginBottom: 24,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  termsCheckboxContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  termsTextContainer: {
    flex: 1,
  },
  termsText: {
    fontSize: 14,
    lineHeight: 20,
  },
  termsLink: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
})
