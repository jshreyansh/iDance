import React, { useEffect, useState, useRef } from 'react'
import { View, ScrollView, ActivityIndicator, StyleSheet, TouchableOpacity, Modal, Alert } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation, useFocusEffect } from '@react-navigation/native'
import { LinearGradient } from 'expo-linear-gradient'
import { Text } from '@/components/Text'
import { Button } from '@/components/Button'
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
  const [showPlanDrawer, setShowPlanDrawer] = useState(false)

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
    // Step 0: Welcome (skip - user is already authenticated)
    // Step 1: Goals
    if (!data.goals?.length) return 1
    // Step 2: Social Proof (always show, but can skip)
    // Step 3: Obstacles
    if (!data.obstacles?.length) return 3
    // Step 4: Comfort Level
    if (!data.comfortLevel) return 4
    // Step 5: Music Genre
    if (!data.musicPreferences?.length) return 5
    // Step 6: Time Commitment
    if (!data.timeCommitment) return 6
    // Step 7: Commitment
    // Step 8: Loading
    // Step 9: Day1Plan
    // If all required fields are present, start from Commitment (step 7)
    return 7
  }

  const showBetaAccessAlert = () => {
    Alert.alert(
      'Available to beta users only',
      '(Bonus: continue your 7-day streak to unlock)',
      [
        {
          text: 'Got it',
          style: 'default',
        },
      ]
    )
  }

  const handleSeeMyPlan = () => {
    if (!isOnboardingComplete()) {
      // Show modal prompting to complete onboarding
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
      // Show plan drawer as normal
      setShowPlanDrawer(true)
    }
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
        contentContainerStyle={[themed($scrollContent), { paddingTop: insets.top }]}
        showsVerticalScrollIndicator={true}
        bounces={true}
      >
        {/* Header Section */}
        <View style={themed($headerSection)}>
          <Text text="Personalized Dance Journey" style={themed($headerTitle)} />
        </View>

        {/* Comfort Level & Time Commitment Section */}
        {(onboardingData.comfortLevel || onboardingData.timeCommitment) && (
          <View style={themed($targetsShowcase)}>
            <LinearGradient
              colors={[theme.colors.tint + '40', theme.colors.tint + '20']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.gradientCard}
            >
              {/* <Text text="Your Profile" style={themed($showcaseTitle)} /> */}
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

        {/* Preferences Section - Styled like screenshot */}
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

        {/* See My Plan Button - At Bottom */}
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
              {/* Steps to Learn - Locked */}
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
                    {/* <View style={themed($betaBadge)}>
                      <MaterialIcons name="info" size={16} color={theme.colors.tint} />
                      <Text text="Tap to preview (Beta)" style={themed($betaBadgeText)} />
                    </View> */}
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
                    {/* <View style={themed($betaBadge)}>
                      <MaterialIcons name="info" size={16} color={theme.colors.tint} />
                      <Text text="Tap to preview (Beta)" style={themed($betaBadgeText)} />
                    </View> */}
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

              {/* Unlocked Content - Commented Out */}
              {/* {plan?.unlockedContent && plan.unlockedContent.length > 0 && (
                <View style={themed($card)}>
                  <View style={themed($cardHeader)}>
                    <MaterialIcons name="lock-open" size={20} color={theme.colors.tint} />
                    <Text text="Unlocked Content" style={themed($cardTitle)} />
                  </View>
                  {plan.unlockedContent.map((content, index) => (
                    <View key={index} style={themed($listItem)}>
                      <MaterialIcons name="check" size={18} color={theme.colors.tint} />
                      <Text text={content} style={themed($listItemText)} />
                    </View>
                  ))}
                </View>
              )} */}
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  paddingTop: spacing.lg,
  paddingBottom: spacing.md,
  
})

const $headerTitle: ThemedStyle<TextStyle> = ({ colors }) => ({
  fontSize: 20,
  fontWeight: 'bold',
  color: colors.text,
  textAlign: 'center',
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

// #endregion
