import React from 'react'
import { View, ViewStyle, TextStyle, Dimensions, Image, ImageStyle, TouchableOpacity } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'

import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'
import type { ThemedStyle } from '@/theme/types'

interface FeatureCardData {
  icon: keyof typeof MaterialIcons.glyphMap
  title: string
  benefits: string[]
  iconBgColors: [string, string]
  iconColor: string
}

interface UniversalFeatureData {
  dotColor: string
  text: string
}

interface PerfectForEveryMovementSectionProps {
  title?: string
  subtitle?: string
  featureCards?: FeatureCardData[]
  universalIntelligenceTitle?: string
  universalIntelligenceDescription?: string
  universalIntelligenceFeatures?: UniversalFeatureData[]
  style?: ViewStyle
}

const defaultFeatureCards: FeatureCardData[] = [
  {
    icon: "music-note",
    title: "Dancers",
    benefits: [
      "Learn choreography faster",
      "Improve precision & timing",
      "Share progress with community",
      "Master complex movements",
    ],
    iconBgColors: ['#20C997', '#1ABC9C'],
    iconColor: '#ffffff',
  },
  {
    icon: "fitness-center",
    title: "Fitness Enthusiasts",
    benefits: [
      "Perfect workout form",
      "Prevent injuries",
      "Train without a personal trainer",
      "Track improvement over time",
    ],
    iconBgColors: ['#28A745', '#218838'],
    iconColor: '#ffffff',
  },
  {
    icon: "spa",
    title: "Yoga & Wellness",
    benefits: [
      "Ensure correct posture",
      "Deepen your practice safely",
      "Learn new poses confidently",
      "Build mindful movement habits",
    ],
    iconBgColors: ['#FD7E14', '#E83E8C'],
    iconColor: '#ffffff',
  },
  {
    icon: "directions-run",
    title: "Sports & Athletics",
    benefits: [
      "Analyze sports drills",
      "Refine athletic mechanics",
      "Coach with precision",
      "Optimize performance",
    ],
    iconBgColors: ['#6F42C1', '#8B5CF6'],
    iconColor: '#ffffff',
  },
]

const defaultUniversalIntelligenceFeatures: UniversalFeatureData[] = [
  { dotColor: '#007BFF', text: 'Cross-category adaptability' },
  { dotColor: '#28A745', text: 'Personalized feedback for your skill level' },
  { dotColor: '#FD7E14', text: 'Community-driven improvement' },
]

export const PerfectForEveryMovementSection: React.FC<PerfectForEveryMovementSectionProps> = ({
  title = "Perfect for Every Movement",
  subtitle = "Whether you're a dancer perfecting choreography, an athlete refining technique, or someone exploring wellness through movement, Dance Buddy adapts to your unique journey.",
  featureCards = defaultFeatureCards,
  universalIntelligenceTitle = "Universal Movement Intelligence",
  universalIntelligenceDescription = "Our AI doesn't just recognize exercises or dance moves—it understands movement itself. This means Dance Buddy works across all types of physical activities, adapting to your unique style and goals.",
  universalIntelligenceFeatures = defaultUniversalIntelligenceFeatures,
  style,
}) => {
  const { themed, theme } = useAppTheme()
  const { width } = Dimensions.get('window')
  const isDesktop = width >= 1024
  const isTablet = width >= 768 && width < 1024

  return (
    <View style={[themed($container), style]}>
      {/* Section Header */}
      <View style={themed($headerSection)}>
        <Text style={themed($sectionTitle)}>{title}</Text>
        <Text style={themed($sectionSubtitle)}>{subtitle}</Text>
      </View>

      {/* Feature Cards Section */}
      <View style={[
        themed($featureCardsContainer),
        isDesktop ? themed($featureCardsDesktop) : themed($featureCardsMobile)
      ]}>
        {featureCards.map((card, index) => (
          <View key={index} style={themed($featureCard)}>
            <LinearGradient
              colors={card.iconBgColors}
              style={themed($featureIconContainer)}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <MaterialIcons name={card.icon} size={28} color={card.iconColor} />
            </LinearGradient>
            <Text style={themed($featureCardTitle)}>{card.title}</Text>
            {card.benefits.map((benefit, benefitIndex) => (
              <View key={benefitIndex} style={themed($benefitRow)}>
                <MaterialIcons name="check" size={16} color="#28A745" style={themed($checkIcon)} />
                <Text style={themed($benefitText)}>{benefit}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>

      {/* Universal Movement Intelligence Section */}
      <View style={[
        themed($universalIntelligenceContainer),
        isDesktop ? themed($universalIntelligenceDesktop) : themed($universalIntelligenceMobile)
      ]}>
        {/* Left Column: Text Content */}
        <View style={themed($universalIntelligenceTextContent)}>
          <Text style={themed($universalIntelligenceTitle)}>{universalIntelligenceTitle}</Text>
          <Text style={themed($universalIntelligenceDescription)}>{universalIntelligenceDescription}</Text>
          <View style={themed($universalIntelligenceFeaturesList)}>
            {universalIntelligenceFeatures.map((feature, index) => (
              <View key={index} style={themed($universalFeatureRow)}>
                <View style={[themed($featureDot), { backgroundColor: feature.dotColor }]} />
                <Text style={themed($universalFeatureText)}>{feature.text}</Text>
              </View>
            ))}
          </View>
          <TouchableOpacity style={themed($exploreButton)}>
            <Text style={themed($exploreButtonText)}>Explore All Features →</Text>
          </TouchableOpacity>
        </View>

        {/* Right Column: Visual Demo */}
        <View style={themed($universalIntelligenceVisual)}>
          <View style={themed($universalIntelligenceImage)}>
            <MaterialIcons name="laptop" size={64} color="#ffffff" />
            <Text style={themed($universalIntelligenceImageText)}>AI Technology Demo</Text>
          </View>
          {/* Overlay Badges */}
          <View style={themed($accuracyBadge)}>
            <Text style={themed($accuracyNumber)}>99%</Text>
            <Text style={themed($accuracyText)}>Accuracy</Text>
          </View>
          <View style={themed($movementTypesBadge)}>
            <Text style={themed($movementTypesNumber)}>4+</Text>
            <Text style={themed($movementTypesText)}>Movement Types</Text>
          </View>
        </View>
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
})

const $headerSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  marginBottom: spacing.xl,
})

const $sectionTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  fontSize: 32,
  fontWeight: 'bold',
  textAlign: 'center',
  marginBottom: spacing.sm,
})

const $sectionSubtitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.textDim,
  fontSize: 16,
  lineHeight: 24,
  textAlign: 'center',
  maxWidth: 700,
  alignSelf: 'center',
})

