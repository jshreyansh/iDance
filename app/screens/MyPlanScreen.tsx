import React, { useEffect, useState } from 'react'
import { View, ScrollView, ActivityIndicator, StyleSheet, TouchableOpacity, Alert, Linking, Platform } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation, useFocusEffect } from '@react-navigation/native'
import { LinearGradient } from 'expo-linear-gradient'
import { Text } from '@/components/Text'
import { useAppTheme } from '@/theme/context'
import { getToken } from '@/infra/storage/tokenStorage'
import { getCurrentUser } from '@/infra/api/endpoints/user.api'
import { MaterialIcons } from '@expo/vector-icons'
import type { ThemedStyle } from '@/theme/types'
import { ViewStyle, TextStyle } from 'react-native'

interface UserOnboardingData {
  name?: string
  goals?: string[]
  obstacles?: string[]
  comfortLevel?: string
  musicPreferences?: string[]
  timeCommitment?: string
  personalizedPlan?: {
    stepsToLearn?: string[]
    miniChoreo?: string
    fitnessTrack?: string
    streakTarget?: number
    xpTarget?: number
    unlockedContent?: string[]
  }
}

export const MyPlanScreen: React.FC = () => {
  const { theme, themed } = useAppTheme()
  const insets = useSafeAreaInsets()
  const navigation = useNavigation()
  const [loading, setLoading] = useState(true)
  const [onboardingData, setOnboardingData] = useState<UserOnboardingData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selectedPricing, setSelectedPricing] = useState<'monthly' | 'yearly'>('yearly')

  // Refresh data when screen comes into focus (e.g., after completing onboarding)
  useFocusEffect(
    React.useCallback(() => {
      fetchUserData()
    }, [])
  )

  useFocusEffect(
    React.useCallback(() => {
      const parent = navigation.getParent()
      parent?.setOptions({ tabBarStyle: { display: 'none' } })
      return () => {
        parent?.setOptions({ tabBarStyle: undefined })
      }
    }, [navigation])
  )

  useEffect(() => {
    fetchUserData()
  }, [])

  const fetchUserData = async () => {
    try {
      setLoading(true)
      const token = await getToken()
      
      if (!token) {
        setError('Please login to view your plan')
        setLoading(false)
        return
      }

      const response = await getCurrentUser(token)
      const userData = response.data
      
      const onboarding: UserOnboardingData = {
        name: userData.name || userData.profile?.displayName || '',
        goals: userData.onboarding?.goals || userData.goals || [],
        obstacles: userData.onboarding?.obstacles || userData.obstacles || [],
        comfortLevel: userData.onboarding?.comfortLevel || userData.comfortLevel,
        musicPreferences: userData.onboarding?.musicPreferences || userData.musicPreferences || [],
        timeCommitment: userData.onboarding?.timeCommitment || userData.timeCommitment,
        personalizedPlan: userData.onboarding?.personalizedPlan || userData.personalizedPlan || userData.day1Plan,
      }

      setOnboardingData(onboarding)
      setError(null)
    } catch (err: any) {
      console.error('Error fetching user data:', err)
      setError(err.response?.data?.message || 'Failed to load your plan')
    } finally {
      setLoading(false)
    }
  }

  // Check if onboarding data is complete
  const isOnboardingComplete = (): boolean => {
    if (!onboardingData) return false
    return !!(
      (onboardingData.goals?.length ?? 0) > 0 &&
      (onboardingData.obstacles?.length ?? 0) > 0 &&
      onboardingData.comfortLevel &&
      (onboardingData.musicPreferences?.length ?? 0) > 0 &&
      onboardingData.timeCommitment
    )
  }

  // Calculate which onboarding step to resume from
  const getResumeStep = (data: UserOnboardingData): number => {
    if (!data.goals?.length) return 1
    if (!data.obstacles?.length) return 3
    if (!data.comfortLevel) return 4
    if (!data.musicPreferences?.length) return 5
    if (!data.timeCommitment) return 6
    return 7
  }

  const handlePersonalizeJourney = () => {
    (navigation as any).navigate('PersonalizeJourney')
  }

  const handleDanceLibrary = () => {
    (navigation as any).navigate('DanceLibraryPro')
  }

  const PLAN_CONTACT_NUMBER = '918770026706'

  const getPlanMessage = () => {
    const planType = selectedPricing === 'yearly' ? 'Yearly Premium' : 'Monthly Premium'
    return encodeURIComponent(`Hey! I'm interested in claiming the ${planType} plan on Dance Buddy.`)
  }

  const contactViaWhatsApp = () => {
    const message = getPlanMessage()
    const whatsappUrl = `whatsapp://send?phone=${PLAN_CONTACT_NUMBER}&text=${message}`

    Linking.openURL(whatsappUrl).catch((error) => {
      console.warn('WhatsApp contact failed:', error)
      Alert.alert('WhatsApp unavailable', 'Trying to open SMS instead.', [
        {
          text: 'OK',
          onPress: () => contactViaSMS(),
        },
      ])
    })
  }

  const contactViaSMS = () => {
    const message = getPlanMessage()
    const smsUrl =
      Platform.OS === 'ios'
        ? `sms:${PLAN_CONTACT_NUMBER}&body=${message}`
        : `sms:${PLAN_CONTACT_NUMBER}?body=${message}`

    Linking.openURL(smsUrl).catch((smsError) => {
      console.error('SMS contact failed:', smsError)
      Alert.alert('Unable to contact', 'Please reach us at +91 87700 26706')
    })
  }

  const handleSubscribe = () => {
    Alert.alert(
      'Claim Your Free Access Now',
      'Just one message unlocks your free Premium plan',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'WhatsApp', onPress: contactViaWhatsApp },
        { text: 'Text Message', onPress: contactViaSMS },
      ],
      { cancelable: true }
    )
  }

  const handleOpenSessionLink = () => {
    Linking.openURL('https://calendly.com/jshreyansh/dance-buddy-personal-dance-coaching').catch((err) => {
      console.error('Error opening session link:', err)
      Alert.alert('Unable to open link', 'Please try again or contact us on WhatsApp.')
    })
  }

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
        <View style={themed($centerContainer)}>
          <ActivityIndicator size="large" color={theme.colors.tint} />
          <Text text="Loading your plan..." style={themed($loadingText)} />
        </View>
      </View>
    )
  }

  if (error) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
        <View style={themed($centerContainer)}>
          <MaterialIcons name="error-outline" size={48} color={theme.colors.error} />
          <Text text={error} style={themed($errorText)} />
        </View>
      </View>
    )
  }

  if (!onboardingData) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
        <View style={themed($centerContainer)}>
          <Text text="No plan data available" style={themed($errorText)} />
        </View>
      </View>
    )
  }

  const plan = onboardingData.personalizedPlan

  const comparisonRows = [
    { feature: 'All Dance Styles', free: 'Limited Access', premium: 'Full Access' },
    { feature: 'Step Breakdowns', free: 'Basic segments', premium: 'Advanced AI breakdowns' },
    { feature: 'AI Feedback', free: 'Basic tips', premium: 'Real-time coaching' },
    { feature: 'Record & Practice', free: 'Limited duration', premium: 'Unlimited recording' },
    { feature: 'Personalized Dance Plan', free: 'Not included', premium: 'Included' },
    { feature: '1:1 Pro Coaching', free: 'Not included', premium: 'Included' },
    { feature: 'Creator Tools', free: 'Not included', premium: 'Included' },
    { feature: 'Commercial Projects', free: 'Not included', premium: 'Included' },
    { feature: 'Workshops & Events', free: 'Not included', premium: 'Included' },
    { feature: 'No Ads', free: '—', premium: 'Included' },
  ]

  const premiumAddOns = [
    'Personalized dance progression plan',
    '1-on-1 sessions with DanceBuddy Pro dancers',
    'Access to commercial choreography projects',
    'Creator toolkit for dance influencers',
    'Premium workshops and dance events',
    'Unlimited slow mode, looping, and recording',
    'Full AI guidance & real-time coaching',
  ]

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Top Close Button */}
      <View style={[themed($topBar), { paddingTop: insets.top }]}>
        <TouchableOpacity
          onPress={() => {
            if (navigation.canGoBack()) {
              navigation.goBack()
            } else {
              (navigation as any).navigate('Home')
            }
          }}
          style={themed($closeButton)}
        >
          <MaterialIcons name="close" size={24} color={theme.colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[themed($contentContainer), { paddingBottom: 320 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Session CTA */}
        <View style={themed($ctaCard)}>
          <View style={themed($ctaHeader)}>
            <MaterialIcons name="auto-awesome" size={24} color={theme.colors.tint} />
            <View style={themed($ctaHeaderTextGroup)}>
              <Text text="Unlock Your First Dance Session" style={themed($ctaTitle)} />
              <Text text="One-on-one with a DanceBuddy Pro coach" style={themed($ctaSubtitle)} />
            </View>
          </View>
          <Text
            text="Choose a slot that fits your schedule. We’ll curate a routine and prep a coach just for you."
            style={themed($ctaDescription)}
          />
          <TouchableOpacity onPress={handleOpenSessionLink} style={themed($ctaButton)}>
            <Text text="Book Free Session" style={themed($ctaButtonText)} />
            <MaterialIcons name="north-east" size={18} color="#0B0B0B" />
          </TouchableOpacity>
        </View>

        {/* Feature Comparison Table */}
        <View style={themed($comparisonSection)}>
          <Text text="What's Included" style={themed($comparisonTitle)} />
          <View style={themed($comparisonTable)}>
            {/* Header */}
            <View style={themed($comparisonRow)}>
              <View style={themed($comparisonFeatureColumn)}>
                <Text text="Feature" style={themed($comparisonHeaderText)} />
              </View>
              <View style={themed($comparisonFreeColumn)}>
                <Text text="Free" style={themed($comparisonHeaderText)} />
              </View>
              <View style={themed($comparisonPremiumColumn)}>
                <Text text="Premium" style={themed($comparisonHeaderText)} />
              </View>
            </View>
            {/* Rows */}
            {comparisonRows.map((row) => (
              <View key={row.feature} style={themed($comparisonRow)}>
                <View style={themed($comparisonFeatureColumn)}>
                  <Text text={row.feature} style={themed($comparisonFeatureText)} />
                </View>
                <View style={themed($comparisonFreeColumn)}>
                  <Text text={row.free} style={themed($comparisonValueText)} />
                </View>
                <View style={themed($comparisonPremiumColumn)}>
                  <Text text={row.premium} style={themed($comparisonValueTextPremium)} />
                </View>
              </View>
            ))}
          </View>
        </View>


      </ScrollView>

      {/* Fixed Bottom Pricing Section - Above Bottom Nav */}
      <View style={[themed($fixedPricingSection), { paddingBottom: (insets.bottom || 0)}]}>
        {/* Pricing Toggle */}
        <View style={themed($pricingToggleContainer)}>
          <TouchableOpacity
            onPress={() => setSelectedPricing('monthly')}
            style={[
              themed($pricingToggle),
              selectedPricing === 'monthly' && themed($pricingToggleActive)
            ]}
          >
            <Text
              text="Monthly"
              style={[
                themed($pricingToggleText),
                selectedPricing === 'monthly' && themed($pricingToggleTextActive)
              ]}
            />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setSelectedPricing('yearly')}
            style={[
              themed($pricingToggle),
              selectedPricing === 'yearly' && themed($pricingToggleActive)
            ]}
          >
            <Text
              text="Yearly"
              style={[
                themed($pricingToggleText),
                selectedPricing === 'yearly' && themed($pricingToggleTextActive)
              ]}
            />
            {selectedPricing === 'yearly' && (
              <View style={themed($pricingToggleBadge)}>
                <Text text="Save 30%" style={themed($pricingToggleBadgeText)} />
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Pricing Display */}
        <View style={themed($pricingDisplayContainer)}>
          {selectedPricing === 'yearly' ? (
            <View style={themed($pricingDisplayYearly)}>
              <View style={themed($pricingDisplayHeader)}>
                <Text text="Yearly Plan" style={themed($pricingDisplayTitle)} />
                <View style={themed($pricingDisplayBadge)}>
                  <Text text="Most Popular" style={themed($pricingDisplayBadgeText)} />
                </View>
              </View>
              <View style={themed($pricingDisplayPriceRow)}>
                <Text text="₹2,499" style={themed($pricingDisplayPrice)} />
                <Text text="/year" style={themed($pricingDisplayPeriod)} />
              </View>
              <Text text="Save ₹1,089 (30% off)" style={themed($pricingDisplaySavings)} />
            </View>
          ) : (
            <View style={themed($pricingDisplayMonthly)}>
              <Text text="Monthly Plan" style={themed($pricingDisplayTitle)} />
              <View style={themed($pricingDisplayPriceRow)}>
                <Text text="₹299" style={themed($pricingDisplayPrice)} />
                <Text text="/month" style={themed($pricingDisplayPeriod)} />
              </View>
            </View>
          )}
        </View>

        {/* CTA Button */}
        <TouchableOpacity
          onPress={handleSubscribe}
          style={themed($subscribeButtonFixed)}
        >
          <Text text={`Start Premium - ${selectedPricing === 'yearly' ? 'Yearly' : 'Monthly'}`} style={themed($subscribeButtonTextFixed)} />
        </TouchableOpacity>
      </View>
    </View>
  )
}

