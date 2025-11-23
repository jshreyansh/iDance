import React, { useEffect, useState } from 'react'
import { View, ScrollView, ActivityIndicator, StyleSheet, TouchableOpacity, Alert, Linking, Platform, Dimensions } from 'react-native'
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

  // Refresh data when screen comes into focus (e.g., after completing onboarding)
  useFocusEffect(
    React.useCallback(() => {
      fetchUserData()
    }, [])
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

const PLAN_CONTACT_NUMBER = '918770026706'

const openWhatsApp = () => {
    const whatsappUrl = 'https://chat.whatsapp.com/HaD1yUlJYY6BpLVDQtvsCu'
    
    Linking.openURL(whatsappUrl).catch((err) => {
      console.error('Error opening WhatsApp:', err)
      Alert.alert(
        'WhatsApp not available',
        'Please install WhatsApp to join our community group.'
      )
    })
  }

  const openMessages = () => {
    const message = "Hey Dance Buddy user here. Looking to get my personalized dance plan ?"
    const encodedMessage = encodeURIComponent(message)
    const phoneNumber = '14259519883'
    
    // Use sms: URL scheme for Messages/SMS
    const smsUrl = Platform.OS === 'ios'
      ? `sms:${phoneNumber}&body=${encodedMessage}`
      : `sms:${phoneNumber}?body=${encodedMessage}`
    
    Linking.openURL(smsUrl).catch((err) => {
      console.error('Error opening Messages:', err)
      Alert.alert(
        'Messages not available',
        'Please contact us at +1 (425) 951-9883'
      )
    })
  }

const getPlanMessage = (planName: string) =>
  encodeURIComponent(`Hey! I'm interested in the ${planName} plan on Dance Buddy.`)

const contactViaWhatsApp = (planName: string) => {
  const message = getPlanMessage(planName)
  const whatsappUrl = `whatsapp://send?phone=${PLAN_CONTACT_NUMBER}&text=${message}`

  Linking.openURL(whatsappUrl).catch((error) => {
    console.warn('WhatsApp contact failed:', error)
    Alert.alert('WhatsApp unavailable', 'Trying to open SMS instead.', [
      {
        text: 'OK',
        onPress: () => contactViaSMS(planName),
      },
    ])
  })
}

const contactViaSMS = (planName: string) => {
  const message = getPlanMessage(planName)
  const smsUrl =
    Platform.OS === 'ios'
      ? `sms:${PLAN_CONTACT_NUMBER}&body=${message}`
      : `sms:${PLAN_CONTACT_NUMBER}?body=${message}`

  Linking.openURL(smsUrl).catch((smsError) => {
    console.error('SMS contact failed:', smsError)
    Alert.alert('Unable to contact', 'Please reach us at +91 87700 26706')
  })
}

const promptContactOptions = (planName: string) => {
  Alert.alert(
    'Claim Your Free Access Now',
    'Just one message unlocks your free plan',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'WhatsApp', onPress: () => contactViaWhatsApp(planName) },
      { text: 'Text Message', onPress: () => contactViaSMS(planName) },
    ],
    { cancelable: true }
  )
}

  const handleSubscriptionPayment = () => {
    Alert.alert(
      'Creator Subscription',
      'Subscribe for $5/month to unlock all dance styles and premium content.',
      [
        {
          text: 'Cancel',
          style: 'cancel'
        },
        {
          text: 'Subscribe',
          onPress: () => {
            Alert.alert(
              'Payment',
              'Payment integration coming soon. Please contact us on WhatsApp for now.',
              [
                {
                  text: 'OK',
                  onPress: openWhatsApp
                }
              ]
            )
          }
        }
      ]
    )
  }

  const handlePersonalizeJourney = () => {
    (navigation as any).navigate('PersonalizeJourney')
  }

  const handleDanceLibrary = () => {
    (navigation as any).navigate('DanceLibraryPro')
  }

const handleShaadiChoreography = () => {
  promptContactOptions('For Shaadi')
}

const handleEventsChoreography = () => {
  promptContactOptions('For Events')
}

