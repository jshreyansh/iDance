import React, { useState, useEffect, useRef } from 'react'
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
  Modal,
  ScrollView,
  Image,
  useWindowDimensions,
} from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { Audio, AVPlaybackStatus } from 'expo-av'
import { useAppTheme } from '@/theme/context'
import { TextField } from '@/components/TextField'
import { Button } from '@/components/Button'
import { MaterialIcons } from '@expo/vector-icons'
import { Screen } from '@/components/Screen'
import { getToken } from '@/infra/storage/tokenStorage'
import { uploadSong, checkSongStatus, getMatchingSessions, getSessionPlayData } from '@/infra/api/endpoints/justdance.api'
import { useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { AppStackParamList } from '@/navigators/AppNavigator'

type JustDanceNavigationProp = NativeStackNavigationProp<AppStackParamList, 'JustDancePlayground'>

type ProcessingStatus = 'idle' | 'uploading' | 'uploaded' | 'polling' | 'completed' | 'failed'

type SongDetails = {
  song_id: string
  bpm: number
  duration: number
  metadata?: any
  file_url?: string
  coverArtUrl?: string
}

type MatchSession = {
  id: string
  title: string
  description?: string
  bpm: number
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  style: string
  duration: number
  videoUrl: string
  thumbnailUrl: string
  totalSteps: number
  bpmDifference: number
  matchScore: number
}

type MatchesResponse = {
  matches: MatchSession[]
  songBpm: number
  bpmTolerance: number
  totalMatches: number
}

export const JustDanceScreen: React.FC = () => {
  const { theme } = useAppTheme()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  const navigation = useNavigation<JustDanceNavigationProp>()
  
  // Input state
  const [songUrl, setSongUrl] = useState("")
  const [selectedFile, setSelectedFile] = useState<any>(null)
  const [uploadMode, setUploadMode] = useState<'url' | 'file'>('url')
  
  // Flow state
  const [processingStatus, setProcessingStatus] = useState<ProcessingStatus>('idle')
  const [songId, setSongId] = useState<string | null>(null)
  const [songDetails, setSongDetails] = useState<SongDetails | null>(null)
  const [errorMessage, setErrorMessage] = useState('')
  
  // Polling refs
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const maxPollingAttempts = 60 // Max 60 attempts (2-3 minutes)
  const pollingAttemptsRef = useRef(0)

  // Audio player state
  const [sound, setSound] = useState<Audio.Sound | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playbackPosition, setPlaybackPosition] = useState(0)
  const [playbackDuration, setPlaybackDuration] = useState(0)
  const soundRef = useRef<Audio.Sound | null>(null)

  // Matches state
  const [matches, setMatches] = useState<MatchSession[]>([])
  const [loadingMatches, setLoadingMatches] = useState(false)
  const [matchesError, setMatchesError] = useState('')
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)
  const [sessionModalVisible, setSessionModalVisible] = useState(false)
  const [loadingSessionData, setLoadingSessionData] = useState(false)

  // Cleanup polling and audio on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
      }
      // Cleanup audio
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(console.error)
      }
    }
  }, [])

  // Initialize audio player when song details are available
  useEffect(() => {
    if (songDetails?.file_url && processingStatus === 'completed') {
      loadAudio()
    }

    return () => {
      // Cleanup audio when component unmounts or song changes
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(console.error)
      }
    }
  }, [songDetails?.file_url, processingStatus])

  // Load audio file
  const loadAudio = async () => {
    try {
      if (!songDetails?.file_url) return

      // Configure audio mode
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      })

      // Create and load sound
      const { sound: audioSound } = await Audio.Sound.createAsync(
        { uri: songDetails.file_url },
        { shouldPlay: false },
        onPlaybackStatusUpdate
      )

      soundRef.current = audioSound
      setSound(audioSound)

      // Get duration
      const status = await audioSound.getStatusAsync()
      if (status.isLoaded) {
        setPlaybackDuration(status.durationMillis || 0)
      }
    } catch (error) {
      console.error('Error loading audio:', error)
      Alert.alert('Error', 'Failed to load audio file')
    }
  }

  // Playback status update handler
  const onPlaybackStatusUpdate = (status: AVPlaybackStatus) => {
    if (status.isLoaded) {
      setPlaybackPosition(status.positionMillis || 0)
      setPlaybackDuration(status.durationMillis || 0)
      setIsPlaying(!status.isPaused)

      // Handle playback finish
      if (status.didJustFinish) {
        setIsPlaying(false)
        setPlaybackPosition(0)
      }
    }
  }

  // Play/Pause toggle
  const togglePlayPause = async () => {
    try {
      if (!soundRef.current) {
        await loadAudio()
        return
      }

      const status = await soundRef.current.getStatusAsync()
      if (status.isLoaded) {
        if (status.isPlaying) {
          await soundRef.current.pauseAsync()
        } else {
          await soundRef.current.playAsync()
        }
      }
    } catch (error) {
      console.error('Error toggling playback:', error)
    }
  }

  // Format time in milliseconds to MM:SS
  const formatTime = (millis: number): string => {
    const totalSeconds = Math.floor(millis / 1000)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
  }

  // URL validation
  const validateSongUrl = (url: string): boolean => {
    const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+/
    const spotifyRegex = /^(https?:\/\/)?(open\.)?spotify\.com\/.+/
    const soundcloudRegex = /^(https?:\/\/)?(www\.)?soundcloud\.com\/.+/
    
    return youtubeRegex.test(url) || spotifyRegex.test(url) || soundcloudRegex.test(url)
  }

  // Handle file picker
  const handleFilePicker = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync()
      if (permissionResult.granted === false) {
        Alert.alert('Permission Required', 'Permission to access media library is required!')
        return
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All, // Allow audio files
        allowsEditing: false,
        quality: 1,
      })

      if (!result.canceled && result.assets[0]) {
        const file = result.assets[0]
        setSelectedFile(file)
        setSongUrl('')
        setUploadMode('file')
      }
    } catch (error) {
      console.error('Error picking file:', error)
      Alert.alert('Error', 'Failed to pick file')
    }
  }

  // Start polling for song status
  const startPolling = async (songIdToPoll: string) => {
    setProcessingStatus('polling')
    pollingAttemptsRef.current = 0

    const poll = async () => {
      try {
        pollingAttemptsRef.current += 1
        
        if (pollingAttemptsRef.current > maxPollingAttempts) {
          // Stop polling after max attempts
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current)
            pollingIntervalRef.current = null
          }
          setProcessingStatus('failed')
          setErrorMessage('Song processing is taking longer than expected. Please try again.')
          return
        }

        const token = await getToken()
        if (!token) {
          Alert.alert("Error", "Please log in to use this feature")
          return
        }

        const response = await checkSongStatus(token, songIdToPoll)
        const status = response?.data?.processing_status

        if (status === 'completed') {
          // Stop polling
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current)
            pollingIntervalRef.current = null
          }

          // Set song details
          setSongDetails({
            song_id: response.data.song_id,
            bpm: response.data.bpm,
            duration: response.data.duration,
            metadata: response.data.metadata,
            file_url: response.data.file_url,
            coverArtUrl: response.data.metadata?.coverArtUrl || response.data.coverArtUrl,
          })
          
          setProcessingStatus('completed')
        } else if (status === 'failed') {
          // Stop polling
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current)
            pollingIntervalRef.current = null
          }
          
          setProcessingStatus('failed')
          setErrorMessage('Failed to process the song. Please try again.')
        }
        // If still processing, continue polling
      } catch (error: any) {
        console.error('Polling error:', error)
        // Continue polling on error (might be temporary network issue)
      }
    }

    // Poll immediately first time
    await poll()

    // Then poll every 2.5 seconds
    pollingIntervalRef.current = setInterval(poll, 2500)
  }

  // Handle song upload
  const handleUploadSong = async () => {
    try {
      const token = await getToken()
      if (!token) {
        Alert.alert("Error", "Please log in to use this feature")
        return
      }

      setProcessingStatus('uploading')
      setErrorMessage('')

      let response

      if (uploadMode === 'url') {
        // Validate URL
        if (!songUrl.trim()) {
          Alert.alert("Error", "Please enter a song URL")
          setProcessingStatus('idle')
          return
        }

        if (!validateSongUrl(songUrl)) {
          Alert.alert("Invalid URL", "Please enter a valid YouTube, Spotify, or SoundCloud URL")
          setProcessingStatus('idle')
          return
        }

        // Upload via URL
        response = await uploadSong(token, { url: songUrl })
      } else {
        // File upload
        if (!selectedFile) {
          Alert.alert("Error", "Please select a file")
          setProcessingStatus('idle')
          return
        }

        // Create FormData for file upload
        const formData = new FormData()
        const fileExtension = selectedFile.uri.split('.').pop()?.toLowerCase() || 'mp3'
        const fileName = `song_${Date.now()}.${fileExtension}`
        const mimeType = selectedFile.mimeType || `audio/${fileExtension}`
        
        // Handle different platforms
        if (Platform.OS === 'web') {
          // For web, fetch as blob first
          const fileResponse = await fetch(selectedFile.uri)
          const fileBlob = await fileResponse.blob()
          formData.append('file', fileBlob, fileName)
        } else {
          // For React Native, use object format
          formData.append('file', {
            uri: selectedFile.uri,
            name: fileName,
            type: mimeType,
          } as any)
        }

        response = await uploadSong(token, formData)
      }

      // Get song_id from response
      const uploadedSongId = response?.data?.song_id
      if (!uploadedSongId) {
        throw new Error('Failed to get song ID from upload response')
      }

      setSongId(uploadedSongId)
      setProcessingStatus('uploaded')

      // Start polling after a short delay
      setTimeout(() => {
        startPolling(uploadedSongId)
      }, 1000)

    } catch (error: any) {
      console.error('Upload error:', error)
      setProcessingStatus('failed')
      setErrorMessage(
        error.response?.data?.message || 
        error.message || 
        "Failed to upload song. Please try again."
      )
    }
  }

  // Handle Find Dance button
  const handleFindDance = async () => {
    if (!songId) {
      Alert.alert("Error", "No song ID available")
      return
    }

    try {
      setLoadingMatches(true)
      setMatchesError('')
      setMatches([])

      const token = await getToken()
      if (!token) {
        Alert.alert("Error", "Please log in to use this feature")
        setLoadingMatches(false)
        return
      }

      const response = await getMatchingSessions(token, songId, 5.0, 20)
      const matchesData: MatchesResponse = response?.data

      if (matchesData?.matches && Array.isArray(matchesData.matches)) {
        setMatches(matchesData.matches)
        // Clear error if we got a successful response (even if empty)
        setMatchesError('')
      } else {
        // If response structure is unexpected, set empty array and clear error
        setMatches([])
        setMatchesError('')
      }
    } catch (error: any) {
      console.error('Error fetching matches:', error)
      setMatchesError(
        error.response?.data?.message || 
        error.message || 
        "Failed to find matching dances. Please try again."
      )
    } finally {
      setLoadingMatches(false)
    }
  }

  // Handle match card click
  const handleMatchClick = async (sessionId: string) => {
    setSelectedSessionId(sessionId)
    setSessionModalVisible(true)
    setLoadingSessionData(true)

    try {
      const token = await getToken()
      if (!token) {
        Alert.alert("Error", "Please log in to use this feature")
        setSessionModalVisible(false)
        return
      }

      // Fetch session data
      const response = await getSessionPlayData(token, sessionId)
      const sessionData = response?.data
      
      if (sessionData) {
        // Close modal and navigate to playground
        setSessionModalVisible(false)
        setLoadingSessionData(false)
        navigation.navigate('JustDancePlayground', { sessionData })
      } else {
        throw new Error('No session data received')
      }
    } catch (error: any) {
      console.error('Error loading session data:', error)
      Alert.alert(
        "Error",
        error.response?.data?.message || 
        error.message || 
        "Failed to load session data"
      )
      setLoadingSessionData(false)
    }
  }

  // Close session modal
  const handleCloseSessionModal = () => {
    setSessionModalVisible(false)
    setSelectedSessionId(null)
    setLoadingSessionData(false)
  }

  // Reset flow
  const handleReset = async () => {
    // Stop polling if active
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current)
      pollingIntervalRef.current = null
    }

    // Stop and unload audio
    if (soundRef.current) {
      try {
        await soundRef.current.stopAsync()
        await soundRef.current.unloadAsync()
      } catch (error) {
        console.error('Error stopping audio:', error)
      }
      soundRef.current = null
    }
    
    setProcessingStatus('idle')
    setSongId(null)
    setSongDetails(null)
    setSongUrl('')
    setSelectedFile(null)
    setErrorMessage('')
    pollingAttemptsRef.current = 0
    setIsPlaying(false)
    setPlaybackPosition(0)
    setPlaybackDuration(0)
    setSound(null)
  }

  // Format duration in seconds to MM:SS
  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <Screen preset="scroll" style={{ backgroundColor: theme.colors.background }}>
      {/* Processing Modal */}
      <Modal
        visible={processingStatus === 'uploading' || processingStatus === 'uploaded' || processingStatus === 'polling'}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.colors.background }]}>
            <ActivityIndicator size="large" color={theme.colors.tint} />
            
            {processingStatus === 'uploading' && (
              <>
                <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                  Uploading Song...
                </Text>
                <Text style={[styles.modalSubtitle, { color: theme.colors.textDim }]}>
                  Please wait while we upload your song
                </Text>
              </>
            )}

            {processingStatus === 'uploaded' && (
              <>
                <MaterialIcons name="check-circle" size={48} color={theme.colors.tint} style={{ marginTop: 8 }} />
                <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                  Song Uploaded!
                </Text>
                <Text style={[styles.modalSubtitle, { color: theme.colors.textDim }]}>
                  Getting song details ready...
                </Text>
              </>
            )}

            {processingStatus === 'polling' && (
              <>
                <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                  Understanding the Song
                </Text>
                <Text style={[styles.modalSubtitle, { color: theme.colors.textDim }]}>
                  Extracting BPM and analyzing audio...
                </Text>
                <View style={styles.pollingIndicator}>
                  <View style={[styles.pollingDot, { backgroundColor: theme.colors.tint }]} />
                  <View style={[styles.pollingDot, { backgroundColor: theme.colors.tint }]} />
                  <View style={[styles.pollingDot, { backgroundColor: theme.colors.tint }]} />
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        {/* Hero Section */}
        <View style={styles.heroSection}>
          <View style={[styles.heroIconContainer, { backgroundColor: theme.colors.tint + '20' }]}>
            <MaterialIcons name="music-note" size={48} color={theme.colors.tint} />
          </View>
          <Text style={[styles.heroTitle, { color: theme.colors.text }]}>
            Dance to Your Favorite Songs
          </Text>
          <Text style={[styles.heroSubtitle, { color: theme.colors.textDim }]}>
            Pick any song, start dancing, and let the music move you
          </Text>
        </View>

        {/* Input Card - Only show if not completed */}
        {processingStatus !== 'completed' && (
          <View style={[styles.mainCardContainer, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
            <View style={styles.videoSourceSection}>
              <View style={styles.videoSourceHeader}>
                <View style={[styles.videoSourceIcon, { backgroundColor: theme.colors.tint + '20' }]}>
                  <MaterialIcons name="link" size={16} color={theme.colors.tint} />
                </View>
                <Text style={[styles.videoSourceTitle, { color: theme.colors.text }]}>
                  Add Your Song
                </Text>
              </View>
              <Text style={[styles.videoSourceSubtitle, { color: theme.colors.textDim }]}>
                Paste a link or upload your favorite song
              </Text>
              
              {/* Input Row */}
              <View style={styles.inputRow}>
                <View style={styles.urlInputContainer}>
                  <TextField
                    placeholder="YouTube/Spotify/SoundCloud Link"
                    value={songUrl}
                    onChangeText={setSongUrl}
                    containerStyle={styles.urlInputField}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    autoComplete="url"
                    textContentType="URL"
                    editable={processingStatus === 'idle'}
                  />
                </View>
                
                <TouchableOpacity
                  style={[
                    styles.browseFilesButton, 
                    { 
                      backgroundColor: theme.colors.palette.neutral300,
                      opacity: processingStatus === 'idle' ? 1 : 0.5
                    }
                  ]}
                  onPress={handleFilePicker}
                  disabled={processingStatus !== 'idle'}
                >
                  <MaterialIcons name="file-upload" size={14} color="#fff" />
                  <Text style={[styles.browseFilesText, { color: theme.colors.text }]}>
                    Browse
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Selected File Display */}
              {uploadMode === 'file' && selectedFile && (
                <View style={styles.fileStatusContainer}>
                  <View style={styles.fileStatusItem}>
                    <MaterialIcons name="audiotrack" size={16} color={theme.colors.textDim} />
                    <Text style={[styles.fileStatusText, { color: theme.colors.textDim }]}>
                      {selectedFile.fileName || 'Selected file'}
                    </Text>
                  </View>
                </View>
              )}

              {/* Error Message */}
              {errorMessage && processingStatus === 'failed' && (
                <View style={styles.errorContainer}>
                  <MaterialIcons name="error-outline" size={20} color={theme.colors.error || '#ff4444'} />
                  <Text style={[styles.errorText, { color: theme.colors.error || '#ff4444' }]}>
                    {errorMessage}
                  </Text>
                </View>
              )}
            </View>

            {/* Upload Button */}
            <View style={styles.ctaContainer}>
              <Button 
                text={processingStatus === 'uploading' ? "Uploading..." : "Upload Song"}
                onPress={handleUploadSong}
                disabled={processingStatus !== 'idle'}
                style={[styles.ctaButton, { backgroundColor: theme.colors.tint }]}
                textStyle={[styles.ctaButtonText, { color: "white" }]}
                RightAccessory={processingStatus === 'uploading' ? () => (
                  <ActivityIndicator size="small" color="white" style={{ marginLeft: 8 }} />
                ) : () => (
                  <MaterialIcons name="cloud-upload" size={20} color="white" style={{ marginLeft: 8 }} />
                )}
              />
            </View>
          </View>
        )}

        {/* Song Details Card - Show when completed */}
        {processingStatus === 'completed' && songDetails && (
          <View style={[styles.detailsCardContainer, { backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}>
            <View style={styles.detailsHeader}>
              <MaterialIcons name="check-circle" size={32} color={theme.colors.tint} />
              <Text style={[styles.detailsTitle, { color: theme.colors.text }]}>
                Song Ready!
              </Text>
            </View>

            {/* Cover Art */}
            {songDetails.coverArtUrl && (
              <View style={styles.coverArtContainer}>
                <Image
                  source={{ uri: songDetails.coverArtUrl }}
                  style={styles.coverArtImage}
                  resizeMode="cover"
                />
              </View>
            )}

            {/* Audio Player */}
            {songDetails.file_url && (
              <View style={[styles.audioPlayerContainer, { backgroundColor: theme.colors.palette.neutral200 }]}>
                <TouchableOpacity
                  style={[styles.playButton, { backgroundColor: theme.colors.tint }]}
                  onPress={togglePlayPause}
                >
                  <MaterialIcons
                    name={isPlaying ? "pause" : "play-arrow"}
                    size={28}
                    color="white"
                  />
                </TouchableOpacity>
                
                <View style={styles.audioPlayerInfo}>
                  <View style={styles.audioProgressBarContainer}>
                    <View style={[styles.audioProgressBarBackground, { backgroundColor: theme.colors.palette.neutral300 }]}>
                      <View
                        style={[
                          styles.audioProgressBarFill,
                          {
                            width: playbackDuration > 0
                              ? `${(playbackPosition / playbackDuration) * 100}%`
                              : '0%',
                            backgroundColor: theme.colors.tint,
                          },
                        ]}
                      />
                    </View>
                  </View>
                  <View style={styles.timeContainer}>
                    <Text style={[styles.timeText, { color: theme.colors.textDim }]}>
                      {formatTime(playbackPosition)}
                    </Text>
                    <Text style={[styles.timeText, { color: theme.colors.textDim }]}>
                      {formatTime(playbackDuration || songDetails.duration * 1000)}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            <View style={styles.detailsContent}>
              {/* BPM */}
              <View style={styles.detailRow}>
                <View style={[styles.detailIconContainer, { backgroundColor: theme.colors.tint + '20' }]}>
                  <MaterialIcons name="graphic-eq" size={20} color={theme.colors.tint} />
                </View>
                <View style={styles.detailTextContainer}>
                  <Text style={[styles.detailLabel, { color: theme.colors.textDim }]}>BPM</Text>
                  <Text style={[styles.detailValue, { color: theme.colors.text }]}>
                    {songDetails.bpm.toFixed(1)}
                  </Text>
                </View>
              </View>

              {/* Duration */}
              <View style={styles.detailRow}>
                <View style={[styles.detailIconContainer, { backgroundColor: theme.colors.tint + '20' }]}>
                  <MaterialIcons name="timer" size={20} color={theme.colors.tint} />
                </View>
                <View style={styles.detailTextContainer}>
                  <Text style={[styles.detailLabel, { color: theme.colors.textDim }]}>Duration</Text>
                  <Text style={[styles.detailValue, { color: theme.colors.text }]}>
                    {formatDuration(songDetails.duration)}
                  </Text>
                </View>
              </View>

              {/* Metadata if available */}
              {songDetails.metadata && (
                <View style={styles.metadataContainer}>
                  <Text style={[styles.metadataTitle, { color: theme.colors.text }]}>Song Info</Text>
                  <Text style={[styles.metadataText, { color: theme.colors.textDim }]}>
                    {JSON.stringify(songDetails.metadata, null, 2)}
                  </Text>
                </View>
              )}
            </View>

            {/* Action Buttons */}
            <View style={styles.actionButtonsContainer}>
              <Button 
                text={loadingMatches ? "Finding Dances..." : "Find Dance"}
                onPress={handleFindDance}
                disabled={loadingMatches}
                style={[styles.findDanceButton, { backgroundColor: theme.colors.tint }]}
                textStyle={[styles.findDanceButtonText, { color: "white" }]}
                RightAccessory={loadingMatches ? () => (
                  <ActivityIndicator size="small" color="white" style={{ marginLeft: 8 }} />
                ) : () => (
                  <MaterialIcons name="search" size={20} color="white" style={{ marginLeft: 8 }} />
                )}
              />
              <TouchableOpacity
                style={[styles.resetButton, { borderColor: theme.colors.border }]}
                onPress={handleReset}
              >
                <Text style={[styles.resetButtonText, { color: theme.colors.text }]}>
                  Upload Another Song
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Matches Section - Show below song details */}
        {processingStatus === 'completed' && (
          <View style={styles.matchesSection}>
            {loadingMatches && (
              <View style={styles.matchesLoadingContainer}>
                <ActivityIndicator size="large" color={theme.colors.tint} />
                <Text style={[styles.matchesLoadingText, { color: theme.colors.textDim }]}>
                  Finding matching dances...
                </Text>
              </View>
            )}

            {matchesError && !loadingMatches && (
              <View style={styles.matchesErrorContainer}>
                <MaterialIcons name="error-outline" size={24} color={theme.colors.error || '#ff4444'} />
                <Text style={[styles.matchesErrorText, { color: theme.colors.error || '#ff4444' }]}>
                  {matchesError}
                </Text>
              </View>
            )}

            {matches.length === 0 && !loadingMatches && !matchesError && (
              <View style={styles.noMatchesContainer}>
                <MaterialIcons name="music-off" size={48} color={theme.colors.textDim} />
                <Text style={[styles.noMatchesText, { color: theme.colors.text }]}>
                  No dance available on this.
                </Text>
                <Text style={[styles.noMatchesSubtext, { color: theme.colors.textDim }]}>
                  Try uploading a different song or check back later for more dances.
                </Text>
              </View>
            )}

            {matches.length > 0 && !loadingMatches && (
              <>
                <View style={styles.matchesHeader}>
                  <Text style={[styles.matchesTitle, { color: theme.colors.text }]}>
                    Matching Dances
                  </Text>
                  <Text style={[styles.matchesSubtitle, { color: theme.colors.textDim }]}>
                    {matches.length} {matches.length === 1 ? 'dance' : 'dances'} found
                  </Text>
                </View>
                <View style={styles.matchesGrid}>
                  {matches.map((match) => {
                    // Calculate card width for desktop (2 columns) or mobile (full width)
                    const cardWidth = isDesktop 
                      ? { width: (width - 80) / 2 - 8 } // 2 columns with padding and gap
                      : { width: '100%' }
                    
                    return (
                    <TouchableOpacity
                      key={match.id}
                      style={[
                        styles.matchCard, 
                        { backgroundColor: theme.colors.background, borderColor: theme.colors.border },
                        cardWidth
                      ]}
                      onPress={() => handleMatchClick(match.id)}
                    >
                      {/* Thumbnail */}
                      <View style={styles.matchThumbnailContainer}>
                        <Image
                          source={{ uri: match.thumbnailUrl }}
                          style={styles.matchThumbnail}
                          resizeMode="cover"
                        />
                        {/* Match Score Badge */}
                        <View style={[styles.matchScoreBadge, { backgroundColor: theme.colors.tint }]}>
                          <Text style={styles.matchScoreBadgeText}>
                            {Math.round(match.matchScore * 100)}%
                          </Text>
                        </View>
                      </View>

                      {/* Match Info */}
                      <View style={styles.matchInfo}>
                        <Text style={[styles.matchTitle, { color: theme.colors.text }]} numberOfLines={2}>
                          {match.title}
                        </Text>
                        {match.description && (
                          <Text style={[styles.matchDescription, { color: theme.colors.textDim }]} numberOfLines={2}>
                            {match.description}
                          </Text>
                        )}
                        
                        {/* Match Details Row */}
                        <View style={styles.matchDetailsRow}>
                          {/* Difficulty Badge */}
                          <View style={[
                            styles.difficultyBadge,
                            {
                              backgroundColor: 
                                match.difficulty === 'beginner' ? theme.colors.tint + '20' :
                                match.difficulty === 'intermediate' ? '#ffa50020' :
                                '#ff444420',
                            }
                          ]}>
                            <Text style={[
                              styles.difficultyBadgeText,
                              {
                                color:
                                  match.difficulty === 'beginner' ? theme.colors.tint :
                                  match.difficulty === 'intermediate' ? '#ffa500' :
                                  '#ff4444',
                              }
                            ]}>
                              {match.difficulty.charAt(0).toUpperCase() + match.difficulty.slice(1)}
                            </Text>
                          </View>

                          {/* Style Tag */}
                          <View style={[styles.styleTag, { backgroundColor: theme.colors.palette.neutral200 }]}>
                            <Text style={[styles.styleTagText, { color: theme.colors.textDim }]}>
                              {match.style}
                            </Text>
                          </View>
                        </View>

                        {/* BPM and Duration */}
                        <View style={styles.matchMetaRow}>
                          <View style={styles.matchMetaItem}>
                            <MaterialIcons name="graphic-eq" size={14} color={theme.colors.textDim} />
                            <Text style={[styles.matchMetaText, { color: theme.colors.textDim }]}>
                              {match.bpm} BPM
                            </Text>
                            {match.bpmDifference > 0 && (
                              <Text style={[styles.bpmDifferenceText, { color: theme.colors.textDim }]}>
                                ({match.bpmDifference > 0 ? '+' : ''}{match.bpmDifference.toFixed(1)})
                              </Text>
                            )}
                          </View>
                          <View style={styles.matchMetaItem}>
                            <MaterialIcons name="timer" size={14} color={theme.colors.textDim} />
                            <Text style={[styles.matchMetaText, { color: theme.colors.textDim }]}>
                              {formatDuration(match.duration)}
                            </Text>
                          </View>
                          <View style={styles.matchMetaItem}>
                            <MaterialIcons name="list" size={14} color={theme.colors.textDim} />
                            <Text style={[styles.matchMetaText, { color: theme.colors.textDim }]}>
                              {match.totalSteps} steps
                            </Text>
                          </View>
                        </View>
                      </View>
                    </TouchableOpacity>
                    )
                  })}
                </View>
              </>
            )}
          </View>
        )}

        {/* Session Loading Modal */}
        <Modal
          visible={sessionModalVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={handleCloseSessionModal}
        >
          <View style={styles.sessionModalOverlay}>
            <View style={[styles.sessionModalContent, { backgroundColor: theme.colors.background }]}>
              <ActivityIndicator size="large" color={theme.colors.tint} />
              <Text style={[styles.sessionModalTitle, { color: theme.colors.text }]}>
                Loading Session Data...
              </Text>
              <Text style={[styles.sessionModalSubtitle, { color: theme.colors.textDim }]}>
                Preparing the dance experience
              </Text>
            </View>
          </View>
        </Modal>

        {/* Features Section - Only show if not completed */}
        {processingStatus !== 'completed' && (
          <View style={styles.featuresSection}>
            <View style={[styles.featureCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
              <MaterialIcons name="queue-music" size={24} color={theme.colors.tint} />
              <Text style={[styles.featureTitle, { color: theme.colors.text }]}>Any Song</Text>
              <Text style={[styles.featureDesc, { color: theme.colors.textDim }]}>
                YouTube, Spotify, SoundCloud, or your own files
              </Text>
            </View>
            <View style={[styles.featureCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
              <MaterialIcons name="speed" size={24} color={theme.colors.tint} />
              <Text style={[styles.featureTitle, { color: theme.colors.text }]}>Your Pace</Text>
              <Text style={[styles.featureDesc, { color: theme.colors.textDim }]}>
                Dance freely without step-by-step guidance
              </Text>
            </View>
            <View style={[styles.featureCard, { backgroundColor: theme.colors.palette.neutral200 }]}>
              <MaterialIcons name="favorite" size={24} color={theme.colors.tint} />
              <Text style={[styles.featureTitle, { color: theme.colors.text }]}>Have Fun</Text>
              <Text style={[styles.featureDesc, { color: theme.colors.textDim }]}>
                Just enjoy the music and move
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 100,
    maxWidth: 600,
    alignSelf: 'center',
    width: '100%',
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: 32,
  },
  heroIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
  },
  mainCardContainer: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    marginBottom: 32,
  },
  videoSourceSection: {
    marginBottom: 20,
  },
  videoSourceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  videoSourceIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  videoSourceTitle: {
    fontWeight: '600',
    fontSize: 17,
  },
  videoSourceSubtitle: {
    fontSize: 14,
    marginBottom: 16,
    marginLeft: 38,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-end',
  },
  urlInputContainer: {
    flex: 1,
  },
  urlInputField: {
    marginBottom: 0,
  },
  browseFilesButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },
  browseFilesText: {
    fontWeight: '600',
    fontSize: 14,
  },
  fileStatusContainer: {
    marginTop: 12,
  },
  fileStatusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fileStatusText: {
    fontSize: 14,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 68, 68, 0.1)',
  },
  errorText: {
    fontSize: 14,
    flex: 1,
  },
  ctaContainer: {
    alignItems: 'center',
  },
  ctaButton: {
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 12,
    alignItems: 'center',
    flexDirection: 'row',
  },
  ctaButtonText: {
    fontWeight: 'bold',
    fontSize: 17,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    minWidth: 280,
    maxWidth: 320,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  pollingIndicator: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  pollingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    opacity: 0.5,
  },
  // Details Card Styles
  detailsCardContainer: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    marginBottom: 32,
  },
  detailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    gap: 12,
  },
  detailsTitle: {
    fontSize: 22,
    fontWeight: 'bold',
  },
  coverArtContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  coverArtImage: {
    width: 200,
    height: 200,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  audioPlayerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    gap: 12,
  },
  playButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioPlayerInfo: {
    flex: 1,
    gap: 8,
  },
  audioProgressBarContainer: {
    width: '100%',
  },
  audioProgressBarBackground: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  audioProgressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  timeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontSize: 12,
    fontWeight: '500',
  },
  detailsContent: {
    gap: 16,
    marginBottom: 24,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  detailIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTextContainer: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 14,
    marginBottom: 4,
  },
  detailValue: {
    fontSize: 20,
    fontWeight: '600',
  },
  metadataContainer: {
    marginTop: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  metadataTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  metadataText: {
    fontSize: 12,
    fontFamily: 'monospace',
  },
  actionButtonsContainer: {
    gap: 12,
  },
  findDanceButton: {
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 12,
    alignItems: 'center',
    flexDirection: 'row',
  },
  findDanceButtonText: {
    fontWeight: 'bold',
    fontSize: 17,
  },
  resetButton: {
    paddingVertical: 12,
    paddingHorizontal: 40,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
  },
  resetButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  featuresSection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
  },
  featureCard: {
    flex: 1,
    minWidth: 150,
    maxWidth: 200,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    gap: 8,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  featureDesc: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
  },
  // Matches Section Styles
  matchesSection: {
    marginTop: 32,
    width: '100%',
  },
  matchesLoadingContainer: {
    alignItems: 'center',
    padding: 40,
    gap: 16,
  },
  matchesLoadingText: {
    fontSize: 16,
  },
  matchesErrorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 20,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 68, 68, 0.1)',
  },
  matchesErrorText: {
    fontSize: 14,
    flex: 1,
  },
  noMatchesContainer: {
    alignItems: 'center',
    padding: 40,
    gap: 12,
  },
  noMatchesText: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  noMatchesSubtext: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 20,
  },
  matchesHeader: {
    marginBottom: 20,
  },
  matchesTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  matchesSubtitle: {
    fontSize: 14,
  },
  matchesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    justifyContent: 'flex-start',
  },
  matchCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  matchThumbnailContainer: {
    position: 'relative',
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  matchThumbnail: {
    width: '100%',
    height: '100%',
  },
  matchScoreBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  matchScoreBadgeText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  matchInfo: {
    padding: 16,
    gap: 8,
  },
  matchTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  matchDescription: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  matchDetailsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  difficultyBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  styleTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  styleTagText: {
    fontSize: 11,
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  matchMetaRow: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  matchMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  matchMetaText: {
    fontSize: 12,
  },
  bpmDifferenceText: {
    fontSize: 11,
    fontStyle: 'italic',
  },
  // Session Modal Styles
  sessionModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sessionModalContent: {
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    minWidth: 320,
    maxWidth: 400,
    gap: 16,
  },
  sessionModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  sessionModalSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  closeModalButton: {
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 12,
    marginTop: 8,
  },
  closeModalButtonText: {
    fontWeight: '600',
    fontSize: 16,
  },
})