// #region Styles

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  gradientCard: {
    borderRadius: 16,
    padding: 16,
  },
  premiumPreviewCard: {
    borderRadius: 20,
    padding: 16,
  },
})

const $centerContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
  justifyContent: 'center',
  alignItems: 'center',
  gap: spacing.md,
})

const $loadingText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.textDim,
  marginTop: 8,
})

const $errorText: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  color: colors.error,
  fontSize: 16,
  textAlign: 'center',
  marginTop: spacing.md,
})

// Top Bar Styles
const $topBar: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  justifyContent: 'flex-end',
  paddingHorizontal: spacing.md,
  paddingBottom: spacing.xs,
  zIndex: 10,
})

const $closeButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: 32,
  height: 32,
  borderRadius: 16,
  backgroundColor: 'rgba(255,255,255,0.1)',
  alignItems: 'center',
  justifyContent: 'center',
})

// Content Container (Fixed, No Scroll)
const $contentContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  paddingTop: spacing.sm,
})

const $headerSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  paddingTop: spacing.xl,
  paddingBottom: spacing.md,
  alignItems: 'center',
})

const $proBadge: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.xs,
  backgroundColor: colors.tint + '20',
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.xs,
  borderRadius: 20,

})

const $proBadgeText: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 14,
  fontWeight: '800',
  color: colors.tint,
  letterSpacing: 0.5,
})

