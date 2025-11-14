import React, { useEffect, useRef, useState } from 'react'
import { View, ViewStyle, TextStyle, TouchableOpacity } from 'react-native'
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withDelay,
  withSequence,
  withTiming,
  interpolate,
} from 'react-native-reanimated'
import { BlurView } from 'expo-blur'
import { MaterialIcons } from '@expo/vector-icons'
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg'
import { useAppTheme } from '@/theme/context'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
import { ResizeMode, Video } from 'expo-av'
const demoVideo = require('../../../assets/onboarding/demo.mp4')

const FEATURE_MESSAGES = [
  "Space for every dancer",
  "Learn any dance 10X faster",
  "Personalised dance learning",
  "Connect with dancers worldwide",
  "Earn with dance",
]
import { EnhancedOnboardingScreenProps } from '@/types/onboarding.types'
import { useAuth } from '@/context/AuthContext'
// import * as Notifications from 'expo-notifications' // COMMENTED OUT - Notification code causing crashes

export function EnhancedWelcomeScreen({
  onNext,
  onSkip,
  onSkipToLogin
}: EnhancedOnboardingScreenProps) {
  const { theme: { colors, spacing } } = useAppTheme()
  const { setAuthToken } = useAuth()
  const videoRef = useRef<Video>(null)
  const [isMuted, setIsMuted] = useState(true)

  const handleGuestLogin = async () => {
    try {
      // Set guest token and navigate to feed
      setAuthToken('guest_token')
      // Navigation will be handled automatically by AuthContext
      // The app will redirect to the authenticated flow (Demo/Home screen)
    } catch (error) {
      console.error('Guest login error:', error)
    }
  }

  const handleStart = async () => {
    // COMMENTED OUT - Notification code causing crashes
    // // Check if notification permission is already granted (requested at app start)
    // // If not granted, we'll just skip sending notification (permission was already requested)
    // try {
    //   const { status } = await Notifications.getPermissionsAsync()
    //   if (status === 'granted') {
    //     try {
    //       await Notifications.presentNotificationAsync({
    //         title: "Let's get to know you.",
    //         body: '',
    //         data: { type: 'onboarding', step: 'welcome_completed' },
    //         sound: 'default',
    //       })
    //     } catch (presentError) {
    //       try {
    //         await Notifications.scheduleNotificationAsync({
    //           content: {
    //             title: "Let's get to know you.",
    //             body: '',
    //             data: { type: 'onboarding', step: 'welcome_completed' },
    //             sound: 'default',
    //           },
    //           trigger: null,
    //         })
    //       } catch (scheduleError) {
    //         // Silently fail
    //       }
    //     }
    //   }
    // } catch (error) {
    //   // Silently fail - don't block user flow
    // }
    
    // Proceed to next step
    onNext()
  }

  const handleToggleMute = async () => {
    try {
      const newMutedState = !isMuted
      setIsMuted(newMutedState)
      if (videoRef.current) {
        await videoRef.current.setIsMutedAsync(newMutedState)
      }
    } catch (error) {
      console.error('Error toggling mute:', error)
    }
  }
  
  // Animation values
  const logoScale = useSharedValue(0)
  const titleOpacity = useSharedValue(0)
  const subtitleOpacity = useSharedValue(0)
  const taglineOpacity = useSharedValue(0)
  const buttonOpacity = useSharedValue(0)
  const featureOpacity = useSharedValue(1)
  const [featureIndex, setFeatureIndex] = useState(0)
  // Animated styles
  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
  }))

  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{
      translateY: interpolate(titleOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const subtitleStyle = useAnimatedStyle(() => ({
    opacity: subtitleOpacity.value,
    transform: [{
      translateY: interpolate(subtitleOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const taglineStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
    transform: [{
      translateY: interpolate(taglineOpacity.value, [0, 1], [20, 0])
    }]
  }))

  const rollingFeatureStyle = useAnimatedStyle(() => ({
    opacity: featureOpacity.value,
    transform: [{
      translateY: interpolate(featureOpacity.value, [0, 1], [10, 0])
    }]
  }))

  const buttonStyle = useAnimatedStyle(() => ({
    opacity: buttonOpacity.value,
    transform: [{
      translateY: interpolate(buttonOpacity.value, [0, 1], [30, 0])
    }]
  }))

  // Start animations on mount
  useEffect(() => {
    const animateIn = () => {
      logoScale.value = withSpring(1, { damping: 15, stiffness: 150 })
      titleOpacity.value = withDelay(400, withSpring(1, { duration: 800 }))
      subtitleOpacity.value = withDelay(600, withSpring(1, { duration: 800 }))
      taglineOpacity.value = withDelay(800, withSpring(1, { duration: 800 }))
      buttonOpacity.value = withDelay(1200, withSpring(1, { duration: 800 }))
    }

    animateIn()
  }, [])

  const featureTimeouts = useRef<NodeJS.Timeout[]>([])

  useEffect(() => {
    const interval = setInterval(() => {
      featureOpacity.value = withTiming(0, { duration: 220 })
      const timeout = setTimeout(() => {
        setFeatureIndex((prev) => (prev + 1) % FEATURE_MESSAGES.length)
        featureOpacity.value = withTiming(1, { duration: 220 })
      }, 230)
      featureTimeouts.current.push(timeout)
    }, 3200)

    return () => {
      clearInterval(interval)
      featureTimeouts.current.forEach(clearTimeout)
      featureTimeouts.current = []
    }
  }, [featureOpacity])

  return (
    <View style={[$container, { backgroundColor: colors.background }]}>
      {/* Skip Button - Top Right */}
      {/* <View style={$skipButtonContainer}>
        <Button
          text="Guest"
          preset="default"
          onPress={handleGuestLogin}
          style={[
            $skipButton,
            { 
              backgroundColor: 'transparent',
              borderWidth: 1,
              borderColor: colors.border,
            }
          ]}
          textStyle={[
            { 
              color: colors.textDim,
              fontWeight: '100',
              fontSize: 14,
            }
          ]}
        />
      </View> */}
      
      <View style={$contentContainer}>
       

        {/* Main Content */}
        <View style={$textContainer}>
          {/* Title */}
          <Animated.View style={titleStyle}>

            <Text
              size="xxl"
              weight="bold"
              style={[$title, { color: colors.text }]}
            >
              Dance Buddy
            </Text>
            {/* <Text
              size="lg"
              weight="medium"
              style={[$subtitle, { color: colors.tint }]}
            >
              A Space for Every Dancer
            </Text> */}
          </Animated.View>

          {/* Tagline */}
          <Animated.View style={taglineStyle}>
            
            <Animated.Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                $rollingFeatureText,
                { color: colors.tint, marginTop: spacing.xxs },
                rollingFeatureStyle,
              ]}
            >
              {FEATURE_MESSAGES[featureIndex]}
            </Animated.Text>
          </Animated.View>

          <Animated.View style={[subtitleStyle, $videoWrapper]}>
            <Video
              ref={videoRef}
              source={demoVideo}
              style={$demoVideo}
              resizeMode={ResizeMode.COVER}
              shouldPlay
              isMuted={isMuted}
              isLooping
              useNativeControls={true}
            />
            <TouchableOpacity
              onPress={handleToggleMute}
              style={$muteButton}
              activeOpacity={0.7}
            >
              <MaterialIcons
                name={isMuted ? "volume-off" : "volume-up"}
                size={20}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </Animated.View>
        </View>

        {/* CTA Buttons */}
        <Animated.View style={[buttonStyle, $buttonContainer]}>
          <Button
            text="Start My Journey"
            preset="filled"
            onPress={handleStart}
            style={[
              $primaryButton, 
              { 
                backgroundColor: colors.palette.neutral900,
                shadowColor: colors.palette.neutral900,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.1,
                shadowRadius: 12,
                elevation: 4,
              }
            ]}
            textStyle={[
              { 
                color: colors.palette.neutral100,
                fontSize: 18,
                fontWeight: 'bold'
              }
            ]}
          />
          
          {/* Secondary CTA */}
          <TouchableOpacity
            onPress={onSkipToLogin}
            style={$secondaryButtonContainer}
            activeOpacity={0.7}
          >
            <Text
              size="sm"
              style={[{ color: colors.text, textAlign: 'center' }]}
            >
              Already have an account? <Text weight="bold" style={{ color: colors.text }}>Sign In</Text>
            </Text>
          </TouchableOpacity>

        </Animated.View>
      </View>
    </View>
  )
}

const $container: ViewStyle = {
  flex: 1,
  position: 'relative',
}


const $contentContainer: ViewStyle = {
  flex: 1,
  justifyContent: 'space-between',
  paddingHorizontal: 24,
  paddingBottom: 40,
}

const $logoContainer: ViewStyle = {
  alignItems: 'center',
  marginTop: 20,
}

const $logoEmoji: TextStyle = {
  fontSize: 72,
  textAlign: 'center',
}

const $logoIconContainer: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
}

const $textContainer: ViewStyle = {
  flex: 1,
  justifyContent: 'center',
  alignItems: 'center',
}

const $title: TextStyle = {
  textAlign: 'center',
  marginBottom: 8,
  letterSpacing: -0.5,
  marginTop:10,
}

const $subtitle: TextStyle = {
  textAlign: 'left',
  marginBottom: 32,
  letterSpacing: -0.3,
}

const $tagline: TextStyle = {
  textAlign: 'center',
  lineHeight: 24,
  paddingHorizontal: 16,
}

const $rollingFeatureText: TextStyle = {
  textAlign: 'center',
  fontSize: 16,
  lineHeight: 20,
  paddingHorizontal: 16,
  fontWeight:500,
}

const $videoWrapper: ViewStyle = {
  marginTop: 20,
  borderRadius: 10,
  overflow: 'hidden',
  width: '65%',
  aspectRatio: 9 / 18,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 12 },
  shadowOpacity: 0.25,
  shadowRadius: 24,
  elevation: 12,
  
}

const $demoVideo: ViewStyle = {
  width: '100%',
  height: '100%',
}

const $muteButton: ViewStyle = {
  position: 'absolute',
  top: 12,
  right: 12,
  width: 34,
  height: 34,
  borderRadius: 22,
  backgroundColor: 'rgba(0, 0, 0, 0.6)',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 10,
}

const $buttonContainer: ViewStyle = {
  width: '100%',
}

const $primaryButton: ViewStyle = {
  minHeight: 64,
  borderRadius: 16,
  marginBottom: 16,
}

const $secondaryButtonContainer: ViewStyle = {
  marginBottom: 24
}

const $skipButtonContainer: ViewStyle = {
  position: 'absolute',
  top: 50,
  right: 24,
  zIndex: 10,
}

const $skipButton: ViewStyle = {
  paddingVertical: 8,
  paddingHorizontal: 16,
  borderRadius: 8,
  minHeight: 36,
}
