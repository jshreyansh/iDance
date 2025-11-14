import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { View, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Platform, StyleSheet, TextInput } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { MaterialIcons } from '@expo/vector-icons'
import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'
import * as ImagePicker from 'expo-image-picker'
import * as FileSystem from 'expo-file-system'
import Video from 'react-native-video'

import { getTempVideoUploadUrl } from '@/infra/api/endpoints/video.api'
import { queueAutoCutJob, getAutoCutJob, AutoCutJobResponse } from '@/infra/api/endpoints/autocut.api'

type SelectedVideo = {
  uri: string
  name: string
  type: string
  size: number
  file?: any
}

const CUT_STYLES: Array<{ id: 'dynamic' | 'smooth'; label: string; description: string }> = [
  { id: 'dynamic', label: 'Dynamic', description: 'High-energy cuts that follow every beat' },
  { id: 'smooth', label: 'Smooth', description: 'Fewer cuts for a cinematic feel' },
]

const PROCESSING_MODES: Array<{ id: 'fast' | 'balanced' | 'cinema'; label: string; description: string }> = [
  { id: 'fast', label: 'Fast', description: 'Quick turnaround, best for previews' },
  { id: 'balanced', label: 'Balanced', description: 'Recommended for most videos' },
  { id: 'cinema', label: 'Cinema', description: 'Highest quality, longer processing time' },
]