const $headerTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 28,
  fontWeight: 'bold',
  color: colors.text,
  textAlign: 'center',
  marginBottom: spacing.xs,
})

const $headerSubtitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 16,
  color: colors.textDim,
  textAlign: 'center',
  marginBottom: spacing.lg,
})


const $featureCardHeader: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.md,
  marginBottom: spacing.sm,
})

const $featureIconContainer: ThemedStyle<ViewStyle> = () => ({
  width: 56,
  height: 56,
  borderRadius: 28,
  backgroundColor: 'rgba(255,255,255,0.1)',
  alignItems: 'center',
  justifyContent: 'center',
})

const $featureCardTitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 20,
  fontWeight: '700',
  color: colors.text,
  flex: 1,
})

const $featureCardDescription: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 14,
  color: colors.textDim,
  lineHeight: 20,
  marginBottom: spacing.md,
})

const $featureCardFooter: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.xs,
})

const $featureCardAction: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 16,
  fontWeight: '600',
  color: colors.tint,
})

// Preview Section Styles
const $previewSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  marginBottom: spacing.xl,
})

const $previewSectionTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 20,
  fontWeight: '700',
  color: colors.text,
  marginBottom: spacing.md,
  textAlign: 'center',
})

const $previewCardsContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  gap: spacing.md,
})

