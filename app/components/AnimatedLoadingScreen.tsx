import React, { useState, useEffect } from 'react'
import { View, Text, StyleSheet, Animated, Easing, Platform } from 'react-native'
import { ActivityIndicator } from 'react-native'
import { useAppTheme } from '@/theme/context'
import { LinearGradient } from 'expo-linear-gradient'

interface AnimatedLoadingScreenProps {
  visible: boolean
  isAnalyzing?: boolean
  uploadProgress?: string
}

export const AnimatedLoadingScreen: React.FC<AnimatedLoadingScreenProps> = ({
  visible,
  isAnalyzing = false,
  uploadProgress
}) => {
  const { theme } = useAppTheme()
  const [currentTextIndex, setCurrentTextIndex] = useState(0)
  const fadeAnim = new Animated.Value(1)

  const analyzingTexts = [
    "Analyzing your groove...",
    "Analyzing your style...", 
    "Analyzing your form...",
    "Analyzing your rhythm...",
    "Analyzing your technique...",
    "Analyzing your flow...",
    "Analyzing your moves...",
    "Analyzing your performance..."
  ]

  const uploadingTexts = [
    "Preparing your video...",
    "Uploading to cloud...",
    "Processing video data...",
    "Getting ready for analysis..."
  ]

  const texts = isAnalyzing ? analyzingTexts : uploadingTexts

  useEffect(() => {
    if (!visible) return

    const interval = setInterval(() => {
      Animated.sequence([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 300,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setCurrentTextIndex((prev) => (prev + 1) % texts.length)
      })
    }, 2000)

    return () => clearInterval(interval)
  }, [visible, isAnalyzing, texts.length, fadeAnim])

  if (!visible) return null

  return (
    <View style={[styles.overlay, { backgroundColor: 'rgba(0, 0, 0, 0.9)' }]}>
      <LinearGradient
        colors={['rgba(244, 63, 94, 0.15)', 'rgba(244, 63, 94, 0.08)', 'transparent']}
        style={styles.gradientBackground}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      
      <View style={styles.loadingContainer}>
        {/* Animated Loading Spinner */}
        <View style={styles.spinnerContainer}>
          <ActivityIndicator size="large" color={theme.colors.tint} />
          <View style={[styles.spinnerRing, { borderColor: theme.colors.tint + '20' }]} />
        </View>

        {/* Animated Text */}
        <Animated.View style={[styles.textContainer, { opacity: fadeAnim }]}>
          <Text style={[styles.loadingText, { color: theme.colors.text }]}>
            {texts[currentTextIndex]}
          </Text>
        </Animated.View>

        {/* Progress Info */}
        <View style={styles.progressContainer}>
          {isAnalyzing ? (
            <>
              <Text style={[styles.progressText, { color: theme.colors.textDim }]}>
                Processing analysis (may take 2-5 minutes)
              </Text>
              <View style={[styles.progressBadge, { backgroundColor: theme.colors.tint + '20' }]}>
                <Text style={[styles.progressBadgeText, { color: theme.colors.tint }]}>
                  2-5 minutes
                </Text>
              </View>
            </>
          ) : (
            <Text style={[styles.progressText, { color: theme.colors.textDim }]}>
              {uploadProgress || "Step 1/3: Getting upload URL"}
            </Text>
          )}
        </View>

        {/* Important Note */}
        {isAnalyzing && (
          <View style={styles.noteContainer}>
            <Text style={[styles.noteText, { color: theme.colors.textDim }]}>
              Please don't close the app while analysis is in progress
            </Text>
          </View>
        )}

        {/* Decorative Elements */}
        <View style={styles.decorativeContainer}>
          <View style={[styles.decorativeDot, { backgroundColor: theme.colors.tint }]} />
          <View style={[styles.decorativeDot, { backgroundColor: theme.colors.tint + '60' }]} />
          <View style={[styles.decorativeDot, { backgroundColor: theme.colors.tint + '30' }]} />
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  overlay: {
    position: Platform.OS === 'web' ? 'fixed' : 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
    width: Platform.OS === 'web' ? '100vw' : '100%',
    height: Platform.OS === 'web' ? '100vh' : '100%',
    margin: 0,
    padding: 0,
    ...(Platform.OS === 'web' && {
      position: 'fixed',
      top: 0,
      left: 0,
      width: '100vw',
      height: '100vh',
      zIndex: 9999,
    }),
  },
  gradientBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingHorizontal: 40,
    maxWidth: 400,
  },
  spinnerContainer: {
    position: 'relative',
    marginBottom: 32,
  },
  spinnerRing: {
    position: 'absolute',
    top: -8,
    left: -8,
    right: -8,
    bottom: -8,
    borderWidth: 2,
    borderRadius: 50,
    borderStyle: 'dashed',
  },
  textContainer: {
    marginBottom: 24,
  },
  loadingText: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 28,
  },
  progressContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  progressText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 20,
  },
  progressBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  progressBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  noteContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  noteText: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
    opacity: 0.8,
  },
  decorativeContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  decorativeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
}) 