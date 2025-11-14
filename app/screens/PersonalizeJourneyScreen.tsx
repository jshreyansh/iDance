import React, { useEffect, useState } from 'react'
import { View, ScrollView, ActivityIndicator, StyleSheet, TouchableOpacity, Modal, Alert, Linking, Platform } from 'react-native'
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
import { Header } from '@/components/Header'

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

export const PersonalizeJourneyScreen: React.FC = () => {
  const { theme, themed } = useAppTheme()
  const insets = useSafeAreaInsets()
  const navigation = useNavigation()
  const [loading, setLoading] = useState(true)
  const [onboardingData, setOnboardingData] = useState<UserOnboardingData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showPlanDrawer, setShowPlanDrawer] = useState(false)

  // Refresh data when screen comes into focus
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

  const openWhatsApp = () => {
    const message = "Hey Dance Buddy user here. Looking to get my personalized dance plan ?"
    const encodedMessage = encodeURIComponent(message)
    const whatsappUrl = Platform.OS === 'web' 
      ? `https://wa.me/14259519883?text=${encodedMessage}`
      : `whatsapp://send?phone=14259519883&text=${encodedMessage}`
    
    Linking.openURL(whatsappUrl).catch((err) => {
      console.error('Error opening WhatsApp:', err)
      Alert.alert(
        'WhatsApp not available',
        'Please install WhatsApp or contact us at +1 (425) 951-9883'
      )
    })
  }

  const openMessages = () => {
    const message = "Hey Dance Buddy user here. Looking to get my personalized dance plan ?"
    const encodedMessage = encodeURIComponent(message)
    const phoneNumber = '14259519883'
    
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

  const showBetaAccessAlert = () => {
    Alert.alert(
      'Premium Content',
      'For premium users, pay $5 subscription, or contact us on WhatsApp or Messages to get a free subscription.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Pay Subscription $5',
          style: 'default',
          onPress: handleSubscriptionPayment,
        },
        {
          text: 'Contact on WhatsApp',
          style: 'default',
          onPress: openWhatsApp,
        },
        {
          text: 'Contact on Messages',
          style: 'default',
          onPress: openMessages,
        },
      ]
    )
  }

  const handleSeeMyPlan = () => {
    if (!isOnboardingComplete()) {
      Alert.alert(
        'Complete Your Profile',
        'To see your personalized plan, please complete your onboarding information.',
        [
          {
            text: 'Cancel',
            style: 'cancel'
          },
          {
            text: 'Complete Now',
            onPress: () => {
              if (onboardingData) {
                const resumeStep = getResumeStep(onboardingData)
                ;(navigation as any).navigate('CompleteOnboarding', {
                  resumeStep,
                  returnTo: 'MyPlan'
                })
              }
            }
          }
        ]
      )
    } else {
      setShowPlanDrawer(true)
    }
  }

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
        <Header 
          title="Personalize Journey" 
          leftIcon="back" 
          onLeftPress={() => navigation.goBack()}
        />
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
        <Header 
          title="Personalize Journey" 
          leftIcon="back" 
          onLeftPress={() => navigation.goBack()}
        />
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
        <Header 
          title="Personalize Journey" 
          leftIcon="back" 
          onLeftPress={() => navigation.goBack()}
        />
        <View style={themed($centerContainer)}>
          <Text text="No plan data available" style={themed($errorText)} />
        </View>
      </View>
    )
  }

  const plan = onboardingData.personalizedPlan

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Header 
        title="Personalize Journey" 
        leftIcon="back" 
        onLeftPress={() => navigation.goBack()}
      />
      
      {/* Scrollable Content */}
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={[themed($scrollContent), { paddingTop: 20 }]}
        showsVerticalScrollIndicator={true}
        bounces={true}
      >
        {/* Comfort Level & Time Commitment Section */}
        {(onboardingData.comfortLevel || onboardingData.timeCommitment) && (
          <View style={themed($targetsShowcase)}>
            <LinearGradient
              colors={[theme.colors.tint + '40', theme.colors.tint + '20']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.gradientCard}
            >
              <View style={themed($showcaseGrid)}>
                {onboardingData.comfortLevel && (
                  <View style={themed($showcaseItem)}>
                    <View style={themed($showcaseIconContainer)}>
                      <MaterialIcons name="speed" size={32} color={theme.colors.tint} />
                    </View>
                    <Text 
                      text={onboardingData.comfortLevel.replace(/_/g, ' ')} 
                      style={themed($showcaseValue)} 
                      numberOfLines={2}
                    />
                    <Text text="Dance Level" style={themed($showcaseLabel)} />
                  </View>
                )}
                {onboardingData.timeCommitment && (
                  <View style={themed($showcaseItem)}>
                    <View style={themed($showcaseIconContainer)}>
                      <MaterialIcons name="schedule" size={32} color={theme.colors.tint} />
                    </View>
                    <Text 
                      text={`${onboardingData.timeCommitment.replace(/_/g, ' ').replace('min', '').replace('_plus', '+')} min/day`} 
                      style={themed($showcaseValue)} 
                      numberOfLines={1}
                    />
                    <Text text="Time Commitment" style={themed($showcaseLabel)} />
                  </View>
                )}
              </View>
            </LinearGradient>
          </View>
        )}

        {/* Preferences Section */}
        <View style={themed($preferencesSection)}>
          {/* Music Preferences */}
          {onboardingData.musicPreferences && onboardingData.musicPreferences.length > 0 && (
            <LinearGradient
              colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.04)']}
              style={themed($preferenceCard)}
            >
              <View style={themed($preferenceHeader)}>
                <MaterialIcons name="music-note" size={24} color={theme.colors.tint} />
                <Text text="Preferred Music Style:" style={themed($preferenceLabel)} />
              </View>
              <View style={themed($tagsContainer)}>
                {onboardingData.musicPreferences.slice(0, 3).map((pref, index) => (
                  <View key={index} style={themed($musicTag)}>
                    <Text text={pref.replace(/_/g, ' ')} style={themed($musicTagText)} />
                  </View>
                ))}
              </View>
            </LinearGradient>
          )}

          {/* Goals */}
          {onboardingData.goals && onboardingData.goals.length > 0 && (
            <LinearGradient
              colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.04)']}
              style={themed($preferenceCard)}
            >
              <View style={themed($preferenceHeader)}>
                <MaterialIcons name="flag" size={24} color={theme.colors.tint} />
                <Text text="Target Goals:" style={themed($preferenceLabel)} />
              </View>
              <View style={themed($tagsContainer)}>
                {onboardingData.goals.map((goal, index) => (
                  <View key={index} style={themed($musicTag)}>
                    <Text text={goal.replace(/_/g, ' ')} style={themed($musicTagText)} />
                  </View>
                ))}
              </View>
            </LinearGradient>
          )}

          {/* Obstacles */}
          {onboardingData.obstacles && onboardingData.obstacles.length > 0 && (
            <LinearGradient
              colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.04)']}
              style={themed($preferenceCard)}
            >
              <View style={themed($preferenceHeader)}>
                <MaterialIcons name="block" size={24} color={theme.colors.tint} />
                <Text text="Challenges:" style={themed($preferenceLabel)} />
              </View>
              <View style={themed($tagsContainer)}>
                {onboardingData.obstacles.map((obstacle, index) => (
                  <View key={index} style={themed($musicTag)}>
                    <Text text={obstacle.replace(/_/g, ' ')} style={themed($musicTagText)} />
                  </View>
                ))}
              </View>
            </LinearGradient>
          )}

          {/* Fitness Track */}
          {plan?.fitnessTrack && (
            <View style={themed($statsGrid)}>
              <LinearGradient
                colors={[theme.colors.palette.accent500 + '60', theme.colors.palette.accent500 + '30']}
                style={themed($statCard)}
              >
                <MaterialIcons name="fitness-center" size={28} color={theme.colors.text} />
                <Text text="Fitness Mode" style={themed($statLabel)} />
              </LinearGradient>
            </View>
          )}
        </View>

        {/* See My Plan Button */}
        <View style={themed($buttonContainer)}>
          <TouchableOpacity
            onPress={handleSeeMyPlan}
            activeOpacity={0.9}
          >
            <LinearGradient
              colors={[theme.colors.tint, theme.colors.tint + 'DD']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={themed($planButton)}
            >
              <Text text="See My Plan" style={themed($planButtonText)} />
              <MaterialIcons name="arrow-forward" size={20} color="#FFFFFF" />
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Bottom Drawer Modal */}
      <Modal
        visible={showPlanDrawer}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPlanDrawer(false)}
      >
        <View style={themed($drawerOverlay)}>
          <TouchableOpacity 
            style={themed($drawerBackdrop)} 
            activeOpacity={1}
            onPress={() => setShowPlanDrawer(false)}
          />
          <View style={[themed($drawerContainer), { paddingBottom: insets.bottom + 20 }]}>
            {/* Drawer Handle */}
            <View style={themed($drawerHandle)} />
            
            {/* Drawer Header */}
            <View style={themed($drawerHeader)}>
              <Text text="Day 1 Plan" style={themed($drawerTitle)} />
              <TouchableOpacity onPress={() => setShowPlanDrawer(false)}>
                <MaterialIcons name="close" size={24} color={theme.colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView 
              style={themed($drawerScroll)}
              showsVerticalScrollIndicator={false}
            >
              {/* Steps to Learn */}
              {plan?.stepsToLearn && plan.stepsToLearn.length > 0 && (
                <TouchableOpacity
                  style={themed($availableCard)}
                  onPress={showBetaAccessAlert}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={['rgba(255,255,255,0.06)', 'rgba(255,255,255,0.02)']}
                    style={styles.gradientCard}
                  >
                    <View style={themed($availableHeader)}>
                      <MaterialIcons name="list" size={20} color={theme.colors.tint} />
                      <Text text="Steps to Learn" style={themed($availableTitle)} />
                    </View>
                    <View style={themed($stepList)}>
                      {plan.stepsToLearn.map((step, index) => (
                        <View key={index} style={themed($stepListItem)}>
                          <View style={themed($stepBullet)}>
                            <Text text={`${index + 1}`} style={themed($stepBulletText)} />
                          </View>
                          <Text text={step} style={themed($stepText)} />
                        </View>
                      ))}
                    </View>
                  </LinearGradient>
                </TouchableOpacity>
              )}

              {plan?.miniChoreo && (
                <TouchableOpacity
                  style={themed($availableCard)}
                  onPress={showBetaAccessAlert}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={['rgba(255,255,255,0.06)', 'rgba(255,255,255,0.02)']}
                    style={styles.gradientCard}
                  >
                    <View style={themed($availableHeader)}>
                      <MaterialIcons name="music-video" size={20} color={theme.colors.tint} />
                      <Text text="Mini Choreography" style={themed($availableTitle)} />
                    </View>
                    <Text text={plan.miniChoreo} style={themed($availableContent)} />
                    <Text
                      text="Complete the steps above to unlock the guided choreography video."
                      style={themed($availableSubtext)}
                    />
                  </LinearGradient>
                </TouchableOpacity>
              )}

              {plan?.fitnessTrack && (
                <TouchableOpacity
                  style={themed($availableCard)}
                  onPress={showBetaAccessAlert}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={[theme.colors.tint + '30', theme.colors.tint + '15']}
                    style={styles.gradientCard}
                  >
                    <View style={themed($availableHeader)}>
                      <MaterialIcons name="fitness-center" size={20} color={theme.colors.tint} />
                      <Text text="Fitness Track" style={themed($availableTitle)} />
                    </View>
                    <Text text={plan.fitnessTrack} style={themed($availableContent)} />
                    <View style={themed($betaBadge)}>
                      <MaterialIcons name="info" size={16} color={theme.colors.tint} />
                      <Text text="Tap to preview (Beta)" style={themed($betaBadgeText)} />
                    </View>
                  </LinearGradient>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  )
}

// Styles (same as MyPlanScreen)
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

const $targetsShowcase: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  marginTop: spacing.lg,
  marginBottom: spacing.lg,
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

const $statLabel: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 12,
  color: colors.text,
  fontWeight: '500',
  textAlign: 'center',
})

const $buttonContainer: ThemedStyle<ViewStyle> = ({ spacing }) => ({
  paddingHorizontal: spacing.lg,
  marginBottom: spacing.md,
  marginTop: spacing.md,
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

