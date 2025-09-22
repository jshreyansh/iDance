import React, { useState, useEffect } from 'react'
import { View, StyleSheet, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Platform } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppTheme } from '@/theme/context'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { AppStackParamList } from '@/navigators/AppNavigator'
import { TextField } from '@/components/TextField'
import { Text } from '@/components/Text'
import { Switch } from '@/components/Toggle/Switch'
import { Button } from '@/components/Button'
import { startSession, getVideoUploadUrl, updateSession, completeSession } from '@/infra/api/endpoints/session.api'
import { uploadVideoToS3 as uploadToS3 } from '@/infra/api/endpoints/auth.api'
import { getToken } from '@/infra/storage/tokenStorage'
import { extractUploadData, handleUploadError } from '@/utils/apiResponseHelpers'

type NewPostMetadataScreenProps = NativeStackScreenProps<AppStackParamList, 'NewPostMetadata'>

export const NewPostMetadataScreen: React.FC<NewPostMetadataScreenProps> = ({ navigation, route }) => {
  const { theme } = useAppTheme()
  const insets = useSafeAreaInsets()
  const { videoUri, videoName, videoType, videoSize } = route.params

  // Form State
  const [style, setStyle] = useState('')
  const [highlightText, setHighlightText] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [sharedToFeed, setSharedToFeed] = useState(true)
  const [location, setLocation] = useState('')
  const [tagInput, setTagInput] = useState('')
  const [tags, setTags] = useState<string[]>([])

  // Session State Management
  const [sessionState, setSessionState] = useState({
    sessionId: null as string | null,
    videoUrl: null as string | null,
    fileKey: null as string | null,
    uploadProgress: 0,
    uploadStatus: 'idle' as 'idle' | 'creating_session' | 'uploading' | 'completed' | 'error',
    uploadError: null as string | null,
    isSharing: false,
    isCompleted: false
  })

  // Convenience getters for backward compatibility
  const sessionId = sessionState.sessionId
  const videoUrl = sessionState.videoUrl
  const uploadProgress = sessionState.uploadProgress
  const uploadStatus = sessionState.uploadStatus
  const uploadError = sessionState.uploadError
  const isSharing = sessionState.isSharing

  // State update helpers
  const updateSessionState = (updates: Partial<typeof sessionState>) => {
    setSessionState(prev => ({ ...prev, ...updates }))
  }

  const setUploadProgress = (progress: number) => updateSessionState({ uploadProgress: progress })
  const setUploadStatus = (status: typeof sessionState.uploadStatus) => updateSessionState({ uploadStatus: status })
  const setUploadError = (error: string | null) => updateSessionState({ uploadError: error })
  const setSessionId = (id: string | null) => updateSessionState({ sessionId: id })
  const setVideoUrl = (url: string | null) => updateSessionState({ videoUrl: url })
  const setIsSharing = (sharing: boolean) => updateSessionState({ isSharing: sharing })

  // Start upload process immediately when screen loads
  useEffect(() => {
    startUploadProcess()
  }, [])

  const startUploadProcess = async () => {
    setUploadStatus('creating_session')
    setUploadProgress(10)

    try {
      const token = await getToken()
      if (!token) {
        throw new Error('Please login again')
      }

      // Step 1: Create session with minimal data
      const minimalSessionData = {
        style: 'Unknown', // Placeholder
        sessionType: 'solo',
        isPublic: false,
        sharedToFeed: false, // Don't share until user confirms
        remixable: true,
        promptUsed: 'New Post',
        inspirationSessionId: null,
        location: '',
        highlightText: 'Dance',
        tags: [],
      }

      console.log('Creating session with minimal data...')
      const sessionResponse = await startSession(token, minimalSessionData)
      
      if (!sessionResponse || !sessionResponse.sessionId) {
        throw new Error('Failed to create session')
      }

      setSessionId(sessionResponse.sessionId)
      setUploadProgress(25)

      // Step 2: Get upload URL
      setUploadStatus('uploading')
      console.log('Getting upload URL...')
      
      const fileSizeMB = videoSize / (1024 * 1024)
      const fileExtension = videoName.split('.').pop() || 'mp4'
      
      const uploadUrlResponse = await getVideoUploadUrl(token, {
        session_id: sessionResponse.sessionId,
        file_extension: fileExtension,
        content_type: videoType,
        file_size_mb: fileSizeMB,
      })

      // Extract upload data directly (response is already unwrapped)
      const uploadData = {
        upload_url: uploadUrlResponse.upload_url,
        file_url: uploadUrlResponse.file_url,
        content_type: uploadUrlResponse.content_type,
        file_key: uploadUrlResponse.file_key
      }
      
      console.log('Upload URL Response:', {
        upload_url: uploadData.upload_url,
        file_url: uploadData.file_url,
        content_type: uploadData.content_type
      })

      setUploadProgress(40)

      // Step 3: Upload video to S3
      console.log('Uploading video to S3...')
      setUploadProgress(60)
      
      // Get video file as blob
      const fileResponse = await fetch(videoUri)
      const fileBlob = await fileResponse.blob()
      
      setUploadProgress(70)
      
      // Use the same working upload function as dance breakdown
      const uploadResponse = await uploadToS3(uploadData.upload_url, fileBlob, uploadData.content_type)
      
      if (!uploadResponse.ok) {
        throw new Error(`Upload failed: ${uploadResponse.status} ${uploadResponse.statusText}`)
      }

      setUploadProgress(80)

      // Step 4: Store data for later completion (don't complete yet)
      console.log('Video upload completed, session ready for metadata update...')
      
      // Store the video URL and file key for later use
      setVideoUrl(uploadData.file_url)
      updateSessionState({ fileKey: uploadData.file_key })

      setUploadProgress(100)
      setUploadStatus('completed')
      console.log('Video upload completed, ready for metadata!')

    } catch (error: any) {
      console.error('Upload process error:', error)
      setUploadStatus('error')
      const errorMessage = handleUploadError(error)
      setUploadError(errorMessage)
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

  const handleShare = async () => {
    if (!style.trim()) {
      Alert.alert('Error', 'Please enter a style name')
      return
    }

    if (!sessionId || !videoUrl) {
      Alert.alert('Error', 'Session not ready. Please wait for upload to complete.')
      return
    }

    if (uploadStatus !== 'completed') {
      Alert.alert('Error', 'Please wait for video upload to complete')
      return
    }

    setIsSharing(true)

    try {
      const token = await getToken()
      if (!token) {
        Alert.alert('Error', 'Please login again')
        return
      }

      console.log('Starting share process...')

      // Step 1: Update session with user's metadata BEFORE completion
      const updateData = {
        style,              // ✅ Can update before completion
        sessionType: 'solo', // ✅ Can update before completion  
        highlightText,
        isPublic,
        sharedToFeed,
        location,
        tags,
      }

      console.log('Updating session with metadata before completion:', updateData)
      await updateSession(token, sessionId, updateData)

      // Step 2: Complete the session to lock it in
      const completionData = {
        sessionId: sessionId,
        endTime: new Date().toISOString(),
        durationMinutes: 0,
        caloriesBurned: 0,
        videoURL: videoUrl,
        score: 0,
        stars: 0,
        rating: 0,
        highlightText,
        tags,
      }

      console.log('Completing session with video URL:', completionData)
      await completeSession(token, sessionId, completionData)

      // Navigate back to feed
      navigation.reset({
        index: 0,
        routes: [{ name: 'Demo' }],
      })
      
      // Show success message
      setTimeout(() => {
        Alert.alert('Success', 'Your dance post has been shared!')
      }, 500)

    } catch (error: any) {
      console.error('Share error:', error)
      Alert.alert('Error', error?.response?.data?.message || 'Failed to share post')
    } finally {
      setIsSharing(false)
    }
  }

  const getUploadStatusText = () => {
    switch (uploadStatus) {
      case 'creating_session':
        return 'Creating session...'
      case 'uploading':
        if (uploadProgress < 80) {
          return 'Uploading video...'
        } else {
          return 'Processing video...'
        }
      case 'completed':
        return 'Ready to add details!'
      case 'error':
        return uploadError || 'Upload failed'
      default:
        return 'Preparing...'
    }
  }

  const getUploadStatusColor = () => {
    switch (uploadStatus) {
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
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>Add Details</Text>
        <TouchableOpacity 
          style={styles.shareButton} 
          onPress={handleShare}
          disabled={isSharing || uploadStatus !== 'completed'}
        >
          <Text style={[
            styles.shareButtonText, 
            { 
              color: (isSharing || uploadStatus !== 'completed') ? theme.colors.textDim : theme.colors.tint 
            }
          ]}>
            {isSharing ? 'Sharing...' : 'Share'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Upload Progress Section */}
      <View style={[styles.uploadSection, { 
        backgroundColor: theme.colors.palette.neutral200,
        borderBottomColor: theme.colors.separator 
      }]}>
        <View style={styles.uploadInfo}>
          <View style={styles.uploadTextContainer}>
            <Text style={[styles.uploadStatusText, { color: getUploadStatusColor() }]}>
              {getUploadStatusText()}
            </Text>
            <Text style={[styles.uploadProgressText, { color: theme.colors.textDim }]}>
              {uploadProgress}% complete
            </Text>
          </View>
          
          {uploadStatus === 'error' ? (
            <TouchableOpacity 
              style={[styles.retryButton, { backgroundColor: theme.colors.tint }]}
              onPress={startUploadProcess}
            >
              <MaterialIcons name="refresh" size={20} color={theme.colors.background} />
            </TouchableOpacity>
          ) : uploadStatus === 'completed' ? (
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
                backgroundColor: uploadStatus === 'error' ? theme.colors.error : theme.colors.tint,
                width: `${uploadProgress}%` 
              }
            ]} 
          />
        </View>
      </View>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Style Name */}
        <TextField
          label="Style Name *"
          placeholder="e.g. Hip-hop, Ballet, Jazz"
          value={style}
          onChangeText={setStyle}
          containerStyle={styles.input}
        />

        {/* Caption */}
        <TextField
          label="Caption"
          placeholder="Write a caption for your dance..."
          value={highlightText}
          onChangeText={setHighlightText}
          containerStyle={styles.input}
          multiline
          numberOfLines={3}
        />

        {/* Toggles Row */}
        <View style={styles.togglesRow}>
          {/* Visibility Toggle */}
          <View style={styles.toggleCol}>
            <Text preset="subheading" style={[styles.sectionHeading, { color: theme.colors.text }]}>Visibility</Text>
            <View style={styles.toggleRow}>
              <Text style={[styles.toggleLabel, { color: theme.colors.text }]}>Private</Text>
              <Switch value={isPublic} onValueChange={setIsPublic} />
              <Text style={[styles.toggleLabel, { color: theme.colors.text }]}>Public</Text>
            </View>
          </View>
          
          {/* Share on Feed Toggle */}
          <View style={styles.toggleCol}>
            <Text preset="subheading" style={[styles.sectionHeading, { color: theme.colors.text }]}>Share on Feed</Text>
            <View style={styles.toggleRow}>
              <Text style={[styles.toggleLabel, { color: theme.colors.text }]}>No</Text>
              <Switch value={sharedToFeed} onValueChange={setSharedToFeed} />
              <Text style={[styles.toggleLabel, { color: theme.colors.text }]}>Yes</Text>
            </View>
          </View>
        </View>

        {/* Location */}
        <TextField
          label="Location"
          placeholder="e.g. Los Angeles, Dance Studio"
          value={location}
          onChangeText={setLocation}
          containerStyle={styles.input}
        />

        {/* Tags */}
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

        {/* Upload Status Info */}
        {uploadStatus !== 'completed' && (
          <View style={[styles.statusCard, { 
            backgroundColor: theme.colors.palette.neutral200,
            borderColor: theme.colors.separator 
          }]}>
            <Text style={[styles.statusTitle, { color: theme.colors.text }]}>
              Video Processing
            </Text>
            <Text style={[styles.statusDescription, { color: theme.colors.textDim }]}>
              Your video is being uploaded and processed in the background. You can fill out the details while we handle the upload.
            </Text>
          </View>
        )}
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
  shareButton: {
    padding: 8,
  },
  shareButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  uploadSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  uploadInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  uploadTextContainer: {
    flex: 1,
  },
  uploadStatusText: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  uploadProgressText: {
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
  sectionHeading: {
    marginBottom: 8,
  },
  input: {
    marginBottom: 16,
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
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  toggleLabel: {
    fontSize: 14,
    marginHorizontal: 8,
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
    marginBottom: 16,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    marginBottom: 8,
  },
  tagText: {
    fontSize: 14,
    marginRight: 4,
  },
  statusCard: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 16,
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  statusDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
})
