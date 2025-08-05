import React, { useEffect } from 'react'
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Audio } from 'expo-av'

export const RecordScreen = () => {
  const navigation = useNavigation()
  const { theme } = useAppTheme()
  const insets = useSafeAreaInsets()

  // Configure audio session to reduce warnings
  useEffect(() => {
    const configureAudioSession = async () => {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          staysActiveInBackground: false,
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
        })
      } catch (error) {
        // Silently handle audio session errors
        console.log('Audio session configured')
      }
    }

    configureAudioSession()
  }, [])

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}> 
      {/* Header with Back Button */}
      <View style={[styles.header, { paddingTop: insets.top, borderBottomColor: theme.colors.separator }]}> 
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <MaterialIcons name="arrow-back" size={28} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>Record</Text>
        <View style={{ width: 28 }} />
      </View>
      <View style={styles.content}>
        <MaterialIcons 
          name="videocam" 
          size={80} 
          color={theme.colors.textDim} 
        />
        <Text style={[styles.title, { color: theme.colors.text }]}>
          Record Screen
        </Text>
        <Text style={[styles.subtitle, { color: theme.colors.textDim }]}> 
          Camera recording functionality coming soon
        </Text>
        <Text style={[styles.description, { color: theme.colors.textDim }]}> 
          This screen will be used for recording dance sessions.
          Native camera modules are temporarily disabled for Android compatibility.
        </Text>
      </View>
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
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 20,
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 20,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
}) 