const $previewCard: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
  borderRadius: 16,
  overflow: 'hidden',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.1)',
  position: 'relative',
  minHeight: 140,
})

const $previewCardOverlay: ThemedStyle<ViewStyle> = ({ colors }) => ({
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(0,0,0,0.7)',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1,
  gap: 8,
})

const $previewCardLockText: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 14,
  fontWeight: '600',
  color: colors.textDim,
})

const $previewCardContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  padding: spacing.md,
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 140,
  gap: spacing.xs,
})

const $previewCardTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 14,
  fontWeight: '600',
  color: colors.text,
  textAlign: 'center',
  marginTop: spacing.xs,
})

const $previewCardSubtitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  color: colors.textDim,
  textAlign: 'center',
})

// Comparison Table Styles
const $comparisonSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
})

const $comparisonTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 16,
  fontWeight: '700',
  color: colors.text,
  marginBottom: spacing.sm,
  textAlign: 'center',
})

const $comparisonTable: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  borderRadius: 12,
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.1)',
  overflow: 'hidden',
})

const $comparisonRow: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  borderBottomWidth: 1,
  borderBottomColor: 'rgba(255,255,255,0.05)',
  paddingVertical: spacing.sm,
  paddingHorizontal: spacing.sm,
})

const $comparisonFeatureColumn: ThemedStyle<ViewStyle> = () => ({
  flex: 1.2,
  alignItems: 'flex-start',
})

