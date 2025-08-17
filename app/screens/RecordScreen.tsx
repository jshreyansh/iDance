import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, Alert, Platform, ToastAndroid } from 'react-native'
import { useNavigation, useFocusEffect } from '@react-navigation/native'
import { useAppTheme } from '@/theme/context'
import { MaterialIcons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Audio } from 'expo-av'
import { AICoachInviteModal } from '@/components/AICoachInviteModal'

export const RecordScreen = () => {
  const navigation = useNavigation()
  const { theme } = useAppTheme()
  const insets = useSafeAreaInsets()
  const [showInviteModal, setShowInviteModal] = useState(true)

  // Toast helper function
  const showToast = (message: string) => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.SHORT)
    } else {
      Alert.alert('Info', message)
    }
  }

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

  // Show modal every time the screen comes into focus
  useFocusEffect(
    useCallback(() => {
      setShowInviteModal(true)
    }, [])
  )

  const handleRequestAccess = () => {
    // Close the modal first
    setShowInviteModal(false)
    
    // Show toast message
    showToast("Request sent! We will notify you on email for the access to AI Coach")
    
    // Navigate to home screen with a small delay to ensure toast is visible
    setTimeout(() => {
      try {
        // Navigate to the home tab (FeedScreen)
        (navigation as any).navigate('Home')
      } catch (navError) {
        // Fallback: try to go back to the main navigator
        navigation.goBack()
      }
    }, 500)
  }

  const handleCloseModal = () => {
    setShowInviteModal(false)
    // Navigate back to prevent users from staying on the blocked screen
    navigation.goBack()
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}> 
      {/* AI Coach Invite Modal */}
      <AICoachInviteModal
        visible={showInviteModal}
        onClose={handleCloseModal}
        onRequestAccess={handleRequestAccess}
      />
      
      {/* Blocked Content - This will be hidden behind the modal */}
      <View style={[styles.header, { paddingTop: insets.top, borderBottomColor: theme.colors.separator }]}> 
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <MaterialIcons name="arrow-back" size={28} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>AI Coach</Text>
        <View style={{ width: 28 }} />
      </View>
      <View style={styles.content}>
        <MaterialIcons 
          name="psychology" 
          size={80} 
          color={theme.colors.textDim} 
        />
        <Text style={[styles.title, { color: theme.colors.text }]}>
          AI Coach
        </Text>
        <Text style={[styles.subtitle, { color: theme.colors.textDim }]}> 
          Invite Only Feature
        </Text>
        <Text style={[styles.description, { color: theme.colors.textDim }]}> 
          This feature is currently in beta and available by invitation only.
          Request early access to be among the first to experience AI-powered movement coaching.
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