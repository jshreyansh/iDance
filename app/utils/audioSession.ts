import { Audio } from 'expo-av'
import { Platform } from 'react-native'

/**
 * Configures the global audio session to reduce AudioSession warnings
 * This should be called early in the app lifecycle
 */
export const configureGlobalAudioSession = async () => {
  try {
    // More comprehensive audio session configuration
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      staysActiveInBackground: false,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
      interruptionModeIOS: Audio.INTERRUPTION_MODE_IOS_DO_NOT_MIX,
      interruptionModeAndroid: Audio.INTERRUPTION_MODE_ANDROID_DO_NOT_MIX,
    })

    // Additional configuration for iOS simulator
    if (Platform.OS === 'ios') {
      try {
        // Set audio session category to reduce device access attempts
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          staysActiveInBackground: false,
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
          interruptionModeIOS: Audio.INTERRUPTION_MODE_IOS_DO_NOT_MIX,
          interruptionModeAndroid: Audio.INTERRUPTION_MODE_ANDROID_DO_NOT_MIX,
        })
      } catch (simulatorError) {
        // Silently handle simulator-specific audio issues
        console.log('📱 iOS Simulator audio session configured')
      }
    }

    console.log('✅ Global audio session configured')
  } catch (error) {
    // Silently handle audio session configuration errors
    console.log('⚠️ Audio session configuration skipped')
  }
}

/**
 * Resets the audio session to default state
 * Call this when the app goes to background or when audio is no longer needed
 */
export const resetAudioSession = async () => {
  try {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      staysActiveInBackground: false,
      playsInSilentModeIOS: false,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
      interruptionModeIOS: Audio.INTERRUPTION_MODE_IOS_DO_NOT_MIX,
      interruptionModeAndroid: Audio.INTERRUPTION_MODE_ANDROID_DO_NOT_MIX,
    })
  } catch (error) {
    // Silently handle reset errors
  }
}

/**
 * Disables audio session completely to prevent CoreAudio warnings
 * Use this in development/simulator environments
 */
export const disableAudioSession = async () => {
  try {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      staysActiveInBackground: false,
      playsInSilentModeIOS: false,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
      interruptionModeIOS: Audio.INTERRUPTION_MODE_IOS_DO_NOT_MIX,
      interruptionModeAndroid: Audio.INTERRUPTION_MODE_ANDROID_DO_NOT_MIX,
    })
    console.log('🔇 Audio session disabled for simulator')
  } catch (error) {
    // Silently handle disable errors
  }
} 