const $comparisonFreeColumn: ThemedStyle<ViewStyle> = () => ({
  flex: 0.9,
  alignItems: 'flex-start',
})

const $comparisonPremiumColumn: ThemedStyle<ViewStyle> = () => ({
  flex: 0.9,
  alignItems: 'flex-start',
})

const $comparisonHeaderText: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  fontWeight: '700',
  color: colors.text,
})

const $comparisonFeatureText: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  color: colors.text,
  fontWeight: '500',
})

const $comparisonValueText: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  color: colors.textDim,
})

const $comparisonValueTextPremium: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  color: colors.tint,
  fontWeight: '600',
})

const $ctaCard: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  borderRadius: 16,
  padding: spacing.md,
  backgroundColor: colors.tint + '15',
  marginBottom: spacing.md,
  gap: spacing.sm,
})

const $ctaHeader: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  gap: spacing.sm,
  alignItems: 'center',
})

const $ctaHeaderTextGroup: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  gap: spacing.xxs,
  flex: 1,
})

const $ctaTitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 16,
  fontWeight: '700',
  color: colors.text,
})

const $ctaSubtitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 13,
  color: colors.textDim,
})

const $ctaDescription: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  color: colors.text,
  lineHeight: 18,
})

const $ctaButton: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  marginTop: spacing.xs,
  backgroundColor: '#FFFFFF',
  borderRadius: 10,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: spacing.xs,
  paddingVertical: spacing.sm,
})

const $ctaButtonText: ThemedStyle<TextStyle> = () => ({
  fontSize: 13,
  fontWeight: '700',
  color: '#0B0B0B',
})

// Fixed Bottom Pricing Section Styles
const $fixedPricingSection: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  position: 'absolute',
  bottom: 0,
  left: 0,
  right: 0,
  backgroundColor: colors.background,
  borderTopWidth: 1,
  borderTopColor: 'rgba(255,255,255,0.1)',
  shadowColor: '#000',
  shadowOffset: { width: 0, height: -2 },
  shadowOpacity: 0.2,
  shadowRadius: 8,
  elevation: 12,
  zIndex: 1000,
  paddingHorizontal: spacing.lg,
  paddingTop: spacing.xs,
  paddingBottom: spacing.xs,
})

const $pricingToggleContainer: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  flexDirection: 'row',
  backgroundColor: colors.background + '80',
  borderRadius: 10,
  padding: 3,
  marginBottom: spacing.sm,
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.1)',
})

