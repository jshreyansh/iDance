import React, { useState, useEffect } from 'react'
import { View, StyleSheet, Text, TouchableOpacity, ScrollView, TextInput, Alert, ActivityIndicator, ToastAndroid, Platform } from 'react-native'
import { Screen } from '@/components/Screen'
import { useAppTheme } from '@/theme/context'
import { Icon } from '@/components/Icon'
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native'
import { Button } from '@/components/Button'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api } from '@/infra/api/api'
import * as tokenStorage from '@/infra/storage/tokenStorage'

type AddChallengeDetailsRouteProp = RouteProp<{
  AddChallengeDetails: { challengeData?: any; analysisResult?: any }
}, 'AddChallengeDetails'>

export const AddChallengeDetailsScreen: React.FC = () => {
  const { theme } = useAppTheme()
  const navigation = useNavigation()
  const route = useRoute<AddChallengeDetailsRouteProp>()
  const insets = useSafeAreaInsets()

  // Simple toast function
  const showToast = (message: string) => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.SHORT)
    } else {
      Alert.alert('Success', message)
    }
  }

  // Get data from route params
  const { challengeData, analysisResult } = route.params || {}

  // Form state with prefilled values
  const [caption, setCaption] = useState('')
  const [location, setLocation] = useState('')
  const [tags, setTags] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [sharedToFeed, setSharedToFeed] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Prefill form fields when component mounts
  useEffect(() => {
    console.log('🔍 AddChallengeDetails - Received data:', {
      challengeData,
      analysisResult,
      score: analysisResult?.score,
      breakdown: analysisResult?.breakdown
    })
    
    if (analysisResult) {
      // Prefill caption with a default message based on score
      const score = analysisResult.score || 0
      let defaultCaption = ''
      
      if (score >= 90) {
        defaultCaption = 'Amazing performance! Nailed this challenge! 💃'
      } else if (score >= 80) {
        defaultCaption = 'Great moves! Really enjoyed this challenge! 🎵'
      } else if (score >= 70) {
        defaultCaption = 'Good effort! Had fun with this dance challenge! ✨'
      } else {
        defaultCaption = 'Tried my best! Learning and improving! 📈'
      }
      
      setCaption(defaultCaption)
      
      // Prefill tags based on challenge
      if (challengeData?.title) {
        const challengeTags = challengeData.title.toLowerCase().includes('salsa') ? 'salsa, dance, challenge' :
                            challengeData.title.toLowerCase().includes('hip hop') ? 'hip hop, dance, challenge' :
                            challengeData.title.toLowerCase().includes('ballet') ? 'ballet, dance, challenge' :
                            'dance, challenge, freestyle'
        setTags(challengeTags)
      }
    }
  }, [analysisResult, challengeData])

  const handleDone = async () => {
    if (isSubmitting) return
    
    try {
      setIsSubmitting(true)
      
      // Get authentication token
      const token = await tokenStorage.getToken()
      if (!token) {
        Alert.alert('Error', 'Authentication required')
        return
      }
      
      // Get submission ID from analysis result
      const submissionId = analysisResult?.submission_id || analysisResult?.submissionId
      if (!submissionId) {
        Alert.alert('Error', 'Submission ID not found')
        return
      }
      
      // Prepare metadata payload
      const metadata = {
        caption: caption.trim(),
        tags: tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0),
        location: location.trim(),
        isPublic,
        sharedToFeed,
        highlightText: caption.trim() // Use caption as highlight text
      }
      
      console.log('📤 Submitting metadata:', {
        submissionId,
        metadata
      })
      
      // Call the PUT API to update submission metadata
      const response = await api.put(`/api/submissions/${submissionId}/metadata`, metadata, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      
            // Show success toast and navigate to home
      showToast('Info Added Successfully')
      
      // Navigate to home screen with a small delay
      setTimeout(() => {
        try {
          // Try multiple navigation approaches
          try {
            (navigation as any).navigate('Welcome')
          } catch (navError) {
            // Alternative: try to go back to root
            (navigation as any).reset({
              index: 0,
              routes: [{ name: 'Welcome' }],
            })
          }
        } catch (navigationError) {
          // Fallback: reload the app
          if (typeof window !== 'undefined') {
            window.location.reload()
          }
        }
      }, 500)
      
    } catch (error: any) {
      console.error('❌ Error updating metadata:', error)
      console.error('❌ Error details:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data
      })
      
      Alert.alert(
        'Error',
        error.response?.data?.message || error.message || 'Failed to save challenge details'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Screen preset="scroll" safeAreaEdges={["top"]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon icon="back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
          Add Challenge Details
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {/* Challenge Info */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Challenge: {challengeData?.title || 'Unknown Challenge'}
          </Text>
          <Text style={[styles.sectionSubtitle, { color: theme.colors.textDim }]}>
            Your Score: {analysisResult?.score || 0}/100
          </Text>
        </View>

        {/* Caption Input */}
        <View style={styles.section}>
          <Text style={[styles.inputLabel, { color: theme.colors.text }]}>
            Caption
          </Text>
          <TextInput
            style={[styles.textInput, { 
              backgroundColor: theme.colors.palette.neutral200,
              color: theme.colors.text,
              borderColor: theme.colors.palette.neutral300
            }]}
            value={caption}
            onChangeText={setCaption}
            placeholder="Write a caption for your dance..."
            placeholderTextColor={theme.colors.textDim}
            multiline
            numberOfLines={3}
          />
        </View>

        {/* Location Input */}
        <View style={styles.section}>
          <Text style={[styles.inputLabel, { color: theme.colors.text }]}>
            Location
          </Text>
          <TextInput
            style={[styles.textInput, { 
              backgroundColor: theme.colors.palette.neutral200,
              color: theme.colors.text,
              borderColor: theme.colors.palette.neutral300
            }]}
            value={location}
            onChangeText={setLocation}
            placeholder="Where did you dance?"
            placeholderTextColor={theme.colors.textDim}
          />
        </View>

        {/* Tags Input */}
        <View style={styles.section}>
          <Text style={[styles.inputLabel, { color: theme.colors.text }]}>
            Tags
          </Text>
          <TextInput
            style={[styles.textInput, { 
              backgroundColor: theme.colors.palette.neutral200,
              color: theme.colors.text,
              borderColor: theme.colors.palette.neutral300
            }]}
            value={tags}
            onChangeText={setTags}
            placeholder="dance, challenge, freestyle (comma separated)"
            placeholderTextColor={theme.colors.textDim}
          />
        </View>

        {/* Privacy Settings */}
        <View style={styles.section}>
          <Text style={[styles.inputLabel, { color: theme.colors.text }]}>
            Privacy Settings
          </Text>
          
          <TouchableOpacity 
            style={[styles.settingRow, { backgroundColor: theme.colors.palette.neutral200 }]}
            onPress={() => setIsPublic(!isPublic)}
          >
            <View style={styles.settingInfo}>
              <Text style={[styles.settingTitle, { color: theme.colors.text }]}>
                Make Public
              </Text>
              <Text style={[styles.settingDescription, { color: theme.colors.textDim }]}>
                Allow others to see your submission
              </Text>
            </View>
            <View style={[styles.checkbox, { 
              backgroundColor: isPublic ? theme.colors.tint : theme.colors.palette.neutral300 
            }]}>
              {isPublic && <Icon icon="check" size={16} color="#fff" />}
            </View>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.settingRow, { backgroundColor: theme.colors.palette.neutral200 }]}
            onPress={() => setSharedToFeed(!sharedToFeed)}
          >
            <View style={styles.settingInfo}>
              <Text style={[styles.settingTitle, { color: theme.colors.text }]}>
                Share to Feed
              </Text>
              <Text style={[styles.settingDescription, { color: theme.colors.textDim }]}>
                Post to the community feed
              </Text>
            </View>
            <View style={[styles.checkbox, { 
              backgroundColor: sharedToFeed ? theme.colors.tint : theme.colors.palette.neutral300 
            }]}>
              {sharedToFeed && <Icon icon="check" size={16} color="#fff" />}
            </View>
          </TouchableOpacity>
        </View>

        {/* Spacer for sticky button */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Sticky Done Button */}
      <View style={[styles.stickyButton, { paddingBottom: insets.bottom + 20 }]}>
        <Button
          text={isSubmitting ? "Saving..." : "Done"}
          onPress={handleDone}
          disabled={isSubmitting}
          style={[styles.doneButton, { 
            backgroundColor: isSubmitting ? theme.colors.palette.neutral300 : theme.colors.tint 
          }]}
        />
        {isSubmitting && (
          <ActivityIndicator 
            size="small" 
            color={theme.colors.text} 
            style={styles.loadingIndicator}
          />
        )}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
  },
  headerSpacer: {
    width: 40,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  textInput: {
    padding: 16,
    borderRadius: 12,
    fontSize: 16,
    borderWidth: 1,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  settingInfo: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 14,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickyButton: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.1)',
  },
  doneButton: {
    paddingVertical: 16,
  },
  loadingIndicator: {
    marginTop: 8,
  },
}) 