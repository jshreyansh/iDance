import React, { useState } from 'react'
import { View, StyleSheet, TouchableOpacity, ScrollView, Alert } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppTheme } from '@/theme/context'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { AppStackParamList } from '@/navigators/AppNavigator'
import { TextField } from '@/components/TextField'
import { Text } from '@/components/Text'
import { Switch } from '@/components/Toggle/Switch'
import { Button } from '@/components/Button'
import { startSession } from '@/infra/api/endpoints/session.api'
import { getToken } from '@/infra/storage/tokenStorage'

type NewPostScreenProps = NativeStackScreenProps<AppStackParamList, 'NewPost'>

export const NewPostScreen: React.FC<NewPostScreenProps> = ({ navigation }) => {
  const { theme } = useAppTheme()
  const insets = useSafeAreaInsets()
  const spacing = theme.spacing

  // State for fields
  const [style, setStyle] = useState('')
  const [highlightText, setHighlightText] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [sharedToFeed, setSharedToFeed] = useState(true)
  const [location, setLocation] = useState('')
  const [tagInput, setTagInput] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [loading, setLoading] = useState(false)

  // Compose session data object
  const sessionData = {
    style,
    sessionType: 'solo',
    isPublic,
    sharedToFeed,
    remixable: true,
    promptUsed: 'Freestyle challenge',
    inspirationSessionId: null,
    location,
    highlightText,
    tags,
  }

  // Tag add handler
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

  const handleNext = async () => {
    if (!style.trim()) {
      Alert.alert('Error', 'Please enter a style name')
      return
    }

    setLoading(true)
    try {
      const token = await getToken()
      if (!token) {
        Alert.alert('Error', 'Please login again')
        return
      }

      console.log('Calling startSession with data:', sessionData)
      const response = await startSession(token, sessionData)
      console.log('Session started response:', response)
      
      if (!response || !response.sessionId) {
        Alert.alert('Error', 'Invalid response from server. Please check if backend is running.')
        return
      }
      
      // Navigate to video upload screen with sessionId and session data
      navigation.navigate('VideoUpload', { 
        sessionId: response.sessionId,
        sessionData: sessionData
      })
      
    } catch (error: any) {
      console.error('Start session error:', error)
      Alert.alert('Error', error?.response?.data?.message || 'Failed to start session')
    } finally {
      setLoading(false)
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
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>New Post</Text>
        <TouchableOpacity 
          style={styles.nextButton} 
          onPress={handleNext}
          disabled={loading}
        >
          <Text style={[
            styles.nextButtonText, 
            { 
              color: loading ? theme.colors.textDim : theme.colors.tint 
            }
          ]}>
            {loading ? 'Creating...' : 'Next'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Style Name */}
        
        <TextField
          label="Style Name"
          placeholder="e.g. Hiphop"
          value={style}
          onChangeText={setStyle}
          containerStyle={styles.input}
        />

        {/* Caption */}
       
        <TextField
          label="Caption"
          placeholder="Write a caption..."
          value={highlightText}
          onChangeText={setHighlightText}
          containerStyle={styles.input}
          multiline
        />

        {/* Toggles Row */}
        <View style={styles.togglesRow}>
          {/* Visibility Toggle */}
          <View style={styles.toggleCol}>
            <Text preset="subheading" style={[styles.sectionHeading, { color: theme.colors.text }]}>Visibility</Text>
            <View style={styles.toggleRow}>
              <Text style={[styles.toggleLabel, { color: theme.colors.text }]}>Public</Text>
              <Switch value={isPublic} onValueChange={setIsPublic} />
              <Text style={[styles.toggleLabel, { color: theme.colors.text }]}>Private</Text>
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
          placeholder="e.g. Los Angeles"
          value={location}
          onChangeText={setLocation}
          containerStyle={styles.input}
        />

        {/* Tags */}
        <View style={styles.tagInputRow}>
          <TextField
            label="Add Tag"
            placeholder="e.g. groove"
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
  nextButton: {
    padding: 8,
  },
  nextButtonText: {
    fontSize: 16,
    fontWeight: '600',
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
    marginTop: 16,
    marginBottom: 4,
  },
  input: {
    marginBottom: 8,
    marginTop: 16,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  toggleLabel: {
    fontSize: 14,
    marginHorizontal: 8,
  },
  tagInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    marginTop: 16,
  },
  addTagButton: {
    marginLeft: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginRight: 8,
    marginBottom: 4,
  },
  tagText: {
    fontSize: 14,
    marginRight: 4,
  },
  togglesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    marginTop: 16,
    gap: 16,
  },
  toggleCol: {
    flex: 1,
    minWidth: 0,
  },
}) 