const $pricingToggle: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
  paddingVertical: spacing.xs,
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 7,
  position: 'relative',
})

const $pricingToggleActive: ThemedStyle<ViewStyle> = ({ colors }) => ({
  backgroundColor: colors.tint,
})

const $pricingToggleText: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  fontWeight: '600',
  color: colors.textDim,
})

const $pricingToggleTextActive: ThemedStyle<TextStyle> = () => ({
  color: '#FFFFFF',
})

const $pricingToggleBadge: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  position: 'absolute',
  top: -6,
  right: 2,
  backgroundColor: '#FF6B6B',
  borderRadius: 6,
  paddingHorizontal: 4,
  paddingVertical: 1,
})

const $pricingToggleBadgeText: ThemedStyle<TextStyle> = () => ({
  fontSize: 8,
  fontWeight: '700',
  color: '#FFFFFF',
})

const $pricingCardsContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.lg,
})

const $pricingCardYearly: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  borderRadius: 20,
  padding: spacing.xl,
  backgroundColor: colors.tint + '15',
  borderWidth: 2,
  borderColor: colors.tint,
  alignItems: 'center',
})

const $pricingCardMonthly: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  borderRadius: 20,
  padding: spacing.xl,
  backgroundColor: colors.background,
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.1)',
  alignItems: 'center',
})

const $pricingCardHeader: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.sm,
  marginBottom: spacing.sm,
})

const $pricingCardTitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 18,
  fontWeight: '700',
  color: colors.text,
})

const $pricingCardBadge: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.tint,
  borderRadius: 12,
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
})

const $pricingCardBadgeText: ThemedStyle<TextStyle> = () => ({
  fontSize: 12,
  fontWeight: '700',
  color: '#FFFFFF',
})

const $pricingCardPrice: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 36,
  fontWeight: '800',
  color: colors.text,
  marginTop: spacing.sm,
  marginBottom: spacing.xs,
})

const $pricingCardPeriod: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 14,
  color: colors.textDim,
  marginBottom: spacing.xs,
})

const $pricingCardSavings: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 14,
  color: colors.tint,
  fontWeight: '600',
})

const $subscribeButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.tint,
  borderRadius: 16,
  paddingVertical: spacing.md,
  paddingHorizontal: spacing.lg,
  alignItems: 'center',
  justifyContent: 'center',
  marginBottom: spacing.md,
  shadowColor: colors.tint,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 8,
  elevation: 8,
})

const $subscribeButtonText: ThemedStyle<TextStyle> = () => ({
  fontSize: 16,
  fontWeight: '700',
  color: '#FFFFFF',
})

const $continueFreeButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: spacing.sm,
})

const $continueFreeButtonText: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 14,
  color: colors.textDim,
  fontWeight: '500',
})

// Pricing Display Styles (Fixed Bottom)
const $pricingDisplayContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.sm,
})

const $pricingDisplayYearly: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  borderRadius: 10,
  paddingVertical: spacing.xs,
  paddingHorizontal: spacing.sm,
  backgroundColor: colors.tint + '15',
  borderWidth: 1.5,
  borderColor: colors.tint,
  alignItems: 'center',
})

const $pricingDisplayMonthly: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  borderRadius: 12,
  padding: spacing.sm,
  backgroundColor: colors.background,
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.1)',
  alignItems: 'center',
})

const $pricingDisplayHeader: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.xs,
  marginBottom: 2,
})

const $pricingDisplayTitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  fontWeight: '700',
  color: colors.text,
})

const $pricingDisplayBadge: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  backgroundColor: colors.tint,
  borderRadius: 6,
  paddingHorizontal: 4,
  paddingVertical: 1,
})

const $pricingDisplayBadgeText: ThemedStyle<TextStyle> = () => ({
  fontSize: 8,
  fontWeight: '700',
  color: '#FFFFFF',
})

const $pricingDisplayPriceRow: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'baseline',
  gap: spacing.xs,
  marginBottom: 1,
})

