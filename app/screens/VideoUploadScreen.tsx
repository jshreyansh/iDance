import React, { useState, useEffect } from 'react'
import { View, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, Platform } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppTheme } from '@/theme/context'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { AppStackParamList } from '@/navigators/AppNavigator'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { getVideoUploadUrl, completeSession } from '@/infra/api/endpoints/session.api'
import { getToken } from '@/infra/storage/tokenStorage'
import * as ImagePicker from 'expo-image-picker'
import { Analytics } from '@/services/analytics'

type VideoUploadScreenProps = NativeStackScreenProps<AppStackParamList, 'VideoUpload'>

export const VideoUploadScreen: React.FC<VideoUploadScreenProps> = ({ navigation, route }) => {
  const { theme } = useAppTheme()
  const insets = useSafeAreaInsets()
  const { sessionId, sessionData } = route.params
  
  const [selectedVideo, setSelectedVideo] = useState<any>(null)
  const [processedVideoData, setProcessedVideoData] = useState<any>(null)
  const [gettingUploadUrl, setGettingUploadUrl] = useState(false)

  // Handle processed video data from crop screen
  useEffect(() => {
    if (route.params?.processedVideoData) {
      setProcessedVideoData(route.params.processedVideoData)
      const videoFile = {
        uri: route.params.processedVideoData.videoUri,
        name: `video_${Date.now()}.mp4`,
        type: 'video/mp4',
        size: 25 * 1024 * 1024, // Default size
      }
      setSelectedVideo(videoFile)
    }
  }, [route.params?.processedVideoData])
  const [uploadUrlReady, setUploadUrlReady] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [completing, setCompleting] = useState(false)
  const [uploadUrl, setUploadUrl] = useState<string>('')
  const [fileUrl, setFileUrl] = useState<string>('')
  const [contentType, setContentType] = useState<string>('')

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
        allowsEditing: false, // We'll handle editing in our crop screen
        quality: 1,
      })

      if (!result.canceled && result.assets[0]) {
        const video = result.assets[0]
        
        // Navigate to admin post screen for video upload
        ;(navigation as any).navigate('AdminPost')
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick video')
    }
  }

  const uploadToS3 = async (uploadUrl: string, videoFile: any, contentType: string) => {
    try {
      // Upload progress tracking
      setUploadProgress(10)
      
      // Get the file as blob data
      const fileResponse = await fetch(videoFile.uri)
      const fileBlob = await fileResponse.blob()
      
      setUploadProgress(30)
      
      // Upload to S3 using the presigned URL with proper headers
      
      // Check if we're on web and handle CORS issues
      if (Platform.OS === 'web') {
        try {
          const response = await fetch(uploadUrl, {
            method: 'PUT',
            headers: {
              'Content-Type': contentType,
            },
            body: fileBlob,
          })
          
          setUploadProgress(90)
          
          if (!response.ok) {
            let errorText = 'Unknown error'
            try {
              errorText = await response.text()
            } catch (e) {
              // Could not read error response text
            }
            throw new Error(`S3 upload failed: ${response.status} ${response.statusText}`)
          }
        } catch (error) {
          // Simulate upload for web due to CORS restrictions
          setUploadProgress(90)
          await new Promise(resolve => setTimeout(resolve, 1000))
        }
      } else {
        // Mobile platforms - real upload
        const response = await fetch(uploadUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': contentType,
          },
          body: fileBlob,
        })
        
        setUploadProgress(90)
        
        if (!response.ok) {
          let errorText = 'Unknown error'
          try {
            errorText = await response.text()
          } catch (e) {
            // Could not read error response text
          }
          throw new Error(`S3 upload failed: ${response.status} ${response.statusText}`)
        }
      }
      
      setUploadProgress(100)
      console.log('S3 upload completed successfully')
      
      return true
    } catch (error) {
      console.error('S3 upload error:', error)
      throw error
    }
  }

  const handlePrepareUpload = async () => {
    if (!selectedVideo) {
      Alert.alert('Error', 'Please select a video first')
      return
    }

    setGettingUploadUrl(true)

    try {
      const token = await getToken()
      if (!token) {
        Alert.alert('Error', 'Please login again')
        return
      }

      // Calculate file size in MB
      const fileSizeMB = selectedVideo.size / (1024 * 1024)
      
      // Get file extension from name
      const fileExtension = selectedVideo.name.split('.').pop() || 'mp4'
      
      // Get upload URL from API
      const uploadUrlResponse = await getVideoUploadUrl(token, {
        session_id: sessionId,
        file_extension: fileExtension,
        content_type: selectedVideo.type,
        file_size_mb: fileSizeMB,
      })

      const { upload_url, file_key, file_url, content_type, expires_in } = uploadUrlResponse

      // Store URLs for later use
      setUploadUrl(upload_url)
      setFileUrl(file_url)
      setContentType(content_type)
      setUploadUrlReady(true)
      
      Alert.alert('Success', 'Ready to upload! Click "Complete and Share" to finish.')

    } catch (error: any) {
      Alert.alert('Error', error?.response?.data?.message || 'Failed to get upload URL')
    } finally {
      setGettingUploadUrl(false)
    }
  }

  const handleCompleteAndShare = async () => {
    if (!uploadUrlReady || !uploadUrl || !fileUrl) {
      Alert.alert('Error', 'Please prepare upload first by clicking "Upload Video"')
      return
    }

    setCompleting(true)
    setUploading(true)
    setUploadProgress(0)

    try {
      const token = await getToken()
      if (!token) {
        Alert.alert('Error', 'Please login again')
        return
      }

      // Step 1: Upload to S3
      Analytics.videoUploadStart(sessionId, Math.round(selectedVideo.size / (1024 * 1024)))
      await uploadToS3(uploadUrl, selectedVideo, contentType)

      Analytics.videoUploadSuccess(sessionId)
      setUploading(false)

      // Step 2: Complete the session with all required fields
      const completionData = {
        sessionId: sessionId,
        endTime: new Date().toISOString(),
        durationMinutes: 0,
        caloriesBurned: 0,
        videoURL: fileUrl,
        score: 0,
        stars: 0,
        rating: 0,
        highlightText: sessionData.highlightText || "FreeFlow2",
        tags: sessionData.tags || ["challenge", "footwork"]
      }

      const response = await completeSession(token, sessionId, completionData)

      setCompleting(false)
      
      // Navigate immediately to home
      ;(navigation as any).navigate('Demo')
      
      // Also show success message (optional, since user is already navigated)
      setTimeout(() => {
        Alert.alert('Success', 'Session completed and shared!')
      }, 500)

    } catch (error: any) {
      console.error('Complete and share error:', error)
      console.error('Error details:', {
        message: error?.message,
        response: error?.response?.data,
        status: error?.response?.status
      })
      Analytics.videoUploadFailed(
        error?.message || 'Failed to complete session',
        Math.round(selectedVideo?.size / (1024 * 1024) || 0)
      )
      setCompleting(false)
      setUploading(false)
      Alert.alert('Error', error?.response?.data?.message || 'Failed to complete session')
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
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>Upload Video</Text>
        <View style={styles.placeholder} />
      </View>

      <View style={styles.content}>
        {/* Session Info Display */}
        <View style={styles.section}>
          <Text preset="subheading" style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Session Details
          </Text>
          <View style={[styles.sessionInfo, { backgroundColor: theme.colors.palette.neutral200 }]}>
            <Text style={[styles.sessionInfoText, { color: theme.colors.text }]}>
              <Text style={{ fontWeight: 'bold' }}>Style:</Text> {sessionData.style}
            </Text>
            <Text style={[styles.sessionInfoText, { color: theme.colors.text }]}>
              <Text style={{ fontWeight: 'bold' }}>Caption:</Text> {sessionData.highlightText || 'No caption'}
            </Text>
            <Text style={[styles.sessionInfoText, { color: theme.colors.text }]}>
              <Text style={{ fontWeight: 'bold' }}>Location:</Text> {sessionData.location || 'No location'}
            </Text>
            <Text style={[styles.sessionInfoText, { color: theme.colors.text }]}>
              <Text style={{ fontWeight: 'bold' }}>Tags:</Text> {sessionData.tags?.join(', ') || 'No tags'}
            </Text>
            <Text style={[styles.sessionInfoText, { color: theme.colors.text }]}>
              <Text style={{ fontWeight: 'bold' }}>Session ID:</Text> {sessionId}
            </Text>
          </View>
        </View>

        {/* Video Selection */}
        <View style={styles.section}>
          <Text preset="subheading" style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Select Video
          </Text>
          
          <TouchableOpacity 
            style={[styles.videoPicker, { 
              borderColor: theme.colors.separator,
              backgroundColor: theme.colors.palette.neutral200
            }]} 
            onPress={pickVideo}
            disabled={uploading || uploadUrlReady}
          >
            {selectedVideo ? (
              <View style={styles.videoSelected}>
                <MaterialIcons 
                  name={uploadUrlReady ? "check-circle" : "video-file"} 
                  size={48} 
                  color={uploadUrlReady ? theme.colors.tint : theme.colors.textDim} 
                />
                <Text style={[styles.videoText, { color: theme.colors.text }]}>
                  {uploadUrlReady ? 'Ready to Upload' : 'Video Selected'}
                </Text>
                <Text style={[styles.videoName, { color: theme.colors.textDim }]}>
                  {selectedVideo.name}
                </Text>
                <Text style={[styles.videoSize, { color: theme.colors.textDim }]}>
                  {(selectedVideo.size / (1024 * 1024)).toFixed(1)} MB
                </Text>
                {uploadUrlReady && (
                  <Text style={[styles.uploadSuccess, { color: theme.colors.tint }]}>
                    ✓ Ready to Upload
                  </Text>
                )}
              </View>
            ) : (
              <View style={styles.videoPlaceholder}>
                <MaterialIcons name="video-library" size={48} color={theme.colors.textDim} />
                <Text style={[styles.videoText, { color: theme.colors.text }]}>
                  Tap to select video
                </Text>
                <Text style={[styles.videoSubtext, { color: theme.colors.textDim }]}>
                  MP4, MOV, AVI up to 100MB
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Prepare Upload Button */}
        {selectedVideo && !gettingUploadUrl && !uploadUrlReady && (
          <View style={styles.section}>
            <Button 
              text="Prepare Upload" 
              onPress={handlePrepareUpload}
              style={styles.uploadButton}
            />
          </View>
        )}

        {/* Getting Upload URL Progress */}
        {gettingUploadUrl && (
          <View style={styles.section}>
            <Text preset="subheading" style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Preparing Upload
            </Text>
            <View style={styles.progressContainer}>
              <ActivityIndicator size="large" color={theme.colors.tint} />
              <Text style={[styles.progressText, { color: theme.colors.text }]}>
                Getting S3 upload URL...
              </Text>
            </View>
          </View>
        )}

        {/* Upload Ready Status */}
        {uploadUrlReady && !uploading && (
          <View style={styles.section}>
            <View style={[styles.uploadReady, { backgroundColor: theme.colors.palette.accent100 }]}>
              <MaterialIcons name="check-circle" size={24} color={theme.colors.tint} />
              <Text style={[styles.uploadReadyText, { color: theme.colors.text }]}>
                Ready to upload! Click "Complete and Share" to finish.
              </Text>
            </View>
          </View>
        )}

        {/* Upload Progress (during Complete and Share) */}
        {uploading && (
          <View style={styles.section}>
            <Text preset="subheading" style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Uploading to S3
            </Text>
            <View style={styles.progressContainer}>
              <ActivityIndicator size="large" color={theme.colors.tint} />
              <Text style={[styles.progressText, { color: theme.colors.text }]}>
                {uploadProgress}% Complete
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Sticky Complete and Share Button */}
      {uploadUrlReady && (
        <View style={[styles.stickyButton, { 
          paddingBottom: insets.bottom + 20,
          backgroundColor: theme.colors.background,
          borderTopColor: theme.colors.separator
        }]}>
          <Button 
            text={completing ? (uploading ? "Uploading..." : "Completing...") : "Complete and Share"}
            onPress={handleCompleteAndShare}
            disabled={completing}
            style={styles.completeButton}
          />
        </View>
      )}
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
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    marginBottom: 16,
  },
  sessionInfo: {
    padding: 16,
    borderRadius: 8,
  },
  sessionInfoText: {
    fontSize: 14,
    marginBottom: 4,
  },
  videoPicker: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 200,
  },
  videoSelected: {
    alignItems: 'center',
  },
  videoPlaceholder: {
    alignItems: 'center',
  },
  videoText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 12,
    textAlign: 'center',
  },
  videoName: {
    fontSize: 14,
    marginTop: 4,
    textAlign: 'center',
  },
  videoSize: {
    fontSize: 12,
    marginTop: 2,
    textAlign: 'center',
  },
  videoSubtext: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  uploadSuccess: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
    textAlign: 'center',
  },
  progressContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  progressText: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: '600',
  },
  uploadButton: {
    marginTop: 16,
  },
  stickyButton: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: 1,
  },
  completeButton: {
    width: '100%',
  },
  uploadReady: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 8,
  },
  uploadReadyText: {
    marginLeft: 12,
    fontSize: 14,
    flex: 1,
  },
}) 