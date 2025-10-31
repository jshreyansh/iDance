import React from 'react'
import { View, ViewStyle, TextStyle, Dimensions, Platform } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { BlurView } from 'expo-blur'

import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'
import type { ThemedStyle } from '@/theme/types'

interface StepData {
  number: number
  title: string
  description: string
  icon: keyof typeof MaterialIcons.glyphMap
  gradientColors: [string, string]
  numberColor: string
  iconColor: string
  highlights: string[]
}

interface HowItWorksSectionProps {
  title?: string
  description?: string
  steps?: StepData[]
  style?: ViewStyle
}

const defaultSteps: StepData[] = [
  {
    number: 1,
    title: "Magic Dance Tools",
    description: "Break down steps, slow down the tempo, mirror your view, and loop tricky sections.",
    icon: "camera-alt",
    gradientColors: ['#F43F5E', '#E91E63'] as [string, string],
    numberColor: '#F43F5E',
    iconColor: '#F43F5E',
    highlights: ['99% accuracy']
  },
  {
    number: 2,
    title: "Practice & Get Feedback",
    description: "Dance along, get scores and tips on exactly how to improve your moves.",
    icon: "chat-bubble-outline",
    gradientColors: ['#F43F5E', '#EC4899'] as [string, string],
    numberColor: '#F43F5E',
    iconColor: '#F43F5E',
    highlights: ['immediate corrections']
  },
  {
    number: 3,
    title: "Join the Vibe",
    description: "Take on fun challenges, share your progress, and dance with people everywhere.",
    icon: "emoji-events",
    gradientColors: ['#F43F5E', '#E91E63'] as [string, string],
    numberColor: '#F43F5E',
    iconColor: '#F43F5E',
    highlights: ['share your progress']
  }
]

export const HowItWorksSection: React.FC<HowItWorksSectionProps> = ({
  title = "How Dance Buddy Works",
  description = "",
  steps = defaultSteps,
  style
}) => {
  const { themed, theme } = useAppTheme()
  const { width } = Dimensions.get('window')
  const isDesktop = width >= 1024
  const isTablet = width >= 768 && width < 1024
  const isLargeDesktop = width >= 1400

  const renderHighlightedText = (text: string, highlights: string[]) => {
    const parts = text.split(/(\s+)/)
    return parts.map((part, index) => {
      const isHighlighted = highlights.some(highlight => 
        part.toLowerCase().includes(highlight.toLowerCase())
      )
      return (
        <Text
          key={index}
          style={isHighlighted ? themed($highlightText) : themed($descriptionText)}
        >
          {part}
        </Text>
      )
    })
  }

  return (
    <View style={[themed($container), style]}>
      {/* Steps Section */}
      <View style={[
        themed($stepsContainer),
        isDesktop ? themed($stepsDesktop) : themed($stepsMobile),
        isLargeDesktop && themed($stepsLargeDesktop)
      ]}>
        {steps.map((step, index) => (
          <View key={step.number} style={[
            themed($stepCard),
            !isDesktop && themed($stepCardMobile)
          ]}>
            {/* BlurView Background */}
            {Platform.OS === 'web' ? (
              // Fallback for web - use semi-transparent background
              <View style={themed($stepWebBackground)} />
            ) : (
              <BlurView
                intensity={20}
                tint="dark"
                style={themed($stepBlurBackground)}
              />
            )}

            {/* Step Content */}
            <View style={themed($stepContent)}>
              {/* Icon */}
              <View style={[
                themed($stepIcon),
                { backgroundColor: step.iconColor }
              ]}>
                <MaterialIcons name={step.icon} size={28} color="#ffffff" />
              </View>

              {/* Title */}
              <Text style={themed($stepTitle)}>{step.title}</Text>

              {/* Description */}
              <Text style={themed($stepDescription)}>
                {renderHighlightedText(step.description, step.highlights)}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  )
}

// Styles
const $container: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingVertical: spacing.xl,
  paddingHorizontal: spacing.lg,
  maxWidth: 1200,
  alignSelf: 'center',
  width: '100%',
  minHeight: 400,
})

const $headerSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  marginBottom: spacing.xl,
  paddingHorizontal: spacing.md,
})

const $pillContainer: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.tint,
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.xs,
  borderRadius: 20,
  marginBottom: spacing.md,
})

const $pillText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 12,
  fontWeight: '700',
  textTransform: 'uppercase',
  letterSpacing: 0.5,
})

const $titleText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: "#ffffff",
  fontSize: 32,
  fontWeight: 'bold',
  textAlign: 'center',
  marginBottom: spacing.md,
})

const $descriptionText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: "#D8D8D8",
  fontSize: 18,
  lineHeight: 28,
  textAlign: 'center',
  maxWidth: 600,
  alignSelf: 'center',
})

const $highlightText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.tint,
  fontWeight: '600',
})

const $stepsContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.lg,
})

const $stepsDesktop: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  justifyContent: 'center',
  gap: 12,
})

const $stepsLargeDesktop: ThemedStyle<ViewStyle> = () => ({
  gap: 60,
})

const $stepsMobile: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'column',
  alignItems: 'center',
})

const $stepCard: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: Platform.OS === 'web' ? 'rgba(24, 24, 24, 0.6)' : 'transparent',
  borderRadius: 16,
  padding: spacing.lg,
  shadowColor: colors.text,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.1,
  shadowRadius: 12,
  elevation: 4,
  position: 'relative',
  minHeight: 180,
  overflow: 'hidden',
  flex: 1,
  minWidth: 260,
  maxWidth: 320,
  alignSelf: 'stretch',
  borderWidth: 1,
  borderColor: 'rgba(255, 255, 255, 0.1)',
})

const $stepCardMobile: ThemedStyle<ViewStyle> = () => ({
  width: '100%',
  maxWidth: '100%',
})

const $stepBlurBackground: ThemedStyle<ViewStyle> = () => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  borderRadius: 16,
})

const $stepWebBackground: ThemedStyle<ViewStyle> = () => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  borderRadius: 16,
  backgroundColor: 'rgba(24, 24, 24, 0.7)',
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
})

const $stepNumber: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  position: 'absolute',
  top: -16,
  left: spacing.md,
  width: 32,
  height: 32,
  borderRadius: 16,
  justifyContent: 'center',
  alignItems: 'center',
  zIndex: 10,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.2,
  shadowRadius: 4,
  elevation: 4,
})

const $stepNumberText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 14,
  fontWeight: 'bold',
})

const $stepContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  paddingTop: spacing.md,
  position: 'relative',
  zIndex: 1,
})

const $stepIcon: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: 56,
  height: 56,
  borderRadius: 28,
  justifyContent: 'center',
  alignItems: 'center',
  marginBottom: spacing.sm,
})

const $stepTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: "#ffffff",
  fontSize: 18,
  fontWeight: 'bold',
  marginBottom: spacing.sm,
  textAlign: 'center',
})

const $stepDescription: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 14,
  lineHeight: 20,
  textAlign: 'center',
}) 