const $pricingDisplayPrice: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 22,
  fontWeight: '800',
  color: colors.text,
  lineHeight: 26,
})

const $pricingDisplayPeriod: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  color: colors.textDim,
  fontWeight: '500',
})

const $pricingDisplaySavings: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 10,
  color: colors.tint,
  fontWeight: '600',
  marginTop: 1,
})

const $subscribeButtonFixed: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.tint,
  borderRadius: 12,
  paddingVertical: spacing.sm,
  paddingHorizontal: spacing.lg,
  alignItems: 'center',
  justifyContent: 'center',
  marginBottom: spacing.xs,
  shadowColor: colors.tint,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.3,
  shadowRadius: 4,
  elevation: 4,
})

const $subscribeButtonTextFixed: ThemedStyle<TextStyle> = () => ({
  fontSize: 14,
  fontWeight: '700',
  color: '#FFFFFF',
})

const $targetsShowcase: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  marginTop: spacing.lg,
  marginBottom: spacing.lg,
})

const $showcaseTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 18,
  fontWeight: '600',
  color: colors.text,
  marginBottom: spacing.md,
})

const $showcaseGrid: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  gap: spacing.md,
})

const $showcaseItem: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
  alignItems: 'center',
  gap: spacing.xs,
})

const $showcaseIconContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: 64,
  height: 64,
  borderRadius: 32,
  backgroundColor: 'rgba(255,255,255,0.15)',
  alignItems: 'center',
  justifyContent: 'center',
  marginBottom: spacing.sm,
})

const $showcaseValue: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 20,
  fontWeight: 'bold',
  color: colors.text,
  paddingTop: spacing.xs,
  lineHeight: 26,
  textAlign: 'center',
  textTransform: 'capitalize',
})

const $showcaseLabel: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 13,
  color: colors.textDim,
  fontWeight: '500',
})

const $preferencesSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  marginBottom: spacing.xxxs,
})

const $preferenceCard: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  borderRadius: 16,
  padding: spacing.md,
  marginBottom: spacing.md,
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.08)',
})

const $preferenceRow: ThemedStyle<ViewStyle> = () => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
})

const $preferenceInfo: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
  gap: spacing.xs,
})

const $preferenceHeader: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.sm,
  marginBottom: spacing.sm,
})

const $preferenceLabel: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 14,
  color: colors.textDim,
  fontWeight: '500',
})

const $preferenceValue: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 18,
  fontWeight: '600',
  color: colors.text,
  textTransform: 'capitalize',
})

const $tagsContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: spacing.xs,
})

const $musicTag: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.tint + '30',
  paddingHorizontal: spacing.md,
  paddingVertical: spacing.xs,
  borderRadius: 20,
  borderWidth: 1,
  borderColor: colors.tint + '50',
})

const $musicTagText: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 13,
  color: colors.text,
  fontWeight: '600',
  textTransform: 'capitalize',
})

const $statsGrid: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  gap: spacing.md,
})

const $statCard: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flex: 1,
  borderRadius: 16,
  padding: spacing.md,
  alignItems: 'center',
  gap: spacing.xs,
})

const $statValue: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 24,
  fontWeight: 'bold',
  color: colors.text,
})

const $statLabel: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  color: colors.text,
  fontWeight: '500',
  textAlign: 'center',
})

const $buttonContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  marginBottom: spacing.md,
  marginTop:spacing.md,
})

const $planButton: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: spacing.sm,
  paddingVertical: spacing.md,
  borderRadius: 16,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 8,
  elevation: 8,
})

const $planButtonText: ThemedStyle<TextStyle> = () => ({
  fontSize: 16,
  fontWeight: '600',
  color: '#FFFFFF',
})

// Drawer Styles
const $drawerOverlay: ThemedStyle<ViewStyle> = () => ({
  flex: 1,
  justifyContent: 'flex-end',
})

const $drawerBackdrop: ThemedStyle<ViewStyle> = () => ({
  flex: 1,
  backgroundColor: 'rgba(0,0,0,0.5)',
})