export const AutoCutScreen: React.FC = () => {
  const navigation = useNavigation()
  const insets = useSafeAreaInsets()
  const { theme } = useAppTheme()

  const [selectedVideo, setSelectedVideo] = useState<SelectedVideo | null>(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isUploading, setIsUploading] = useState(false)
  const [status, setStatus] = useState<'idle' | 'uploading' | 'queued' | 'processing' | 'completed' | 'failed'>('idle')
  const [statusMessage, setStatusMessage] = useState<string>('')
  const [taskId, setTaskId] = useState<string | null>(null)
  const [jobResult, setJobResult] = useState<AutoCutJobResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cutStyle, setCutStyle] = useState<'dynamic' | 'smooth'>('dynamic')
  const [processingMode, setProcessingMode] = useState<'fast' | 'balanced' | 'cinema'>('fast')
  const [maxDuration, setMaxDuration] = useState<string>('45')
  const [sourceVideoUrl, setSourceVideoUrl] = useState<string | null>(null)

  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null)

  const primaryButtonDisabled = useMemo(() => {
    return !selectedVideo || isUploading || status === 'processing' || status === 'queued'
  }, [selectedVideo, isUploading, status])

  const pickVideo = useCallback(async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync()
      if (!permissionResult.granted) {
        Alert.alert('Permission Required', 'Please allow access to your media library to upload a video.')
        return
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: false,
        quality: 1,
      })

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0]
        setSelectedVideo({
          uri: asset.uri,
          name: asset.fileName || `autocut_${Date.now()}.mp4`,
          type: asset.type || 'video/mp4',
          size: asset.fileSize || 0,
          file: (asset as any).file ?? undefined,
        })
        setStatus('idle')
        setStatusMessage('')
        setJobResult(null)
        setTaskId(null)
        setSourceVideoUrl(null)
        setUploadProgress(0)
        setError(null)
      }
    } catch (err) {
      console.error('Video picker error:', err)
      Alert.alert('Error', 'Failed to pick a video. Please try again.')
    }
  }, [])

  const clearPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
      pollIntervalRef.current = null
    }
  }, [])

  const pollJobStatus = useCallback(
    async (id: string) => {
      try {
        const data = await getAutoCutJob(id)
        setJobResult(data)
        setStatus(data.status)
        setStatusMessage(data.message || '')

        if (data.status === 'completed' || data.status === 'failed') {
          clearPolling()
        }
      } catch (err: any) {
        console.error('AutoCut poll error:', err)
        setError(err?.message || 'Failed to check job status')
        clearPolling()
      }
    },
    [clearPolling]
  )

  useEffect(() => {
    return () => {
      clearPolling()
    }
  }, [clearPolling])

  const startPolling = useCallback(
    (id: string) => {
      clearPolling()
      pollIntervalRef.current = setInterval(() => {
        pollJobStatus(id)
      }, 6000)
    },
    [pollJobStatus, clearPolling]
  )

  const handleStartAutoCut = useCallback(async () => {
    if (!selectedVideo) {
      Alert.alert('Select a Video', 'Please choose a video clip to beat sync.')
      return
    }

    try {
      setIsUploading(true)
      setStatus('uploading')
      setStatusMessage('Uploading video...')
      setError(null)
      setJobResult(null)
      setTaskId(null)

      let fileSizeMB = selectedVideo.size / (1024 * 1024)
      if (!fileSizeMB || Number.isNaN(fileSizeMB) || fileSizeMB === 0) {
        const info = await FileSystem.getInfoAsync(selectedVideo.uri)
        fileSizeMB = (info.size || 0) / (1024 * 1024)
      }

      const uploadMeta = await getTempVideoUploadUrl({
        file_extension: selectedVideo.name.split('.').pop() || 'mp4',
        content_type: selectedVideo.type || 'video/mp4',
        file_size_mb: fileSizeMB || 25,
        original_filename: selectedVideo.name,
      })

      const uploadUrl = uploadMeta.upload_url
      const fileUrl = uploadMeta.file_url || uploadMeta.tempVideoUrl
      if (!uploadUrl || !fileUrl) {
        throw new Error('Failed to get upload URL')
      }

      setSourceVideoUrl(fileUrl)

      if (Platform.OS === 'web' && selectedVideo.file) {
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest()
          xhr.upload.addEventListener('progress', (event) => {
            if (event.lengthComputable) {
              const progress = (event.loaded / event.total) * 100
              setUploadProgress(progress)
            }
          })
          xhr.addEventListener('load', () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve()
            } else {
              reject(new Error(`Upload failed with status ${xhr.status}`))
            }
          })
          xhr.addEventListener('error', () => reject(new Error('Upload failed')))
          xhr.open('PUT', uploadUrl)
          xhr.setRequestHeader('Content-Type', selectedVideo.type || 'video/mp4')
          xhr.send(selectedVideo.file as any)
        })
      } else {
        const uploadResult = await FileSystem.uploadAsync(uploadUrl, selectedVideo.uri, {
          httpMethod: 'PUT',
          uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
          headers: {
            'Content-Type': selectedVideo.type || 'video/mp4',
          },
        })

        if (uploadResult.status < 200 || uploadResult.status >= 300) {
          throw new Error(`Upload failed with status ${uploadResult.status}`)
        }

        setUploadProgress(100)
      }

      setStatus('queued')
      setStatusMessage('Queuing AutoCut job...')

      const payload = {
        video_url: fileUrl,
        cut_style: cutStyle,
        processing_mode: processingMode,
        max_duration: maxDuration ? parseFloat(maxDuration) : undefined,
      }

      const job = await queueAutoCutJob(payload)
      setTaskId(job.task_id)
      setStatus(job.status)
      setStatusMessage(job.message || 'Processing...')
      setJobResult(job)

      if (job.task_id) {
        pollJobStatus(job.task_id)
        startPolling(job.task_id)
      }
    } catch (err: any) {
      console.error('AutoCut error:', err)
      setError(err?.message || 'Something went wrong. Please try again.')
      setStatus('failed')
      setStatusMessage(err?.message || 'Failed to start AutoCut.')
      clearPolling()
    } finally {
      setIsUploading(false)
    }
  }, [
    selectedVideo,
    cutStyle,
    processingMode,
    maxDuration,
    pollJobStatus,
    startPolling,
    clearPolling,
  ])

  const renderOptionPill = (
    current: string,
    value: string,
    label: string,
    description: string,
    onPress: () => void
  ) => {
    const isActive = current === value
    return (
      <TouchableOpacity
        key={value}
        onPress={onPress}
        activeOpacity={0.9}
        style={[
          styles.optionPill,
          {
            borderColor: isActive ? theme.colors.tint : theme.colors.separator,
            backgroundColor: isActive ? theme.colors.tint + '22' : theme.colors.background,
          },
        ]}
      >
        <Text style={[styles.optionLabel, { color: theme.colors.text }]}>{label}</Text>
        <Text style={[styles.optionDescription, { color: theme.colors.textDim }]}>{description}</Text>
        {isActive && (
          <MaterialIcons
            name="check-circle"
            size={18}
            color={theme.colors.tint}
            style={{ position: 'absolute', top: 12, right: 12 }}
          />
        )}
      </TouchableOpacity>
    )
  }

  const renderStatusCard = () => {
    if (status === 'idle') return null

    const isProcessing = status === 'uploading' || status === 'queued' || status === 'processing'
    const isError = status === 'failed'
    const isSuccess = status === 'completed'

    return (
      <View
        style={[
          styles.statusCard,
          {
            backgroundColor: theme.colors.background,
            borderColor: isError
              ? theme.colors.error
              : isSuccess
              ? theme.colors.palette.green500 || '#2ecc71'
              : theme.colors.separator,
          },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <MaterialIcons
            name={
              isError
                ? 'error-outline'
                : isSuccess
                ? 'check-circle-outline'
                : status === 'uploading'
                ? 'cloud-upload'
                : 'motion-photos-auto'
            }
            size={22}
            color={
              isError
                ? theme.colors.error
                : isSuccess
                ? theme.colors.palette.green500 || '#2ecc71'
                : theme.colors.tint
            }
          />
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '600', color: theme.colors.text }}>
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </Text>
            <Text style={{ color: theme.colors.textDim, marginTop: 4 }}>{statusMessage}</Text>
            {isProcessing && uploadProgress > 0 && (
              <Text style={{ color: theme.colors.textDim, marginTop: 4 }}>
                Upload Progress: {uploadProgress.toFixed(0)}%
              </Text>
            )}
            {taskId && (
              <Text style={{ color: theme.colors.textDim, marginTop: 4 }}>Task ID: {taskId}</Text>
            )}
          </View>
        </View>
        {isProcessing && (
          <ActivityIndicator
            style={{ marginTop: 16 }}
            size="small"
            color={theme.colors.tint}
          />
        )}
        {error && (
          <Text style={{ color: theme.colors.error, marginTop: 16 }}>
            {error}
          </Text>
        )}
      </View>
    )
  }

  const renderResult = () => {
    if (!jobResult || jobResult.status !== 'completed' || !jobResult.result_url) return null

    return (
      <View style={[styles.section, { backgroundColor: theme.colors.background }]}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Processed Clip</Text>
        <Text style={{ color: theme.colors.textDim, marginBottom: 16 }}>
          Enjoy your beat-synced video! You can download or share this clip anytime.
        </Text>
        <View style={[styles.videoPreview, { borderColor: theme.colors.separator }]}>
          <Video
            source={{ uri: jobResult.result_url }}
            style={{ width: '100%', height: 220, borderRadius: 16 }}
            controls
            resizeMode="cover"
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
          <TouchableOpacity
            style={[
              styles.secondaryButton,
              { borderColor: theme.colors.tint, backgroundColor: theme.colors.tint + '15' },
            ]}
            onPress={() => {
              if (Platform.OS === 'web') {
                window.open(jobResult.result_url, '_blank')
              } else {
                Alert.alert('Download', 'Copy the link to download:\n' + jobResult.result_url)
              }
            }}
          >
            <MaterialIcons name="file-download" size={20} color={theme.colors.tint} />
            <Text style={{ color: theme.colors.tint, fontWeight: '600' }}>Download</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.secondaryButton,
              { borderColor: theme.colors.separator },
            ]}
            onPress={() => {
              if (jobResult.metadata) {
                Alert.alert('AutoCut Metadata', JSON.stringify(jobResult.metadata, null, 2))
              } else {
                Alert.alert('Metadata', 'No additional metadata available for this clip yet.')
              }
            }}
          >
            <MaterialIcons name="info" size={20} color={theme.colors.text} />
            <Text style={{ color: theme.colors.text, fontWeight: '600' }}>View Details</Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View
        style={{
          paddingTop: insets.top + 12,
          paddingBottom: 12,
          paddingHorizontal: 16,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: theme.colors.palette.neutral200,
          }}
        >
          <MaterialIcons name="arrow-back" size={20} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={{ fontSize: 18, fontWeight: '700', color: theme.colors.text }}>
          Beat Sync (AutoCut)
        </Text>
        <View style={{ width: 40, height: 40 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      >
        <View style={[styles.section, { backgroundColor: theme.colors.background }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Fix your dance clip in one click
          </Text>
          <Text style={{ color: theme.colors.textDim, marginTop: 8 }}>
            Upload a raw clip and AutoCut will automatically align your moves to the beat,
            highlight transitions, and trim the result to the perfect length.
          </Text>
          <TouchableOpacity
            onPress={pickVideo}
            activeOpacity={0.85}
            style={[
              styles.videoPicker,
              {
                borderColor: selectedVideo ? theme.colors.tint : theme.colors.separator,
                backgroundColor: theme.colors.background,
              },
            ]}
          >
            <MaterialIcons
              name={selectedVideo ? 'check-circle' : 'video-call'}
              size={26}
              color={theme.colors.tint}
            />
            <Text style={{ color: theme.colors.text, fontWeight: '600' }}>
              {selectedVideo ? 'Change Video' : 'Select Video'}
            </Text>
            {selectedVideo && (
              <Text style={{ color: theme.colors.textDim }}>
                {selectedVideo.name} · {(selectedVideo.size / (1024 * 1024)).toFixed(1)} MB
              </Text>
            )}
          </TouchableOpacity>
          {selectedVideo && (
            <View style={[styles.videoPreview, { borderColor: theme.colors.separator }]}>
              <Video
                source={{ uri: selectedVideo.uri }}
                style={{ width: '100%', height: 220, borderRadius: 16 }}
                controls
                resizeMode="cover"
              />
            </View>
          )}
        </View>

        <View style={[styles.section, { backgroundColor: theme.colors.background }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Cut Style</Text>
          <View style={{ gap: 12 }}>
            {CUT_STYLES.map((styleOption) =>
              renderOptionPill(
                cutStyle,
                styleOption.id,
                styleOption.label,
                styleOption.description,
                () => setCutStyle(styleOption.id)
              )
            )}
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: theme.colors.background }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Processing Mode</Text>
          <View style={{ gap: 12 }}>
            {PROCESSING_MODES.map((modeOption) =>
              renderOptionPill(
                processingMode,
                modeOption.id,
                modeOption.label,
                modeOption.description,
                () => setProcessingMode(modeOption.id)
              )
            )}
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: theme.colors.background }]}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Trim Length (Optional)</Text>
          <Text style={{ color: theme.colors.textDim, marginBottom: 12 }}>
            Limit how long the processed clip should be. Leave blank to keep the full performance.
          </Text>
          <TextInput
            value={maxDuration}
            onChangeText={setMaxDuration}
            placeholder="e.g. 45 (seconds)"
            keyboardType="numeric"
            placeholderTextColor={theme.colors.textDim}
            style={[
              styles.input,
              {
                borderColor: theme.colors.separator,
                color: theme.colors.text,
                backgroundColor: theme.colors.palette.neutral200 + '30',
              },
            ]}
          />
        </View>

        <View style={[styles.section, { backgroundColor: theme.colors.background }]}>
          <TouchableOpacity
            style={[
              styles.primaryButton,
              {
                backgroundColor: primaryButtonDisabled ? theme.colors.palette.neutral400 : theme.colors.tint,
              },
            ]}
            activeOpacity={0.9}
            disabled={primaryButtonDisabled}
            onPress={handleStartAutoCut}
          >
            {isUploading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <MaterialIcons name="auto-awesome-motion" size={20} color="#fff" />
                <Text style={{ color: '#fff', fontWeight: '700' }}>
                  {status === 'processing' || status === 'queued' ? 'Processing…' : 'Fix my clip'}
                </Text>
              </>
            )}
          </TouchableOpacity>
          <Text style={{ color: theme.colors.textDim, marginTop: 12 }}>
            Tip: Keep your raw clip under 60 seconds for the best results.
          </Text>
        </View>

        {renderStatusCard()}
        {renderResult()}

        {sourceVideoUrl && (
          <View style={[styles.section, { backgroundColor: theme.colors.background }]}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Original Upload</Text>
            <Text style={{ color: theme.colors.textDim, marginBottom: 8 }}>
              We keep your original upload safe while the beat synced version processes.
            </Text>
            <TouchableOpacity
              onPress={() => {
                if (Platform.OS === 'web') {
                  window.open(sourceVideoUrl, '_blank')
                } else {
                  Alert.alert('Original Video', 'Copy the link to download:\n' + sourceVideoUrl)
                }
              }}
              style={[
                styles.secondaryButton,
                { borderColor: theme.colors.separator, marginTop: 8 },
              ]}
            >
              <MaterialIcons name="open-in-new" size={20} color={theme.colors.text} />
              <Text style={{ color: theme.colors.text, fontWeight: '600' }}>Open Original</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  section: {
    marginHorizontal: 16,
    marginBottom: 20,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  videoPicker: {
    marginTop: 16,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 8,
  },
  videoPreview: {
    marginTop: 16,
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  optionPill: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  optionLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  optionDescription: {
    fontSize: 13,
    marginTop: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.select({ ios: 14, default: 12 }),
    fontSize: 15,
  },
  primaryButton: {
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  secondaryButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusCard: {
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
  },
})

