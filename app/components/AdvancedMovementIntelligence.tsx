import React from 'react'
import { View, ViewStyle, TextStyle, Dimensions, Image, TouchableOpacity, ImageStyle } from 'react-native'
import { MaterialIcons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'

import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'
import type { ThemedStyle } from '@/theme/types'

interface FeatureData {
  icon: keyof typeof MaterialIcons.glyphMap
  title: string
  description: string
  iconColor: string
  gradientColors: [string, string]
  highlights: string[]
}

interface AdvancedMovementIntelligenceProps {
  title?: string
  features?: FeatureData[]
  style?: ViewStyle
}

const defaultFeatures: FeatureData[] = [
  {
    icon: "psychology",
    title: "Real-Time AI Form Coaching",
    description: "Our cutting-edge computer vision technology tracks your body with pinpoint accuracy and provides instant feedback on form, posture, and technique across all movement types!",
    iconColor: '#F43F5E',
    gradientColors: ['#F43F5E', '#E91E63'],
    highlights: ['pinpoint accuracy', 'all movement types']
  },
  {
    icon: "format-list-bulleted",
    title: "Step-by-Step Breakdown",
    description: "Complex movements are intelligently segmented into manageable steps, making learning faster and more effective than traditional methods!",
    iconColor: '#8B5CF6',
    gradientColors: ['#8B5CF6', '#6366F1'],
    highlights: ['intelligently segmented', 'faster', 'more effective']
  },
  {
    icon: "loop",
    title: "Interactive Practice Mode",
    description: "Loop, slow down, mirror, and follow along with on-screen guidance and rhythm training features that adapt to your perfect pace!",
    iconColor: '#A855F7',
    gradientColors: ['#A855F7', '#8B5CF6'],
    highlights: ['on-screen guidance', 'your perfect pace']
  }
]

export const AdvancedMovementIntelligence: React.FC<AdvancedMovementIntelligenceProps> = ({
  title = "Advanced Movement Intelligence",
  features = defaultFeatures,
  style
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
      {/* Header Section */}
      <View style={themed($headerSection)}>
        <Text style={themed($titleText)}>{title}</Text>
      </View>

      {/* Main Content */}
      <View style={[
        themed($contentContainer),
        isDesktop ? themed($contentDesktop) : themed($contentMobile)
      ]}>
        {/* Left Section - Visual Demo */}
        <View style={[
          themed($visualSection),
          isDesktop ? themed($visualDesktop) : themed($visualMobile)
        ]}>
          <View style={themed($demoImageContainer)}>
            {/* Demo image */}
            <Image 
              source={{ uri: "https://tanmay3188.s3.ap-south-1.amazonaws.com/demo101.png" }}
              style={themed($demoImage)}
              resizeMode="contain"
            />
            
            {/* Real-time Analysis Badge */}
            <View style={themed($analysisBadge)}>
              <Text style={themed($analysisBadgeText)}>Real-time Analysis</Text>
            </View>
            
            {/* Progress Button */}
            <View style={themed($progressButton)}>
              <MaterialIcons name="show-chart" size={16} color="#ffffff" />
              <Text style={themed($progressButtonText)}>Perfect Progress</Text>
            </View>
          </View>
        </View>

        {/* Right Section - Feature Cards */}
        <View style={[
          themed($featuresSection),
          isDesktop ? themed($featuresDesktop) : themed($featuresMobile)
        ]}>
          {features.map((feature, index) => (
            <View key={index} style={themed($featureCard)}>
              {/* Icon Container */}
              <View style={[
                themed($iconContainer),
                { backgroundColor: feature.iconColor }
              ]}>
                <MaterialIcons name={feature.icon} size={24} color="#ffffff" />
              </View>

              {/* Content */}
              <View style={themed($featureContent)}>
                <Text style={themed($featureTitle)}>{feature.title}</Text>
                <Text style={themed($featureDescription)}>
                  {renderHighlightedText(feature.description, feature.highlights)}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* CTA Button */}
      {/* <View style={themed($ctaContainer)}>
        <TouchableOpacity style={themed($ctaButton)}>
          <LinearGradient
            colors={['#F43F5E', '#FB7185']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={themed($ctaGradient)}
          >
            <Text style={themed($ctaButtonText)}>Discover All Features →</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View> */}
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

const $titleText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  fontSize: 32,
  fontWeight: 'bold',
  textAlign: 'center',
  marginBottom: spacing.md,
})

const $contentContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.xl,
})

const $contentDesktop: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  alignItems: 'flex-start',
  gap: 48,
})

const $contentMobile: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'column',
})

const $visualSection: ThemedStyle<ViewStyle> = () => ({
  flex: 1,
})

const $visualDesktop: ThemedStyle<ViewStyle> = () => ({
  maxWidth: '50%',
})

const $visualMobile: ThemedStyle<ViewStyle> = () => ({
  width: '100%',
})

const $demoImageContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  position: 'relative',
  alignItems: 'center',
})

const $demoImage: ThemedStyle<ImageStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.palette.neutral800,
  borderRadius: 16,
  aspectRatio: 4/3,
  width: '100%',
  height: '100%',
 
  borderWidth: 2,
  borderColor: '#F43F5E',
})

const $demoImageText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.palette.neutral100,
  fontSize: 16,
  fontWeight: '600',
  marginTop: spacing.sm,
})

const $analysisBadge: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  position: 'absolute',
  top: spacing.md,
  right: spacing.md,
  backgroundColor: '#EF4444',
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
  borderRadius: 20,
})

const $analysisBadgeText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 12,
  fontWeight: '600',
})

const $progressButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  position: 'absolute',
  bottom: spacing.md,
  left: spacing.md,
  backgroundColor: '#8B5CF6',
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
  borderRadius: 20,
  flexDirection: 'row',
  alignItems: 'center',
  gap: 4,
})

const $progressButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 12,
  fontWeight: '600',
})

const $featuresSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.lg,
})

const $featuresDesktop: ThemedStyle<ViewStyle> = () => ({
  flex: 1,
})

const $featuresMobile: ThemedStyle<ViewStyle> = () => ({
  width: '100%',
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
  flexDirection: 'row',
  alignItems: 'flex-start',
  gap: spacing.md,
})

const $iconContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: 48,
  height: 48,
  borderRadius: 12,
  justifyContent: 'center',
  alignItems: 'center',
  flexShrink: 0,
})

const $featureContent: ThemedStyle<ViewStyle> = () => ({
  flex: 1,
})

const $featureTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.text,
  fontSize: 18,
  fontWeight: 'bold',
  marginBottom: spacing.sm,
})

const $featureDescription: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 16,
  lineHeight: 24,
})

const $descriptionText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  fontSize: 16,
  lineHeight: 24,
})

const $highlightText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.tint,
  fontWeight: '600',
})

const $ctaContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  marginTop: spacing.xl,
})

const $ctaButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  borderRadius: 12,
  overflow: 'hidden',
  minHeight: 48,
  justifyContent: 'center',
  alignItems: 'center',
  paddingHorizontal: spacing.xl,
})

const $ctaGradient: ThemedStyle<ViewStyle> = () => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  justifyContent: 'center',
  alignItems: 'center',
})

const $ctaButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.palette.neutral100,
  fontSize: 16,
  fontWeight: '600',
}) 