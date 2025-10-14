import React, { useState, useEffect } from 'react'
import { View, StyleSheet, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Platform, Linking } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppTheme } from '@/theme/context'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { AppStackParamList } from '@/navigators/AppNavigator'
import { TextField } from '@/components/TextField'
import { Text } from '@/components/Text'
import { Switch } from '@/components/Toggle/Switch'
import { Button } from '@/components/Button'
import { updateSession } from '@/infra/api/endpoints/session.api'
import { getUserSessions } from '@/infra/api/endpoints/feed.api'
import { getToken } from '@/infra/storage/tokenStorage'

type EditPostScreenProps = NativeStackScreenProps<AppStackParamList, 'EditPost'>

export const EditPostScreen: React.FC<EditPostScreenProps> = ({ navigation, route }) => {
  const { theme } = useAppTheme()
  const insets = useSafeAreaInsets()
  const { sessionData } = route.params

  // Fetch complete session details on mount
  useEffect(() => {
    const fetchSessionDetails = async () => {
      try {
        setIsLoadingSession(true)
        setLoadError(null)
        
        const token = await getToken()
        if (!token) {
          throw new Error('Please login again')
        }
        
        const sessionId = sessionData._id || sessionData.id || sessionData.sessionId
        if (!sessionId) {
          throw new Error('Session ID not found')
        }
        
        console.log('📥 Fetching user sessions to find session:', sessionId)
        const sessionsResponse = await getUserSessions(token)
        
        // Find the specific session from the list
        const allSessions = sessionsResponse.data || []
        const completeSession = allSessions.find((s: any) => s._id === sessionId || s.id === sessionId)
        
        if (!completeSession) {
          throw new Error('Session not found in your sessions list')
        }
        
        console.log('✅ Complete session data found:', completeSession)
        console.log('highlightText:', completeSession.highlightText)
        console.log('location:', completeSession.location)
        console.log('tags:', completeSession.tags)
        console.log('isPublic:', completeSession.isPublic)
        console.log('sharedToFeed:', completeSession.sharedToFeed)
        
        // Update form fields with complete data
        if (completeSession.highlightText) {
          setHighlightText(completeSession.highlightText)
        }
        if (completeSession.location) {
          setLocation(completeSession.location)
        }
        if (completeSession.tags && completeSession.tags.length > 0) {
          setTags(completeSession.tags)
        }
        if (completeSession.isPublic !== undefined) {
          setIsPublic(completeSession.isPublic)
        }
        if (completeSession.sharedToFeed !== undefined) {
          setSharedToFeed(completeSession.sharedToFeed)
        }
        
        setIsLoadingSession(false)
      } catch (error: any) {
        console.error('❌ Failed to fetch session details:', error)
        setLoadError(error?.message || 'Failed to load session details')
        setIsLoadingSession(false)
      }
    }
    
    fetchSessionDetails()
  }, [sessionData])

  // Extract fields from various possible locations in the data structure
  const extractField = (fieldName: string, defaultValue: any = '') => {
    const value = sessionData[fieldName] || 
                  sessionData.metadata?.[fieldName] || 
                  defaultValue
    console.log(`Extracting ${fieldName}:`, value)
    return value
  }

  // Form State - Pre-filled with existing data
  // Note: 'style' field is read-only for completed sessions (cannot be edited)
  const [highlightText, setHighlightText] = useState(() => {
    const value = extractField('highlightText') || 
                  extractField('caption') || 
                  extractField('description') ||
                  ''
    console.log('Initial highlightText value:', value)
    return value
  })
  
  const [isPublic, setIsPublic] = useState(() => {
    const value = sessionData.isPublic ?? sessionData.metadata?.isPublic ?? true
    console.log('Initial isPublic value:', value)
    return value
  })
  
  const [sharedToFeed, setSharedToFeed] = useState(() => {
    const value = sessionData.sharedToFeed ?? sessionData.metadata?.sharedToFeed ?? true
    console.log('Initial sharedToFeed value:', value)
    return value
  })
  
  const [location, setLocation] = useState(() => {
    const value = extractField('location') || ''
    console.log('Initial location value:', value)
    return value
  })
  
  const [tagInput, setTagInput] = useState('')
  
  const [tags, setTags] = useState<string[]>(() => {
    const value = sessionData.tags || 
                  sessionData.metadata?.tags || 
                  []
    console.log('Initial tags value:', value)
    return value
  })

  // Submit State
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [submitError, setSubmitError] = useState<string | null>(null)
  
  // Loading State for fetching session details
  const [isLoadingSession, setIsLoadingSession] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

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
    // No validation needed - all fields are optional
    return true
  }

  const handleSaveChanges = async () => {
    if (!validateForm()) return

    setIsSubmitting(true)
    setSubmitStatus('saving')
    setSubmitError(null)

    try {
      const token = await getToken()
      if (!token) {
        throw new Error('Please login again')
      }

      // Prepare update data with only the fields that can be edited on completed sessions
      // Allowed fields: highlightText, tags, location, isPublic, sharedToFeed, remixable
      // NOT allowed: style, sessionType, promptUsed, inspirationSessionId
      const updateData: any = {
        isPublic,
        sharedToFeed,
      }

      // Only include fields if they have meaningful values (not empty strings/arrays)
      if (highlightText.trim()) {
        updateData.highlightText = highlightText.trim()
      }
      
      if (location.trim()) {
        updateData.location = location.trim()
      }
      
      if (tags.length > 0) {
        updateData.tags = tags
      }

      console.log('Updating session with data:', updateData)
      
      // Get session ID from the activity data
      const sessionId = sessionData._id || sessionData.id || sessionData.sessionId
      if (!sessionId) {
        throw new Error('Session ID not found')
      }

      await updateSession(token, sessionId, updateData)

      setSubmitStatus('saved')

      // Navigate back to Activities tab on success
      setTimeout(() => {
        navigation.goBack()
        Alert.alert('Success', 'Post updated successfully!')
      }, 500)

    } catch (error: any) {
      console.error('Update error:', error)
      setSubmitStatus('error')
      setSubmitError(error?.message || 'Failed to update post')
      
      Alert.alert(
        'Update Failed', 
        error?.message || 'Failed to update post. Please try again.',
        [
          {
            text: 'Retry',
            onPress: () => {
              setSubmitStatus('idle')
              setSubmitError(null)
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
      case 'saving':
        return 'Saving changes...'
      case 'saved':
        return 'Changes saved successfully!'
      case 'error':
        return submitError || 'Update failed'
      default:
        return 'Ready to save'
    }
  }

  const getSubmitStatusColor = () => {
    switch (submitStatus) {
      case 'saved':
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
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>Edit Post</Text>
        <TouchableOpacity 
          style={styles.submitButton} 
          onPress={handleSaveChanges}
          disabled={isSubmitting || isLoadingSession}
        >
          <Text style={[
            styles.submitButtonText, 
            { 
              color: (isSubmitting || isLoadingSession) ? theme.colors.textDim : theme.colors.tint 
            }
          ]}>
            {isSubmitting ? 'Saving...' : isLoadingSession ? 'Loading...' : 'Save'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Submit Status Section */}
      {isSubmitting && (
        <View style={[styles.statusSection, { 
          backgroundColor: theme.colors.palette.neutral200,
          borderBottomColor: theme.colors.separator 
        }]}>
          <View style={styles.statusInfo}>
            <Text style={[styles.statusText, { color: getSubmitStatusColor() }]}>
              {getSubmitStatusText()}
            </Text>
            
            {submitStatus === 'error' ? (
              <MaterialIcons name="error" size={24} color={theme.colors.error} />
            ) : submitStatus === 'saved' ? (
              <MaterialIcons name="check-circle" size={24} color={theme.colors.tint} />
            ) : (
              <ActivityIndicator size="small" color={theme.colors.tint} />
            )}
          </View>
        </View>
      )}

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Loading State */}
        {isLoadingSession && (
          <View style={[styles.loadingContainer, { backgroundColor: theme.colors.palette.neutral200 }]}>
            <ActivityIndicator size="large" color={theme.colors.tint} />
            <Text style={[styles.loadingText, { color: theme.colors.text }]}>
              Loading post details...
            </Text>
          </View>
        )}
        
        {/* Error State */}
        {loadError && (
          <View style={[styles.errorContainer, { 
            backgroundColor: theme.colors.errorBackground || theme.colors.palette.angry100,
            borderColor: theme.colors.error 
          }]}>
            <MaterialIcons name="error" size={24} color={theme.colors.error} />
            <Text style={[styles.errorText, { color: theme.colors.error }]}>
              {loadError}
            </Text>
          </View>
        )}
        
        {/* Form Content - Only show when loaded */}
        {!isLoadingSession && !loadError && (
          <>
        {/* Note about video and style */}
        <View style={[styles.infoBox, { 
          backgroundColor: theme.colors.palette.neutral200,
          borderColor: theme.colors.separator 
        }]}>
          <MaterialIcons name="info" size={20} color={theme.colors.tint} />
          <Text style={[styles.infoText, { color: theme.colors.textDim }]}>
            You can edit the caption, visibility, location, and tags. The video and style cannot be changed.
          </Text>
        </View>

        {/* Display Style (Read-only) */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Style</Text>
          <View style={[styles.readOnlyField, { 
            backgroundColor: theme.colors.palette.neutral200,
            borderColor: theme.colors.separator 
          }]}>
            <MaterialIcons name="style" size={20} color={theme.colors.textDim} />
            <Text style={[styles.readOnlyText, { color: theme.colors.text }]}>
              {sessionData.style || sessionData.metadata?.style || 'Not specified'}
            </Text>
          </View>
        </View>

        {/* Basic Information */}
        <View style={styles.section}>
          <TextField
            label="Caption"
            placeholder="Write a caption for your dance..."
            value={highlightText}
            onChangeText={setHighlightText}
            containerStyle={styles.input}
            multiline
            numberOfLines={3}
          />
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
        </View>

        {/* Additional Details */}
        <View style={styles.section}>
          <TextField
            label="Location"
            placeholder="e.g. Los Angeles, Dance Studio"
            value={location}
            onChangeText={setLocation}
            containerStyle={styles.input}
          />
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
          </>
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
  submitButton: {
    padding: 8,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  statusSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  statusInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusText: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 24,
    gap: 12,
  },
  infoText: {
    fontSize: 14,
    flex: 1,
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
  readOnlyField: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
  },
  readOnlyText: {
    fontSize: 16,
    fontWeight: '500',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    borderRadius: 12,
    marginBottom: 24,
  },
  loadingText: {
    fontSize: 16,
    marginTop: 16,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 24,
    gap: 12,
  },
  errorText: {
    fontSize: 14,
    flex: 1,
  },
})