const handlePersonalPlan = () => {
  promptContactOptions('For You')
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

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Scrollable Content */}
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={[themed($scrollContent), { paddingTop: insets.top + 20 }]}
        showsVerticalScrollIndicator={true}
        bounces={true}
      >
        {/* Header Section */}
        <View style={themed($headerSection)}>
          <View style={themed($proBadge)}>
            <MaterialIcons name="workspace-premium" size={20} color={theme.colors.tint} />
            <Text text="Premium" style={themed($proBadgeText)} />
          </View>
     
        </View>

        {/* Plans Carousel Section */}
        <View style={themed($carouselSection)}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={Dimensions.get('window').width * 0.51 + 16}
            snapToAlignment="start"
            decelerationRate="fast"
            pagingEnabled={false}
            contentContainerStyle={themed($carouselContainer)}
          >
            {/* Personal Plan Card */}
            <TouchableOpacity
              onPress={handlePersonalPlan}
              activeOpacity={0.9}
              style={themed($carouselCard)}
            >
              <View style={themed($carouselCardGradient)}>
                <View style={themed($carouselCardContent)}>
                  <Text text="For You" style={themed($carouselCardTitle)} numberOfLines={2} />
                  <View style={themed($carouselCardPricing)}>
                    <Text text="$5.00" style={themed($carouselCardPrice)} />
                    <Text text="₹400" style={themed($carouselCardPriceInr)} />
                  </View>
                  <Text text="Get your customized dance plan" style={themed($carouselCardDescription)} numberOfLines={3} />
                </View>
                <TouchableOpacity
                  onPress={handlePersonalPlan}
                  activeOpacity={0.9}
                  style={themed($carouselCardButton)}
                >
                  <Text text="Get Started" style={themed($carouselCardButtonText)} />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>

            {/* Shaadi Choreography Card */}
            <TouchableOpacity
              onPress={handleShaadiChoreography}
              activeOpacity={0.9}
              style={themed($carouselCard)}
            >
              <View style={themed($carouselCardGradient)}>
                <View style={themed($carouselCardContent)}>
                  <Text text="For Shaadi" style={themed($carouselCardTitle)} numberOfLines={2} />
                  <View style={themed($carouselCardPricing)}>
                    <Text text="$60.00" style={themed($carouselCardPrice)} />
                    <Text text="₹5,000" style={themed($carouselCardPriceInr)} />
                  </View>
                  <Text text="Customized wedding dance choreography" style={themed($carouselCardDescription)} numberOfLines={3} />
                </View>
                <TouchableOpacity
                  onPress={handleShaadiChoreography}
                  activeOpacity={0.9}
                  style={themed($carouselCardButton)}
                >
                  <Text text="Get Started" style={themed($carouselCardButtonText)} />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>

            {/* Events Choreography Card */}
            <TouchableOpacity
              onPress={handleEventsChoreography}
              activeOpacity={0.9}
              style={themed($carouselCard)}
            >
              <View style={themed($carouselCardGradient)}>
                <View style={themed($carouselCardContent)}>
                  <Text text="For Events" style={themed($carouselCardTitle)} numberOfLines={2} />
                  <View style={themed($carouselCardPricing)}>
                    <Text text="$20.00" style={themed($carouselCardPrice)} />
                    <Text text="₹1,600" style={themed($carouselCardPriceInr)} />
                  </View>
                  <Text text="Perfect choreography for special events" style={themed($carouselCardDescription)} numberOfLines={3} />
                </View>
                <TouchableOpacity
                  onPress={handleEventsChoreography}
                  activeOpacity={0.9}
                  style={themed($carouselCardButton)}
                >
                  <Text text="Get Started" style={themed($carouselCardButtonText)} />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Feature Cards */}
        <View style={themed($featureCardsContainer)}>
          {/* Personalize Dance Journey Card */}
          <TouchableOpacity
            onPress={handlePersonalizeJourney}
            activeOpacity={0.9}
            style={themed($featureCard)}
          >
            <LinearGradient
              colors={[theme.colors.tint + '20', theme.colors.tint + '10']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.gradientCard}
            >
              <View style={themed($featureCardHeader)}>
                <View style={themed($featureIconContainer)}>
                  <MaterialIcons name="auto-awesome" size={32} color={theme.colors.tint} />
                </View>
                <Text text="Personalize Dance Journey" style={themed($featureCardTitle)} />
              </View>
              <Text text="Get your customized dance plan based on your goals, preferences, and skill level" style={themed($featureCardDescription)} />
              <View style={themed($featureCardFooter)}>
                <Text text="View Plan" style={themed($featureCardAction)} />
                <MaterialIcons name="arrow-forward" size={20} color={theme.colors.tint} />
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Dance Library Card */}
          <TouchableOpacity
            onPress={handleDanceLibrary}
            activeOpacity={0.9}
            style={themed($featureCard)}
          >
            <LinearGradient
              colors={[theme.colors.palette.accent500 + '20', theme.colors.palette.accent500 + '10']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.gradientCard}
            >
              <View style={themed($featureCardHeader)}>
                <View style={themed($featureIconContainer)}>
                  <MaterialIcons name="library-music" size={32} color={theme.colors.palette.accent500} />
                </View>
                <Text text="Dance Library" style={themed($featureCardTitle)} />
              </View>
              <Text text="Explore all dance styles, learn choreography, and discover new moves" style={themed($featureCardDescription)} />
              <View style={themed($featureCardFooter)}>
                <Text text="Explore Styles" style={themed($featureCardAction)} />
                <MaterialIcons name="arrow-forward" size={20} color={theme.colors.palette.accent500} />
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </ScrollView>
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

