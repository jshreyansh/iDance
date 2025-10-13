import React from 'react'
import { View, ViewStyle, TextStyle, Dimensions, TouchableOpacity } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'

import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'
import type { ThemedStyle } from '@/theme/types'

interface StatisticData {
  value: string
  label: string
}

interface FeatureData {
  icon: keyof typeof MaterialIcons.glyphMap
  text: string
  iconColor: string
}

interface JoinMovementRevolutionSectionProps {
  pillText?: string
  title?: string
  description?: string
  statistics?: StatisticData[]
  features?: FeatureData[]
  style?: ViewStyle
}

const defaultStatistics: StatisticData[] = [
  { value: "10K+", label: "Active Users" },
  { value: "1M+", label: "Movements Analyzed" },
  { value: "95%", label: "Improvement Rate" },
]

const defaultFeatures: FeatureData[] = [
  { icon: "check", text: "Free to Start", iconColor: '#F43F5E' },
  { icon: "smartphone", text: "Any Device", iconColor: '#6366F1' },
  { icon: "people", text: "Amazing Community", iconColor: '#8B5CF6' },
]

export const JoinMovementRevolutionSection: React.FC<JoinMovementRevolutionSectionProps> = ({
  pillText = "JOIN THE MOVEMENT REVOLUTION",
  title = "Ready to Transform Your Movement?",
  description = "Join thousands of dancers around the world who are already using Dance Buddy to learn choreography faster, master steps with precision, and showcase their progress",
  statistics = defaultStatistics,
  features = defaultFeatures,
  style,
}) => {
  const { themed, theme } = useAppTheme()
  const { width } = Dimensions.get('window')
  const isDesktop = width >= 1024
  const isTablet = width >= 768 && width < 1024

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
      {/* Background Gradient */}
      {/* <LinearGradient
        colors={['#4C1D95', '#7C2D12']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={themed($backgroundGradient)}
      /> */}

      {/* Content */}
      <View style={themed($contentContainer)}>
        {/* Header Section */}
        <View style={themed($headerSection)}>
          <View style={themed($pillContainer)}>
            <Text style={themed($pillText)}>{pillText}</Text>
          </View>
          <Text style={themed($titleText)}>
            {renderHighlightedText(title, ['Transform'])}
          </Text>
          <Text style={themed($descriptionText)}>
            {renderHighlightedText(description, ['thousands', 'perfect their form'])}
          </Text>
        </View>

        {/* Statistics Section */}
        <View style={[
          themed($statisticsContainer),
          isDesktop ? themed($statisticsDesktop) : themed($statisticsMobile)
        ]}>
          {statistics.map((stat, index) => (
            <View key={index} style={themed($statisticCard)}>
              <Text style={themed($statisticValue)}>{stat.value}</Text>
              <Text style={themed($statisticLabel)}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* CTA Buttons Section */}
        <View style={[
          themed($buttonsContainer),
          isDesktop ? themed($buttonsDesktop) : themed($buttonsMobile)
        ]}>
          <TouchableOpacity style={themed($primaryButton)}>
            <LinearGradient
              colors={['#F43F5E', '#E91E63']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={themed($primaryButtonGradient)}
            >
              <Text style={themed($primaryButtonText)}>Start Your Journey</Text>
              <MaterialIcons name="rocket-launch" size={20} color={theme.colors.palette.neutral100} />
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity style={themed($secondaryButton)}>
            <Text style={themed($secondaryButtonText)}>Explore Library →</Text>
            <MaterialIcons name="arrow-forward" size={20} color={theme.colors.text} />
          </TouchableOpacity>
        </View>

        {/* Features Section */}
        <View style={[
          themed($featuresContainer),
          isDesktop ? themed($featuresDesktop) : themed($featuresMobile)
        ]}>
          {features.map((feature, index) => (
            <View key={index} style={themed($featureCard)}>
              <View style={[
                themed($featureIconContainer),
                { backgroundColor: feature.iconColor }
              ]}>
                <MaterialIcons name={feature.icon} size={16} color="#ffffff" />
              </View>
              <Text style={themed($featureText)}>{feature.text}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  )
}

// Styles
const $container: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  position: 'relative',
  paddingVertical: spacing.xxl,
  paddingHorizontal: spacing.lg,
  maxWidth: 1200,
  alignSelf: 'center',
  width: '100%',
  borderRadius: 16,
  overflow: 'hidden',
})

const $backgroundGradient: ThemedStyle<ViewStyle> = () => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
})

const $contentContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  gap: spacing.xl,
})

const $headerSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  gap: spacing.md,
})

const $pillContainer: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: '#EF4444',
  paddingHorizontal: spacing.lg,
  paddingVertical: spacing.sm,
  borderRadius: 20,
})

const $pillText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 14,
  fontWeight: '700',
  textTransform: 'uppercase',
  letterSpacing: 0.5,
})

const $titleText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  fontSize: 36,
  fontWeight: 'bold',
  textAlign: 'center',
  lineHeight: 44,
})

const $descriptionText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: "#ffffff",
  fontSize: 18,
  lineHeight: 28,
  textAlign: 'center',
  maxWidth: 600,
  alignSelf: 'center',
})

const $highlightText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.tint,
  fontWeight: '900',
  fontSize:20,
})

// Statistics Styles
const $statisticsContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.lg,
})

const $statisticsDesktop: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  justifyContent: 'center',
  gap: 24,
})

const $statisticsMobile: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'column',
  alignItems: 'center',
  gap: 16,
})

const $statisticCard: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.palette.neutral200,
  borderRadius: 12,
  padding: spacing.lg,
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: 120,
  minHeight: 80,
})

const $statisticValue: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  fontSize: 28,
  fontWeight: 'bold',
  marginBottom: spacing.xs,
})

const $statisticLabel: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontSize: 14,
  textAlign: 'center',
})

// Buttons Styles
const $buttonsContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.md,
})

const $buttonsDesktop: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  justifyContent: 'center',
  gap: 16,
})

const $buttonsMobile: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'column',
  alignItems: 'center',
  gap: 12,
})

const $primaryButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  borderRadius: 12,
  overflow: 'hidden',
  minHeight: 48,
  minWidth: 180,
})

const $primaryButtonGradient: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: spacing.sm,
  paddingHorizontal: spacing.lg,
  gap: spacing.xs,
})

const $primaryButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 16,
  fontWeight: '600',
})

const $secondaryButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.background,
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: 12,
  paddingVertical: spacing.sm,
  paddingHorizontal: spacing.lg,
  minHeight: 48,
  minWidth: 180,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: spacing.xs,
})

const $secondaryButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontSize: 16,
  fontWeight: '600',
})

// Features Styles
const $featuresContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.lg,
})

const $featuresDesktop: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  justifyContent: 'center',
  gap: 24,
})

const $featuresMobile: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'column',
  alignItems: 'center',
  gap: 16,
})

const $featureCard: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.palette.neutral200,
  borderRadius: 12,
  padding: spacing.md,
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.sm,
  minWidth: 160,
})

const $featureIconContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: 32,
  height: 32,
  borderRadius: 8,
  justifyContent: 'center',
  alignItems: 'center',
})

const $featureText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.text,
  fontSize: 14,
  fontWeight: '500',
}) 