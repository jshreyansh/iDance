import React from 'react'
import { View, ViewStyle, TextStyle, Dimensions } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'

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
    title: "Set Camera or Add video",
    description: "let our AI capture your movements with any camera or add video from your library - no special equipment needed!",
    icon: "camera-alt",
    gradientColors: ['#F43F5E', '#E91E63'] as [string, string],
    numberColor: '#F43F5E',
    iconColor: '#F43F5E',
    highlights: ['any camera']
  },
  {
    number: 2,
    title: "AI Analyzes Form",
    description: "Advanced computer vision tracks your body and analyzes your form with 99% accuracy in real-time!",
    icon: "visibility",
    gradientColors: ['#6366F1', '#8B5CF6'] as [string, string],
    numberColor: '#6366F1',
    iconColor: '#6366F1',
    highlights: ['99% accuracy']
  },
  {
    number: 3,
    title: "Get Instant Feedback",
    description: "Receive crystal-clear voice and visual guidance for immediate corrections - it's like having a personal coach!",
    icon: "chat-bubble-outline",
    gradientColors: ['#F43F5E', '#EC4899'] as [string, string],
    numberColor: '#F43F5E',
    iconColor: '#F43F5E',
    highlights: ['immediate corrections']
  },
  {
    number: 4,
    title: "Perfect & Progress",
    description: "Practice with precision, track your improvements, and share your progress with the world!",
    icon: "emoji-events",
    gradientColors: ['#6366F1', '#F43F5E'] as [string, string],
    numberColor: '#6366F1',
    iconColor: '#6366F1',
    highlights: ['share your progress']
  }
]

export const HowItWorksSection: React.FC<HowItWorksSectionProps> = ({
  title = "How Soltura Works",
  description = "Our AI-powered movement analysis breaks down the most complex movements into simple, manageable steps while providing real-time feedback to help you achieve perfect form!",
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
      {/* Header Section */}
      <View style={themed($headerSection)}>
        <View style={themed($pillContainer)}>
          <Text style={themed($pillText)}>HOW IT WORKS</Text>
        </View>
        <Text style={themed($titleText)}>{title}</Text>
        <Text style={themed($descriptionText)}>
          {renderHighlightedText(description, ['simple, manageable steps', 'real-time feedback'])}
        </Text>
      </View>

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
            {/* Gradient Background */}
            <LinearGradient
              colors={step.gradientColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={themed($stepGradient)}
            />
            
            {/* Step Number */}
            <View style={[
              themed($stepNumber),
              { backgroundColor: step.numberColor }
            ]}>
              <Text style={themed($stepNumberText)}>{step.number}</Text>
            </View>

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
  color: colors.text,
  fontSize: 32,
  fontWeight: 'bold',
  textAlign: 'center',
  marginBottom: spacing.md,
})

const $descriptionText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.textDim,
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
  gap: 16,
})

const $stepsMobile: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'column',
  alignItems: 'center',
})

const $stepCard: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.background,
  borderRadius: 16,
  padding: spacing.lg,
  shadowColor: colors.text,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.1,
  shadowRadius: 12,
  elevation: 4,
  position: 'relative',
  minHeight: 180,
  overflow: 'visible',
  flex: 1,
  minWidth: 220,
  maxWidth: 260,
  alignSelf: 'stretch',
})

const $stepCardMobile: ThemedStyle<ViewStyle> = () => ({
  width: '100%',
  maxWidth: 320,
})

const $stepGradient: ThemedStyle<ViewStyle> = () => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  borderRadius: 16,
  opacity: 0.1,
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
  alignItems: 'flex-start',
  paddingTop: spacing.md,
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
  color: colors.text,
  fontSize: 18,
  fontWeight: 'bold',
  marginBottom: spacing.xs,
})

const $stepDescription: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 14,
  lineHeight: 20,
}) 