const $drawerContainer: ThemedStyle<ViewStyle> = ({ colors }) => ({
  backgroundColor: colors.background,
  borderTopLeftRadius: 24,
  borderTopRightRadius: 24,
  maxHeight: '80%',
})

const $drawerHandle: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  width: 40,
  height: 4,
  backgroundColor: colors.textDim,
  borderRadius: 2,
  alignSelf: 'center',
  marginTop: spacing.sm,
  marginBottom: spacing.md,
})

const $drawerHeader: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  paddingHorizontal: spacing.lg,
  paddingBottom: spacing.md,
  borderBottomWidth: 1,
  borderBottomColor: 'rgba(255,255,255,0.1)',
})

const $drawerTitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 20,
  fontWeight: '600',
  color: colors.text,
})

const $drawerScroll: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  paddingTop: spacing.md,
})

// Locked Card Styles
const $lockedCard: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
  borderRadius: 16,
  overflow: 'hidden',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.1)',
})

const $lockedHeader: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: spacing.md,
})

const $lockedTitleContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.sm,
})

const $lockedTitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 16,
  fontWeight: '600',
  color: colors.textDim,
})

const $lockBadge: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.palette.neutral300,
  borderRadius: 12,
  padding: spacing.xs,
  paddingHorizontal: spacing.sm,
})

const $lockedContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'center',
  paddingVertical: spacing.lg,
  gap: spacing.sm,
})

const $lockedText: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 14,
  color: colors.textDim,
  fontWeight: '500',
  textAlign: 'center',
})

const $lockedSubtext: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  color: colors.textDim,
  opacity: 0.7,
})

// Available Card Styles
const $availableCard: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
  borderRadius: 16,
  overflow: 'hidden',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.15)',
})

const $availableHeader: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.sm,
  marginBottom: spacing.sm,
})

const $availableTitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 16,
  fontWeight: '600',
  color: colors.text,
})

const $availableContent: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 14,
  color: colors.text,
  marginBottom: spacing.sm,
})

const $availableBadge: ThemedStyle<ViewStyle> = ({ spacing, colors }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.xs,
  alignSelf: 'flex-start',
  backgroundColor: colors.tint + '20',
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
  borderRadius: 12,
})

const $availableBadgeText: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  color: colors.tint,
  fontWeight: '600',
})

const $availableSubtext: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 12,
  color: colors.textDim,
  marginTop: spacing.xs,
})

const $stepList: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginTop: spacing.sm,
  gap: spacing.sm,
})

const $stepListItem: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  flexDirection: 'row',
  alignItems: 'flex-start',
  gap: spacing.sm,
})

const $stepBullet: ThemedStyle<ViewStyle> = ({ colors }) => ({
  width: 28,
  height: 28,
  borderRadius: 14,
  backgroundColor: colors.tint + '20',
  alignItems: 'center',
  justifyContent: 'center',
})

const $stepBulletText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.tint,
  fontWeight: '700',
  fontSize: 12,
})

const $stepText: ThemedStyle<TextStyle> = ({ colors }) => ({
  flex: 1,
  color: colors.text,
  fontSize: 14,
  lineHeight: 20,
})

const $betaBadge: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.xs,
  alignSelf: 'flex-start',
  marginTop: spacing.md,
  backgroundColor: colors.tint + '15',
  paddingHorizontal: spacing.sm,
  paddingVertical: spacing.xs,
  borderRadius: 12,
})

const $betaBadgeText: ThemedStyle<TextStyle> = ({ colors }) => ({
  color: colors.tint,
  fontSize: 12,
  fontWeight: '600',
})

const $exploreStylesSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  marginTop: spacing.xl,
  marginBottom: spacing.lg,
})

const $exploreStylesTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 24,
  fontWeight: 'bold',
  color: colors.text,
  marginBottom: spacing.md,
  textAlign: 'center',
})

const $danceStyleGrid: ThemedStyle<ViewStyle> = () => ({
  flex: 0,
})

// #endregion