// Feature Cards Styles
const $featureCardsContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xl,
})

const $featureCardsDesktop: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  justifyContent: 'center',
  gap: 20,
})

const $featureCardsMobile: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'column',
  alignItems: 'center',
  gap: 20,
})

const $featureCard: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.background,
  borderRadius: 16,
  padding: spacing.lg,
  shadowColor: colors.text,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.1,
  shadowRadius: 12,
  elevation: 4,
  minHeight: 220,
  width: '100%',
  maxWidth: 280,
})

const $featureIconContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: 56,
  height: 56,
  borderRadius: 12,
  justifyContent: 'center',
  alignItems: 'center',
  marginBottom: spacing.md,
})

const $featureCardTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  fontSize: 20,
  fontWeight: 'bold',
  marginBottom: spacing.sm,
})

const $benefitRow: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: spacing.xs,
})

const $checkIcon: ThemedStyle<TextStyle> = ({ spacing }) => ({
  marginRight: spacing.xs,
})

const $benefitText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 14,
  lineHeight: 20,
})

// Universal Movement Intelligence Styles
const $universalIntelligenceContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.xl,
})

const $universalIntelligenceDesktop: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 48,
})

const $universalIntelligenceMobile: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'column',
})

const $universalIntelligenceTextContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
  maxWidth: 500,
})

const $universalIntelligenceTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  fontSize: 28,
  fontWeight: 'bold',
  marginBottom: spacing.md,
})

const $universalIntelligenceDescription: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.textDim,
  fontSize: 16,
  lineHeight: 24,
  marginBottom: spacing.lg,
})

const $universalIntelligenceFeaturesList: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.xl,
})

const $universalFeatureRow: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: spacing.sm,
})

const $featureDot: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: 8,
  height: 8,
  borderRadius: 4,
  marginRight: spacing.sm,
})

const $universalFeatureText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 16,
})

const $exploreButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.tint,
  borderRadius: 8,
  paddingVertical: spacing.sm,
  paddingHorizontal: spacing.lg,
  alignSelf: 'flex-start',
})

const $exploreButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 16,
  fontWeight: '600',
})

const $universalIntelligenceVisual: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  flex: 1,
  position: 'relative',
  maxWidth: 600,
  aspectRatio: 16 / 9,
  borderRadius: 16,
  overflow: 'hidden',
  backgroundColor: colors.palette.neutral800,
  shadowColor: colors.text,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.15,
  shadowRadius: 24,
  elevation: 8,
})

const $universalIntelligenceImage: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: '100%',
  height: '100%',
  justifyContent: 'center',
  alignItems: 'center',
})

const $universalIntelligenceImageText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.palette.neutral100,
  fontSize: 16,
  fontWeight: '600',
  marginTop: spacing.sm,
})

const $accuracyBadge: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  position: 'absolute',
  top: spacing.md,
  left: spacing.md,
  backgroundColor: colors.background,
  borderRadius: 8,
  paddingVertical: spacing.xs,
  paddingHorizontal: spacing.sm,
  alignItems: 'center',
  justifyContent: 'center',
  borderWidth: 1,
  borderColor: '#007BFF',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.1,
  shadowRadius: 4,
  elevation: 2,
})

const $movementTypesBadge: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  position: 'absolute',
  bottom: spacing.md,
  right: spacing.md,
  backgroundColor: colors.background,
  borderRadius: 8,
  paddingVertical: spacing.xs,
  paddingHorizontal: spacing.sm,
  alignItems: 'center',
  justifyContent: 'center',
  borderWidth: 1,
  borderColor: '#28A745',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.1,
  shadowRadius: 4,
  elevation: 2,
})

const $accuracyNumber: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: '#007BFF',
  fontSize: 20,
  fontWeight: 'bold',
})

const $accuracyText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 12,
})

const $movementTypesNumber: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: '#28A745',
  fontSize: 20,
  fontWeight: 'bold',
})

const $movementTypesText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 12,
}) 