const $scrollContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingBottom: 140,
  flexGrow: 1,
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
  fontSize: 12,
  fontWeight: '800',
  color: colors.tint,
  letterSpacing: 1,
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

const $featureCardsContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  gap: spacing.md,
  marginBottom: spacing.lg,
})

const $featureCard: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginBottom: spacing.md,
  borderRadius: 20,
  overflow: 'hidden',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.1)',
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

const $carouselSection: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  marginTop: spacing.md,
  marginBottom: spacing.lg,
})

const $carouselContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  paddingRight: spacing.xl,
})

const $carouselCard: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  width: Dimensions.get('window').width * 0.51,
  marginRight: spacing.md,
  borderRadius: 20,
  overflow: 'hidden',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.1)',
  backgroundColor: '#000000',
})

const $carouselCardGradient: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  borderRadius: 20,
  paddingHorizontal: spacing.lg,
  paddingTop: spacing.lg,
  paddingBottom: spacing.lg,
  flexDirection: 'column',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  height: 320,
  backgroundColor: '#000000',
  width: '100%',
})

const $carouselCardContent: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'flex-start',
  width: '100%',
  flex: 1,
  minHeight: 200,
})

const $carouselCardTitle: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 18,
  fontWeight: '700',
  color: colors.text,
  marginBottom: spacing.md,
  textAlign: 'left',
  width: '100%',
  height: 48,
  lineHeight: 24,
})

const $carouselCardPricing: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  alignItems: 'flex-start',
  width: '100%',
  marginBottom: spacing.md,
  gap: spacing.xs,
  height: 62,
  justifyContent: 'flex-start',
})

const $carouselCardPrice: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 32,
  fontWeight: '800',
  color: colors.text,
  textAlign: 'left',
  lineHeight: 38,
  height: 38,
})

const $carouselCardPriceInr: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 16,
  fontWeight: '600',
  color: colors.textDim,
  textAlign: 'left',
  lineHeight: 20,
  height: 20,
})

const $carouselCardDescription: ThemedStyle<TextStyle> = ({ colors, spacing }) => ({
  fontSize: 14,
  color: colors.textDim,
  textAlign: 'left',
  lineHeight: 20,
  width: '100%',
  height: 80,
  marginTop: spacing.xs,
})

const $carouselCardButton: ThemedStyle<ViewStyle> = ({ colors, spacing }) => ({
  backgroundColor: colors.tint,
  paddingHorizontal: spacing.lg,
  paddingVertical: spacing.md,
  borderRadius: 12,
  width: '100%',
  alignItems: 'center',
  justifyContent: 'center',
})

const $carouselCardButtonText: ThemedStyle<TextStyle> = () => ({
  fontSize: 16,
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
